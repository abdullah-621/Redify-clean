const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const { OAuth2Client } = require('google-auth-library');
const { sequelize, User, Book, Review, Note, ReadingLog, Category } = require('./db');
const dns = require('dns');
const { promisify } = require('util');
const resolveMxAsync = promisify(dns.resolveMx);

async function validateEmailDomain(email) {
  const parts = email.split('@');
  if (parts.length !== 2) return false;
  const domain = parts[1].toLowerCase();
  
  // Bypass local development and test domains
  if (domain === 'localhost' || domain === 'test.com' || domain === 'example.com') {
    return true;
  }

  try {
    const addresses = await resolveMxAsync(domain);
    return addresses && addresses.length > 0;
  } catch (err) {
    console.warn(`[DNS MX Lookup Failed for ${domain} - proceeding since MX check is not possible]:`, err.message);
    return true;
  }
}

const app = express();
const PORT = process.env.PORT || 5000;
// In-memory cache for OTP codes (key: lowercase email, value: { hashedOtp, expiresAt, lastRequestedAt })
const otpCache = new Map();

// In-memory map to rate limit registration OTP requests by IP
const ipLimitMap = new Map();

function isIpRateLimited(ip) {
  const now = Date.now();
  const timeframe = 15 * 60 * 1000; // 15 minutes
  const limit = 5; // max 5 requests per 15 minutes

  if (!ipLimitMap.has(ip)) {
    ipLimitMap.set(ip, [now]);
    return false;
  }

  const attempts = ipLimitMap.get(ip).filter(timestamp => now - timestamp < timeframe);
  if (attempts.length >= limit) {
    return true;
  }

  attempts.push(now);
  ipLimitMap.set(ip, attempts);
  return false;
}

// Nodemailer SMTP Transporter setup
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_PORT === '465', // true for 465, false for 587 or other ports
  auth: {
    user: process.env.SMTP_USER || process.env.EMAIL_USER || '',
    pass: process.env.SMTP_PASS || process.env.EMAIL_PASS || ''
  }
});

// Verify SMTP configuration on server startup
console.log('📡 Verifying SMTP/Nodemailer Configuration...');
console.log(`- SMTP Host: ${process.env.SMTP_HOST || 'smtp.gmail.com'}`);
console.log(`- SMTP Port: ${process.env.SMTP_PORT || '587'}`);
console.log(`- SMTP User: ${process.env.SMTP_USER || process.env.EMAIL_USER || '(empty)'}`);
console.log(`- SMTP Pass: ${process.env.SMTP_PASS || process.env.EMAIL_PASS ? '********' : '(empty)'}`);
console.log(`- SMTP From: ${process.env.SMTP_FROM || '"Redify Library" <no-reply@redify.com>'}`);

transporter.verify((error, success) => {
  if (error) {
    console.error('❌ SMTP Transporter verification failed:', error.message);
    if (error.code) console.error(`  - Error Code: ${error.code}`);
    if (error.command) console.error(`  - Command: ${error.command}`);
    if (error.response) console.error(`  - Server Response: ${error.response}`);
  } else {
    console.log('✅ SMTP Server is successfully verified and ready to deliver messages');
  }
});

const allowedOrigin = process.env.FRONTEND_URL || '*';
app.use(cors({
  origin: allowedOrigin === '*' ? '*' : allowedOrigin.split(','),
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'user-id', 'Authorization']
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// API Endpoints

// Get all books
app.get('/api/books', async (req, res) => {
  try {
    const books = await Book.findAll();
    res.json(books);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get book details
app.get('/api/books/:id', async (req, res) => {
  try {
    const book = await Book.findByPk(req.params.id, {
      include: [Review]
    });
    if (!book) return res.status(404).json({ message: 'Book not found' });
    res.json(book);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Submit a review for a book
app.post('/api/books/:id/reviews', async (req, res) => {
  const { userName, comment, rating, avatar } = req.body;
  try {
    if (!userName || !comment || !rating) {
      return res.status(400).json({ error: 'userName, comment and rating are required' });
    }
    const book = await Book.findByPk(req.params.id);
    if (!book) return res.status(404).json({ error: 'Book not found' });

    const review = await Review.create({
      userName,
      comment,
      rating: parseInt(rating),
      avatar: avatar || userName[0].toUpperCase(),
      BookId: req.params.id
    });

    // Update reviewsCount on book
    book.reviewsCount = (book.reviewsCount || 0) + 1;
    await book.save();

    res.json(review);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// Login
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required.' });
  }
  
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
  }

  try {
    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(404).json({ success: false, message: 'No account found with this email.' });
    }

    // Email/password login must only work for verified users
    if (user.password && !user.emailVerified) {
      return res.status(403).json({ success: false, message: 'Please verify your email address first.' });
    }

    // Support both bcrypt hashes and legacy plain-text passwords
    let passwordMatch = false;
    if (user.password && (user.password.startsWith('$2b$') || user.password.startsWith('$2a$'))) {
      passwordMatch = await bcrypt.compare(password, user.password);
    } else if (user.password) {
      // Legacy plain-text: compare then upgrade to hash
      passwordMatch = user.password === password;
      if (passwordMatch) {
        user.password = await bcrypt.hash(password, 10);
        await user.save();
      }
    } else {
      // User registered with Google and has no password
      return res.status(400).json({ 
        success: false, 
        message: 'This account is set up for Google Sign-In only. Please click "Continue with Google" to log in.' 
      });
    }

    if (passwordMatch) {
      res.json({ success: true, user });
    } else {
      res.status(401).json({ success: false, message: 'Incorrect password.' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Register user: Request verification OTP
app.post('/api/register/request-otp', async (req, res) => {
  const { name, email, password } = req.body;
  const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;

  if (!name || !email || !password) {
    return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
  }

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
  }

  // MX Record Domain Validation
  const domainValid = await validateEmailDomain(email);
  if (!domainValid) {
    return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
  }

  try {
    // Check duplicate email
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'This email is already registered.' });
    }

    // IP-based Rate Limiting
    if (isIpRateLimited(ip)) {
      return res.status(429).json({ 
        success: false, 
        message: 'Too many requests from this IP. Please try again in 15 minutes.' 
      });
    }

    // Email-based Cooldown Check
    const lowerEmail = email.toLowerCase();
    const existingOtp = otpCache.get(lowerEmail);
    if (existingOtp && (Date.now() - existingOtp.lastRequestedAt < 60000)) {
      return res.status(429).json({ 
        success: false, 
        message: 'Please wait 60 seconds before requesting a new code.' 
      });
    }

    // Generate secure 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Hash OTP using bcrypt (10 rounds)
    const hashedOtp = await bcrypt.hash(otp, 10);

    // Cache hashed OTP and expiration in memory (10 minutes)
    otpCache.set(lowerEmail, {
      hashedOtp,
      expiresAt: Date.now() + 10 * 60 * 1000,
      lastRequestedAt: Date.now()
    });

    // In production, do not print OTP in server console
    const isProduction = process.env.NODE_ENV === 'production';
    if (!isProduction) {
      console.log('\n======================================================');
      console.log(`✉️  EMAIL TARGET: ${email}`);
      console.log(`🔑 VERIFICATION CODE: ${otp}`);
      console.log('======================================================\n');
    }

    const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
    const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

    if (!smtpUser || !smtpPass) {
      console.error('❌ SMTP credentials (SMTP_USER/SMTP_PASS) are unconfigured or empty in server/.env.');
      return res.status(500).json({ 
        success: false, 
        message: 'Failed to send verification email.' 
      });
    }

    const fromAddress = process.env.SMTP_FROM || `"Redify Library" <no-reply@redify.com>`;
    const mailOptions = {
      from: fromAddress,
      to: email,
      subject: 'Verify Your Email Address - Redify',
      html: `
        <div style="font-family: 'Inter', sans-serif; background-color: #0a0a0a; color: #f5f5f5; padding: 3rem 2rem; max-width: 500px; margin: 0 auto; border-radius: 20px; border: 1px solid rgba(255,255,255,0.08);">
          <div style="text-align: center; margin-bottom: 2rem;">
            <h1 style="color: #22c55e; font-size: 2.25rem; font-weight: 800; margin: 0; font-family: Georgia, serif;">Redify</h1>
            <p style="color: #a3a3a3; font-size: 0.95rem; margin-top: 0.5rem;">Explore a thousand lives through reading</p>
          </div>
          <div style="background-color: #111111; padding: 2.5rem 1.5rem; border-radius: 16px; border: 1px solid rgba(255,255,255,0.05); text-align: center;">
            <h2 style="margin: 0 0 1rem; font-size: 1.25rem; font-weight: 700; color: #f5f5f5;">Verify Your Registration</h2>
            <p style="color: #a3a3a3; font-size: 0.9rem; line-height: 1.5; margin-bottom: 2rem;">
              Thank you for joining Redify! Please use the 6-digit verification code below to verify your email address. This code is valid for 10 minutes.
            </p>
            <div style="font-size: 2.5rem; font-weight: 800; color: #4ade80; background-color: #1a1a1a; padding: 1rem; border-radius: 12px; letter-spacing: 0.25em; display: inline-block; border: 1px solid rgba(34,197,94,0.2);">
              ${otp}
            </div>
          </div>
          <div style="text-align: center; margin-top: 2rem; color: #a3a3a3; font-size: 0.8rem; opacity: 0.5;">
            © 2026 Redify · Please do not reply directly to this email.
          </div>
        </div>
      `
    };

    try {
      console.log(`📧 Dispatching OTP email to ${email}...`);
      await transporter.sendMail(mailOptions);
      console.log(`✅ OTP email successfully delivered to ${email}`);
      return res.json({ success: true, message: 'OTP sent to your email address.' });
    } catch (mailError) {
      console.error(`❌ SMTP sendMail failed for ${email}:`, mailError.message);
      if (mailError.code) console.error(`  - SMTP Error Code: ${mailError.code}`);
      if (mailError.command) console.error(`  - SMTP Command: ${mailError.command}`);
      if (mailError.response) console.error(`  - SMTP Server Response: ${mailError.response}`);
      
      return res.status(500).json({ 
        success: false, 
        message: 'Failed to send verification email.' 
      });
    }

  } catch (error) {
    console.error('Error requesting verification OTP:', error);
    res.status(500).json({ success: false, message: 'Failed to request verification code.' });
  }
});

// Verify registration OTP and create user
app.post('/api/register/verify-otp', async (req, res) => {
  const { name, email, password, otp } = req.body;

  if (!name || !email || !password || !otp) {
    return res.status(400).json({ success: false, message: 'All fields (name, email, password, otp) are required.' });
  }

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
  }

  const lowerEmail = email.toLowerCase();
  const cachedOtp = otpCache.get(lowerEmail);

  if (!cachedOtp) {
    return res.status(400).json({ success: false, message: 'Verification code expired. Please request a new code.' });
  }

  if (Date.now() > cachedOtp.expiresAt) {
    otpCache.delete(lowerEmail);
    return res.status(400).json({ success: false, message: 'Verification code expired. Please request a new code.' });
  }

  try {
    const isMatch = await bcrypt.compare(otp.trim(), cachedOtp.hashedOtp);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Invalid verification code.' });
    }

    // Clean cached OTP immediately on success
    otpCache.delete(lowerEmail);

    // Double check email duplicate
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'This email is already registered.' });
    }

    // Hash password with bcrypt
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create verified user directly
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: 'Reader',
      emailVerified: true
    });

    res.json({ success: true, user });

  } catch (error) {
    console.error('Error verifying OTP:', error);
    res.status(500).json({ success: false, message: 'Verification failed.' });
  }
});

// --- USER ENDPOINTS ---

app.post('/api/user/:id/read-log', async (req, res) => {
  try {
    const { date } = req.body;
    const [log, created] = await ReadingLog.findOrCreate({
      where: { UserId: req.params.id, date: date || new Date().toISOString().split('T')[0] }
    });
    res.json({ message: created ? 'Logged' : 'Already logged', log });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/dashboard-stats/:id', async (req, res) => {
  try {
    const logs = await ReadingLog.findAll({
      where: { UserId: req.params.id },
      order: [['date', 'DESC']]
    });
    let streak = 0;
    if (logs.length > 0) {
      let currentDate = new Date();
      currentDate.setHours(0, 0, 0, 0);
      
      // Check if they read today or yesterday to continue streak
      const latestLogDate = new Date(logs[0].date);
      latestLogDate.setHours(0, 0, 0, 0);
      
      const diffDays = Math.floor((currentDate - latestLogDate) / (1000 * 60 * 60 * 24));
      
      if (diffDays <= 1) { // Read today or yesterday
        streak = 1;
        for (let i = 0; i < logs.length - 1; i++) {
          const d1 = new Date(logs[i].date);
          const d2 = new Date(logs[i+1].date);
          const diff = Math.floor((d1 - d2) / (1000 * 60 * 60 * 24));
          if (diff === 1) {
            streak++;
          } else {
            break;
          }
        }
      }
    }
    
    // Calculate weekly activity (Mon-Sun)
    const weeklyActivity = [];
    const today = new Date();
    const currentDay = today.getDay(); // 0 (Sun) to 6 (Sat)
    const mondayDiff = today.getDate() - (currentDay === 0 ? 6 : currentDay - 1);
    const monday = new Date(today);
    monday.setDate(mondayDiff);
    monday.setHours(0, 0, 0, 0);

    // Use local date for comparison
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    for (let i = 0; i < 7; i++) {
      const dayDate = new Date(monday);
      dayDate.setDate(monday.getDate() + i);
      dayDate.setHours(0, 0, 0, 0);
      
      // Format as YYYY-MM-DD in local time
      const year = dayDate.getFullYear();
      const month = String(dayDate.getMonth() + 1).padStart(2, '0');
      const day = String(dayDate.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;
      
      const hasLog = logs.some(log => log.date === dateStr);
      const isPast = dayDate <= now;
      
      weeklyActivity.push({
        day: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i],
        read: hasLog,
        isPast: isPast
      });
    }
    
    const user = await User.findByPk(req.params.id);
    res.json({
      readingDays: logs.length,
      streak: streak || 0,
      booksRead: 12, // Mock or calculate if needed
      notesCount: await Note.count({ where: { UserId: req.params.id } }),
      favoriteGenres: ['Fiction', 'Literature'], // Mock
      weeklyActivity,
      allLogs: logs.map(l => l.date),
      readingGoal: user?.readingGoal || 20,
      readingTime: user?.readingTime || 0.0
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Google Login / Register
// Google Login / Register (Real Google OAuth verification)
app.post('/api/google-login', async (req, res) => {
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({ success: false, message: 'Google ID Token (credential) is required.' });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    console.error('Error: GOOGLE_CLIENT_ID is not configured in server/.env');
    return res.status(500).json({ 
      success: false, 
      message: 'Server configuration error: GOOGLE_CLIENT_ID is missing in .env.' 
    });
  }

  try {
    const client = new OAuth2Client(clientId);
    
    // Cryptographically verify the ID Token with Google's public keys
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: clientId
    });

    const payload = ticket.getPayload();
    if (!payload) {
      return res.status(400).json({ success: false, message: 'Invalid token payload.' });
    }

    const { sub: googleId, email, name, picture: avatar } = payload;

    // Check if user already exists (match by googleId or email)
    let user = await User.findOne({ 
      where: { 
        [sequelize.Sequelize.Op.or]: [
          { googleId },
          { email }
        ]
      } 
    });

    if (!user) {
      // Auto-create account with Google details (no password needed)
      user = await User.create({ 
        name, 
        email, 
        googleId, 
        avatar, 
        role: 'Reader',
        emailVerified: true
      });
      console.log(`[Google Auth] Created new user: ${name} (${email})`);
    } else {
      // User exists -> update googleId, avatar, or emailVerified if changed
      let changed = false;
      if (!user.googleId) {
        user.googleId = googleId;
        changed = true;
      }
      if (avatar && user.avatar !== avatar) {
        user.avatar = avatar;
        changed = true;
      }
      if (!user.emailVerified) {
        user.emailVerified = true;
        changed = true;
      }
      if (changed) {
        await user.save();
      }
      console.log(`[Google Auth] Logged in existing user: ${name} (${email})`);
    }

    res.json({ success: true, user });
  } catch (error) {
    console.error('Google token verification failed:', error.message);
    res.status(401).json({ success: false, message: 'Google authentication failed. Invalid token.' });
  }
});

// Update user profile
app.put('/api/user/:id', async (req, res) => {
  const { name, email, avatar, bio } = req.body;
  console.log('Update profile request for ID:', req.params.id, { name, email, bio: bio?.substring(0, 20) + '...' });

  if (email) {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }
  }

  try {
    const user = await User.findByPk(req.params.id);
    if (!user) {
      console.log('User not found in DB');
      return res.status(404).json({ message: 'User not found' });
    }
    
    user.name = name || user.name;
    user.email = email || user.email;
    if (avatar) user.avatar = avatar;
    if (bio) user.bio = bio;
    
    await user.save();
    console.log('Profile updated successfully');
    res.json({ success: true, user });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update user reading goal in database
app.post('/api/user/:id/goal', async (req, res) => {
  try {
    const { goal } = req.body;
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.readingGoal = parseInt(goal);
    await user.save();
    res.json({ success: true, readingGoal: user.readingGoal });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Increment active reading hours in database
app.post('/api/user/:id/reading-time', async (req, res) => {
  try {
    const { minutes } = req.body;
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const increment = (parseFloat(minutes) || 0) / 60.0;
    user.readingTime = parseFloat(user.readingTime || 0.0) + increment;
    await user.save();
    res.json({ success: true, readingTime: user.readingTime });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- NOTES ENDPOINTS ---

// Get all notes for a user
app.get('/api/notes/:userId', async (req, res) => {
  try {
    const notes = await Note.findAll({
      where: { UserId: req.params.userId },
      order: [['createdAt', 'DESC']]
    });
    res.json(notes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Save a new note
app.post('/api/notes', async (req, res) => {
  const { content, page, bookId, bookTitle, userId } = req.body;
  try {
    const note = await Note.create({
      content,
      page,
      bookId,
      bookTitle,
      UserId: userId
    });
    res.json(note);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete a note
app.delete('/api/notes/:id', async (req, res) => {
  try {
    const note = await Note.findByPk(req.params.id);
    if (!note) return res.status(404).json({ message: 'Note not found' });
    await note.destroy();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─────────────────────────────────────────
// ADMIN MIDDLEWARE
// ─────────────────────────────────────────
const isAdmin = async (req, res, next) => {
  const userId = req.headers['user-id'];
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const user = await User.findByPk(userId);
    if (user && user.role === 'Admin') return next();
    return res.status(403).json({ error: 'Admins only' });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};

// ─────────────────────────────────────────
// ADMIN — STATS
// ─────────────────────────────────────────
app.get('/api/admin/stats', isAdmin, async (req, res) => {
  try {
    const totalUsers    = await User.count();
    const totalBooks    = await Book.count();
    const totalCategories = await Category.count();
    const activeReaders = await ReadingLog.count({ col: 'UserId', distinct: true });
    const recentUsers   = await User.findAll({ order: [['createdAt', 'DESC']], limit: 5, attributes: ['id', 'name', 'email', 'role', 'createdAt'] });
    const recentBooks   = await Book.findAll({ order: [['createdAt', 'DESC']], limit: 5, attributes: ['id', 'title', 'author', 'createdAt'] });
    res.json({ totalUsers, totalBooks, totalCategories, activeReaders, recentUsers, recentBooks });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─────────────────────────────────────────
// ADMIN — USERS
// ─────────────────────────────────────────
app.get('/api/admin/users', isAdmin, async (req, res) => {
  try {
    const users = await User.findAll({ attributes: ['id', 'name', 'email', 'role', 'avatar', 'createdAt'], order: [['createdAt', 'DESC']] });
    res.json(users);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/admin/users/:id/role', isAdmin, async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.role = req.body.role;
    await user.save();
    res.json({ success: true, user });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/admin/users/:id', isAdmin, async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    await user.destroy();
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─────────────────────────────────────────
// ADMIN — BOOKS
// ─────────────────────────────────────────
app.get('/api/admin/books', isAdmin, async (req, res) => {
  try {
    const books = await Book.findAll({ order: [['createdAt', 'DESC']] });
    res.json(books);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/books', isAdmin, async (req, res) => {
  try {
    const book = await Book.create(req.body);
    res.json(book);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/admin/books/:id', isAdmin, async (req, res) => {
  try {
    const book = await Book.findByPk(req.params.id);
    if (!book) return res.status(404).json({ error: 'Book not found' });
    await book.update(req.body);
    res.json(book);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/admin/books/:id', isAdmin, async (req, res) => {
  try {
    const book = await Book.findByPk(req.params.id);
    if (!book) return res.status(404).json({ error: 'Book not found' });
    await book.destroy();
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─────────────────────────────────────────
// ADMIN — CATEGORIES
// ─────────────────────────────────────────
app.get('/api/admin/categories', isAdmin, async (req, res) => {
  try {
    const cats = await Category.findAll({ order: [['name', 'ASC']] });
    res.json(cats);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/categories', async (req, res) => {
  try {
    const cats = await Category.findAll({ order: [['name', 'ASC']] });
    res.json(cats);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/categories', isAdmin, async (req, res) => {
  try {
    const cat = await Category.create({ name: req.body.name });
    res.json(cat);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/admin/categories/:id', isAdmin, async (req, res) => {
  try {
    const cat = await Category.findByPk(req.params.id);
    if (!cat) return res.status(404).json({ error: 'Category not found' });
    cat.name = req.body.name;
    await cat.save();
    res.json(cat);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/admin/categories/:id', isAdmin, async (req, res) => {
  try {
    const cat = await Category.findByPk(req.params.id);
    if (!cat) return res.status(404).json({ error: 'Category not found' });
    await cat.destroy();
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Connect to DB and Start Server with retries to prevent crash loops on delayed startup
async function startServer(retries = 5, delay = 5000) {
  for (let i = 0; i < retries; i++) {
    try {
      console.log(`Connecting to database (Attempt ${i + 1}/${retries})...`);
      await sequelize.authenticate();
      await sequelize.sync({ alter: true });
      console.log('Database synced successfully.');
      
      if (!process.env.GOOGLE_CLIENT_ID) {
        console.warn('\n================================================================');
        console.warn('⚠️  WARNING: GOOGLE_CLIENT_ID is not configured in server/.env!');
        console.warn('Real Google OAuth token verification will fail until configured.');
        console.warn('================================================================\n');
      }

      app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
      });
      return;
    } catch (err) {
      console.error(`Database connection failed: ${err.message}`);
      if (i < retries - 1) {
        console.log(`Retrying in ${delay / 1000} seconds...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        console.error('All database connection attempts failed. Starting server in degraded mode...');
        // Start the server anyway to prevent Render boot loop crashes and allow log inspection / health checks
        app.listen(PORT, () => {
          console.log(`Server running in DEGRADED mode on port ${PORT} (Database Offline)`);
        });
      }
    }
  }
}

startServer();
