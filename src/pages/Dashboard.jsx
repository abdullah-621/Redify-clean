import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Library, BookOpen, Bookmark, FileText, Heart, 
  BarChart2, Settings, LogOut, Flame, Clock, 
  Book, File, ChevronRight, Plus, Minus, Loader2, Users, Upload,
  Calendar, Award, Star, Compass, Tag, Trash2, ArrowUpRight,
  Check, Play, Menu, X, HelpCircle, ChevronLeft, ChevronRight as ChevronRightIcon
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { config } from '../config';

const C = {
  bg: 'var(--bg)',
  surface: 'var(--surface)',
  surfaceHover: 'var(--surface-hover)',
  border: 'var(--border)',
  text: 'var(--text)',
  muted: 'var(--muted)',
  accent: 'var(--accent)',
  accentLight: 'var(--accent-light)',
  accentBg: 'var(--accent-bg)',
  accentBorder: 'var(--accent-border)',
  streak: 'var(--streak)',
  cardGlow: 'var(--accent-bg)',
  danger: 'var(--danger)',
  dangerBg: 'var(--danger-bg)',
  
  // Adaptive glassmorphic and translucent utility properties
  sidebarBg: 'var(--sidebar-bg)',
  glassSubtle: 'var(--glass-bg-subtle)',
  glassHover: 'var(--glass-bg-hover)',
  glassCard: 'var(--glass-bg-card)',
  glassAccent: 'var(--glass-bg-accent)',
  glassDanger: 'var(--glass-bg-danger)'
};

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [shelfBooks, setShelfBooks] = useState([]);
  const [favoriteBooks, setFavoriteBooks] = useState([]);
  const [allBooks, setAllBooks] = useState([]);
  const [notes, setNotes] = useState([]);
  const [dashboardStats, setDashboardStats] = useState(null);
  
  // Custom States
  const [activeTab, setActiveTab] = useState('shelf'); // 'shelf', 'favorites', 'recent', 'notes', 'stats', 'admin'
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [goals, setGoals] = useState(20);
  const [readingTime, setReadingTime] = useState(0.0);
  
  // Admin stats state
  const [adminStats, setAdminStats] = useState(null);
  const [adminLoading, setAdminLoading] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  
  // Upload Book form state
  const [uploadForm, setUploadForm] = useState({
    title: '',
    author: '',
    genre: '',
    category: '',
    coverUrl: '',
    pages: 180,
    publishedYear: new Date().getFullYear().toString(),
    description: '',
    sampleContent: ''
  });
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    const fetchData = async () => {
      try {
        const res = await fetch(`${config.apiUrl}/books`);
        const booksData = await res.json();
        setAllBooks(booksData);
        
        const shelfIds = JSON.parse(localStorage.getItem(`shelf_${user.id}`) || '[]');
        const favIds = JSON.parse(localStorage.getItem(`favorites_${user.id}`) || '[]');

        setShelfBooks(booksData.filter(b => shelfIds.includes(b.id)));
        setFavoriteBooks(booksData.filter(b => favIds.includes(b.id)));
        
        // Fetch notes
        const notesRes = await fetch(`${config.apiUrl}/notes/${user.id}`);
        const notesData = await notesRes.json();
        setNotes(notesData);

        // Fetch stats
        const statsRes = await fetch(`${config.apiUrl}/dashboard-stats/${user.id}`);
        const statsData = await statsRes.json();
        setDashboardStats(statsData);
        setGoals(statsData.readingGoal || 20);
        setReadingTime(statsData.readingTime || 0.0);
        
        setLoading(false);
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
        setLoading(false);
      }
    };

    fetchData();
  }, [user, navigate]);

  // Load Admin Stats if admin
  useEffect(() => {
    if (user?.role === 'Admin') {
      setAdminLoading(true);
      fetch(`${config.apiUrl}/admin/stats`, {
        headers: { 'user-id': user.id }
      })
        .then(res => res.json())
        .then(data => {
          setAdminStats(data);
          setAdminLoading(false);
        })
        .catch(err => {
          console.error('Error loading admin stats:', err);
          setAdminLoading(false);
        });
    }
  }, [user]);

  // Sync stats from database in real-time
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      fetch(`${config.apiUrl}/dashboard-stats/${user.id}`)
        .then(res => res.json())
        .then(data => {
          setDashboardStats(data);
          setGoals(data.readingGoal || 20);
          setReadingTime(data.readingTime || 0.0);
        })
        .catch(err => console.error('Error syncing real stats:', err));
    }, 10000); // Poll every 10 seconds
    return () => clearInterval(interval);
  }, [user]);

  const deleteNote = async (noteId) => {
    try {
      const res = await fetch(`${config.apiUrl}/notes/${noteId}`, { method: 'DELETE' });
      if (res.ok) {
        setNotes(prev => prev.filter(n => n.id !== noteId));
      }
    } catch (err) {
      console.error('Error deleting note:', err);
    }
  };

  const handleGoalChange = async (amount) => {
    const nextGoal = Math.max(1, goals + amount);
    setGoals(nextGoal);
    try {
      await fetch(`${config.apiUrl}/user/${user.id}/goal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal: nextGoal })
      });
    } catch (e) {
      console.error('Failed to update goal in database:', e);
    }
  };

  const handleUploadBook = async (e) => {
    e.preventDefault();
    setUploading(true);
    setUploadError('');
    setUploadSuccess(false);

    if (!uploadForm.title || !uploadForm.author || !uploadForm.category) {
      setUploadError('Title, Author, and Category are required fields.');
      setUploading(false);
      return;
    }

    try {
      const bookPayload = {
        title: uploadForm.title,
        author: uploadForm.author,
        genre: uploadForm.genre || uploadForm.category,
        category: uploadForm.category,
        coverUrl: uploadForm.coverUrl || 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?auto=format&fit=crop&q=80&w=400',
        pages: parseInt(uploadForm.pages) || 200,
        publishedYear: uploadForm.publishedYear,
        description: uploadForm.description || 'No description provided.',
        content: {
          chapters: [
            { id: 1, title: "Prologue: Introduction" },
            { id: 2, title: "Chapter I: The Journey" }
          ],
          pages: [
            uploadForm.sampleContent || "This is a sample reading content created by the administrator.",
            "Welcome to Redify library! Enjoy diving deeper into this book.",
            "This concludes the sample pages of this newly uploaded book."
          ]
        }
      };

      const res = await fetch(`${config.apiUrl}/admin/books`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'user-id': user.id
        },
        body: JSON.stringify(bookPayload)
      });

      if (!res.ok) {
        throw new Error('Failed to create book. Verify admin privileges.');
      }

      const newBook = await res.json();
      setAllBooks(prev => [newBook, ...prev]);
      setUploadSuccess(true);
      setUploadForm({
        title: '',
        author: '',
        genre: '',
        category: '',
        coverUrl: '',
        pages: 180,
        publishedYear: new Date().getFullYear().toString(),
        description: '',
        sampleContent: ''
      });

      // Reload admin stats to update Total Books count
      const statsRes = await fetch(`${config.apiUrl}/admin/stats`, {
        headers: { 'user-id': user.id }
      });
      const statsData = await statsRes.json();
      setAdminStats(statsData);

      setTimeout(() => {
        setShowUploadModal(false);
        setUploadSuccess(false);
      }, 1500);

    } catch (err) {
      setUploadError(err.message || 'Server error occurred during upload.');
    } finally {
      setUploading(false);
    }
  };

  if (loading) return (
    <div style={{ background: C.bg, height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: C.muted }}>
      <style>{`
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        .animate-spin { animation: spin 1s linear infinite; }
      `}</style>
      <Loader2 className="animate-spin text-green-500 mb-4" size={48} />
      <span style={{ fontWeight: 600, fontSize: '1rem', color: C.text }}>Opening Your Library Portal...</span>
    </div>
  );

  // Compute Completed books (percentage >= 100)
  const completedBooks = shelfBooks.filter(b => {
    const progress = JSON.parse(localStorage.getItem(`progress_${user.id}_${b.id}`) || '{}');
    const pCount = b.pages || b.content?.pages?.length || 3;
    const curPage = progress.currentPage || 0;
    const pct = Math.round(((curPage + 1) / pCount) * 100);
    return pct >= 100;
  });
  
  // Absolute real completed books count (no mock offset!)
  const totalCompletedCount = completedBooks.length;

  // Generate Favorite Genre dynamically
  const genreCount = {};
  [...shelfBooks, ...favoriteBooks].forEach(b => {
    const g = b.category || b.genre;
    if (g) genreCount[g] = (genreCount[g] || 0) + 1;
  });
  const sortedGenres = Object.entries(genreCount).sort((a, b) => b[1] - a[1]);
  const favoriteGenres = sortedGenres.length > 0 
    ? sortedGenres.slice(0, 3).map(entry => entry[0]) 
    : ['Self-Help', 'Fiction', 'Psychology'];

  // Load Recently Read books
  const recentBookIds = JSON.parse(localStorage.getItem(`recent_books_${user.id}`) || '[]');
  const recentBooks = allBooks
    .filter(b => recentBookIds.includes(b.id))
    .sort((a, b) => recentBookIds.indexOf(a.id) - recentBookIds.indexOf(b.id));

  // Personalized Match Recommendations Engine
  const userGenrePreferences = new Set([...shelfBooks, ...favoriteBooks].map(b => b.category || b.genre).filter(Boolean));
  const shelfBookIds = new Set(shelfBooks.map(b => b.id));

  const recommendations = allBooks
    .filter(b => !shelfBookIds.has(b.id)) // Recommend books not on shelf
    .map(b => {
      let score = 70; // Base match score
      if (userGenrePreferences.has(b.category)) score += 15;
      if (userGenrePreferences.has(b.genre)) score += 10;
      if (b.rating) score += Math.round(b.rating * 2);
      const matchPercent = Math.min(99, Math.max(70, score));
      return { ...b, matchPercent };
    })
    .sort((a, b) => b.matchPercent - a.matchPercent)
    .slice(0, 8);

  // GitHub contribution activity heatmap data generation (Last 24 Weeks = 168 Days)
  const heatmapLogs = new Set(dashboardStats?.allLogs || []);
  const today = new Date();
  const currentDayOfWeek = today.getDay(); // 0 is Sunday, 6 is Saturday
  
  // Start on the Sunday 23 weeks ago (23 * 7 = 161 days + currentDayOfWeek days ago)
  const startSunday = new Date(today);
  startSunday.setDate(today.getDate() - (23 * 7 + currentDayOfWeek));
  startSunday.setHours(0, 0, 0, 0);

  const heatmapCells = [];
  const monthLabels = [];
  let prevMonth = -1;

  for (let w = 0; w < 24; w++) {
    const weekSunday = new Date(startSunday);
    weekSunday.setDate(startSunday.getDate() + w * 7);
    
    // Track month labels
    const month = weekSunday.getMonth();
    if (month !== prevMonth) {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      monthLabels.push({ label: monthNames[month], index: w });
      prevMonth = month;
    }

    for (let d = 0; d < 7; d++) {
      const cellDate = new Date(weekSunday);
      cellDate.setDate(weekSunday.getDate() + d);
      
      const year = cellDate.getFullYear();
      const mStr = String(cellDate.getMonth() + 1).padStart(2, '0');
      const dStr = String(cellDate.getDate()).padStart(2, '0');
      const dateKey = `${year}-${mStr}-${dStr}`;
      
      const isLogged = heatmapLogs.has(dateKey);
      const isFuture = cellDate > today;
      const isToday = cellDate.toDateString() === today.toDateString();

      heatmapCells.push({
        date: cellDate,
        dateKey,
        isLogged,
        isFuture,
        isToday
      });
    }
  }

  // Quick action navigators
  const quickActions = [
    { title: 'Explore Books', desc: 'Find new reads', icon: Compass, action: () => navigate('/') },
    { title: 'Continue Reading', desc: 'Jump into latest book', icon: Clock, action: () => {
      const lastId = localStorage.getItem('lastReadBook');
      if (lastId) navigate(`/read/${lastId}`);
      else navigate('/');
    }},
    { title: 'Browse Categories', desc: 'Sort by genres', icon: Tag, action: () => navigate('/') },
    { title: 'My Notes & Snippets', desc: 'Browse saved quotes', icon: FileText, action: () => setActiveTab('notes') }
  ];

  return (
    <div style={{ minHeight: '100vh', background: C.bg, color: C.text, fontFamily: "'Outfit', 'Inter', sans-serif" }}>
      <Navbar isFixed={true} forceDark={true} />
      
      {/* SHIMMER EFFECT AND ANIMATIONS STYLING */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&display=swap');
        
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .shimmer {
          background: linear-gradient(90deg, #111115 25%, #1f1f2e 50%, #111115 75%);
          background-size: 200% 100%;
          animation: shimmer 1.8s infinite linear;
        }
        
        .premium-card {
          background: ${C.surface};
          border: 1px solid ${C.border};
          backdrop-filter: blur(16px) saturate(180%);
          border-radius: 20px;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        .premium-card:hover {
          transform: translateY(-4px);
          border-color: rgba(16, 185, 129, 0.2);
          box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4), 0 0 20px ${C.cardGlow};
        }
        
        .horizontal-carousel {
          display: flex;
          gap: 1.25rem;
          overflow-x: auto;
          scrollbar-width: none;
          padding: 0.5rem 0.2rem;
          -webkit-overflow-scrolling: touch;
        }
        .horizontal-carousel::-webkit-scrollbar {
          display: none;
        }
        
        .active-tab-btn {
          background: ${C.accentBg} !important;
          color: ${C.accentLight} !important;
          border: 1px solid ${C.accentBorder} !important;
        }
      `}</style>

      {/* DASHBOARD GRID CONTENT */}
      <div style={{ display: 'flex', paddingTop: '64px', height: 'calc(100vh - 64px)', position: 'relative' }}>
        
        {/* MOBILE NAVIGATION BUTTON */}
        <button 
          onClick={() => setSidebarOpen(!sidebarOpen)}
          style={{
            position: 'fixed', bottom: '2rem', right: '2rem', zIndex: 100,
            width: '56px', height: '56px', borderRadius: '50%',
            background: C.accent, color: 'white', display: 'none', // Shown in media queries
            alignItems: 'center', justifyContent: 'center', border: 'none',
            boxShadow: '0 8px 24px rgba(16, 185, 129, 0.4)', cursor: 'pointer'
          }}
          className="mobile-hamburger-btn"
        >
          {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>

        {/* SIDEBAR NAVIGATION */}
        <aside 
          style={{ 
            width: '260px', 
            background: C.sidebarBg, 
            backdropFilter: 'blur(20px)',
            borderRight: `1px solid ${C.border}`, 
            display: 'flex', 
            flexDirection: 'column', 
            padding: '1.5rem', 
            flexShrink: 0,
            transition: 'transform 0.3s ease-in-out',
            zIndex: 90
          }}
          className={`dashboard-sidebar ${sidebarOpen ? 'mobile-open' : ''}`}
        >
          {/* USER PROFILE DECK */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem', padding: '0.5rem', borderRadius: '14px', background: C.glassCard, border: `1px solid ${C.border}` }}>
            <div style={{ 
              width: '46px', height: '46px', borderRadius: '12px', 
              background: user?.avatar && user.avatar.length > 5 ? `url(${user.avatar}) center/cover` : C.streak, 
              display: 'flex', alignItems: 'center', justifyContent: 'center', 
              fontWeight: '700', color: 'white', overflow: 'hidden', flexShrink: 0
            }}>
              {(!user?.avatar || user.avatar.length <= 5) && (user?.name?.[0].toUpperCase() || 'U')}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <p style={{ margin: 0, fontWeight: '600', fontSize: '0.9rem', whiteSpace: 'nowrap', textOverflow: 'ellipsis', color: C.text }}>{user?.name || 'User'}</p>
              <span style={{ fontSize: '0.7rem', color: user?.role === 'Admin' ? '#c084fc' : '#fbbf24', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {user?.role === 'Admin' ? 'Administrator' : 'Premium Reader'}
              </span>
            </div>
          </div>

          {/* SIDEBAR ITEMS */}
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', flex: 1 }}>
            <MenuItem 
              icon={Library} 
              label="My Shelf" 
              count={shelfBooks.length} 
              active={activeTab === 'shelf'} 
              onClick={() => { setActiveTab('shelf'); setSidebarOpen(false); }} 
            />
            <MenuItem 
              icon={Heart} 
              label="Favorites" 
              count={favoriteBooks.length} 
              active={activeTab === 'favorites'} 
              onClick={() => { setActiveTab('favorites'); setSidebarOpen(false); }} 
            />
            <MenuItem 
              icon={Clock} 
              label="Continue Reading" 
              count={recentBooks.length}
              active={activeTab === 'recent'} 
              onClick={() => { setActiveTab('recent'); setSidebarOpen(false); }} 
            />
            <MenuItem 
              icon={FileText} 
              label="My Highlights" 
              count={notes.length} 
              active={activeTab === 'notes'} 
              onClick={() => { setActiveTab('notes'); setSidebarOpen(false); }} 
            />
            {user?.role === 'Admin' && (
              <div style={{ marginTop: '1.5rem', borderTop: `1px solid ${C.border}`, paddingTop: '1rem' }}>
                <span style={{ display: 'block', fontSize: '0.65rem', fontWeight: 700, color: C.muted, textTransform: 'uppercase', paddingLeft: '0.75rem', marginBottom: '0.5rem', letterSpacing: '0.05em' }}>Admin Control</span>
                <MenuItem 
                  icon={Settings} 
                  label="Admin Deck" 
                  active={activeTab === 'admin'} 
                  onClick={() => { setActiveTab('admin'); setSidebarOpen(false); }} 
                />
              </div>
            )}
          </nav>
          
          <button 
            onClick={() => { logout(); navigate('/'); }}
            style={{ 
              display: 'flex', alignItems: 'center', gap: '0.75rem', 
              padding: '0.75rem 1rem', borderRadius: '12px', 
              border: `1px solid rgba(239, 68, 68, 0.15)`, background: C.dangerBg, 
              color: '#f87171', cursor: 'pointer', fontSize: '0.85rem', 
              marginTop: 'auto', fontWeight: '600', transition: 'all 0.2s' 
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.15)'}
            onMouseLeave={e => e.currentTarget.style.background = C.dangerBg}
          >
            <LogOut size={18} /> Sign Out
          </button>
        </aside>

        {/* MAIN BODY WINDOW */}
        <main style={{ flex: 1, overflowY: 'auto', padding: '2rem 3rem', background: C.bg }} className="dashboard-main-content">
          
          {/* WELCOME JUMBOTRON HEADER */}
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '2.5rem' }} className="dashboard-header">
            <div>
              <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: '800', letterSpacing: '-0.02em' }}>
                Welcome back, <span style={{ background: 'linear-gradient(90deg, #34d399, #60a5fa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>{user?.name?.split(' ')[0]}.</span> 👋
              </h1>
              <p style={{ margin: '0.35rem 0 0', color: C.muted, fontSize: '0.85rem', fontWeight: '500' }}>
                {new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {user?.role === 'Admin' && (
                <button 
                  onClick={() => setShowUploadModal(true)} 
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1.25rem', borderRadius: '12px', background: C.accentBg, border: `1px solid ${C.accentBorder}`, color: C.accentLight, fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', transition: 'all 0.2s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(16, 185, 129, 0.15)'}
                  onMouseLeave={e => e.currentTarget.style.background = C.accentBg}
                >
                  <Upload size={16} /> Quick Upload
                </button>
              )}
              <button 
                onClick={() => navigate('/')} 
                style={{ padding: '0.65rem 1.25rem', borderRadius: '12px', background: C.glassSubtle, border: `1px solid ${C.border}`, color: C.text, fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', transition: 'all 0.2s' }}
                onMouseEnter={e => e.currentTarget.style.background = C.glassHover}
                onMouseLeave={e => e.currentTarget.style.background = C.glassSubtle}
              >
                Explore Catalog
              </button>
            </div>
          </header>

          {/* ANALYTICS DECK GRID (4 COLUMNS) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem', marginBottom: '2rem' }} className="analytics-grid">
            
            {/* Shelf Count Card */}
            <div className="premium-card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(59, 130, 246, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3b82f6' }}>
                  <Library size={22} />
                </div>
                <span style={{ fontSize: '0.7rem', color: '#3b82f6', fontWeight: 700, padding: '0.15rem 0.45rem', borderRadius: '6px', background: 'rgba(59, 130, 246, 0.06)' }}>Stored</span>
              </div>
              <h3 style={{ margin: 0, fontSize: '1.75rem', fontWeight: '800' }}>{shelfBooks.length}</h3>
              <p style={{ margin: '0.1rem 0 0', fontSize: '0.8rem', fontWeight: 600, color: C.text }}>My Reading Shelf</p>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.7rem', color: C.muted }}>Books loaded for future reading</p>
            </div>

            {/* Favorites Card */}
            <div className="premium-card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444' }}>
                  <Heart size={22} fill="#ef4444" />
                </div>
                <span style={{ fontSize: '0.7rem', color: '#ef4444', fontWeight: 700, padding: '0.15rem 0.45rem', borderRadius: '6px', background: 'rgba(239, 68, 68, 0.06)' }}>Loved</span>
              </div>
              <h3 style={{ margin: 0, fontSize: '1.75rem', fontWeight: '800' }}>{favoriteBooks.length}</h3>
              <p style={{ margin: '0.1rem 0 0', fontSize: '0.8rem', fontWeight: 600, color: C.text }}>Favorite Books</p>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.7rem', color: C.muted }}>Your top highly rated picks</p>
            </div>

            {/* Reading Target Goal Card */}
            <div className="premium-card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981' }}>
                  <Award size={22} />
                </div>
                <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                  <button onClick={() => handleGoalChange(-1)} style={{ width: '22px', height: '22px', borderRadius: '6px', border: 'none', background: C.glassHover, color: C.text, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Minus size={10} /></button>
                  <button onClick={() => handleGoalChange(1)} style={{ width: '22px', height: '22px', borderRadius: '6px', border: 'none', background: C.glassHover, color: C.text, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Plus size={10} /></button>
                </div>
              </div>
              <h3 style={{ margin: 0, fontSize: '1.35rem', fontWeight: '800', display: 'flex', alignItems: 'baseline', gap: '0.25rem' }}>
                {totalCompletedCount} <span style={{ fontSize: '0.75rem', color: C.muted, fontWeight: '500' }}>/ {goals} Completed</span>
              </h3>
              <p style={{ margin: '0.1rem 0 0', fontSize: '0.8rem', fontWeight: 600, color: C.text }}>Yearly Reading Goal</p>
              
              {/* Dynamic Goal Progress Bar */}
              <div style={{ width: '100%', height: '5px', background: C.glassSubtle, borderRadius: '3px', marginTop: '0.5rem', overflow: 'hidden' }}>
                <div style={{ width: `${Math.min(100, (totalCompletedCount / goals) * 100)}%`, height: '100%', background: C.accent, borderRadius: '3px', transition: 'width 0.5s ease-out' }} />
              </div>
            </div>

            {/* Reading Streak Card */}
            <div className="premium-card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f59e0b' }}>
                  <Flame size={22} fill="#f59e0b" />
                </div>
                <span style={{ fontSize: '0.7rem', color: '#f59e0b', fontWeight: 700, padding: '0.15rem 0.45rem', borderRadius: '6px', background: 'rgba(245, 158, 11, 0.06)' }}>Streak</span>
              </div>
              <h3 style={{ margin: 0, fontSize: '1.75rem', fontWeight: '800' }}>
                {dashboardStats?.streak || 0} <span style={{ fontSize: '0.75rem', color: C.muted, fontWeight: '500' }}>Days</span>
              </h3>
              <p style={{ margin: '0.1rem 0 0', fontSize: '0.8rem', fontWeight: 600, color: C.text }}>Active Reading Streak</p>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.7rem', color: C.muted }}>Total days active: {dashboardStats?.readingDays || 0} days</p>
            </div>

          </div>

          {/* DYNAMIC SECONDARY STATS GRID */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem', marginBottom: '2.5rem' }} className="secondary-stats-grid">
            
            {/* Total Reading Time Card */}
            <div className="premium-card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(139, 92, 246, 0.1)', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Clock size={24} />
              </div>
              <div>
                <h4 style={{ margin: 0, fontSize: '1.35rem', fontWeight: '800' }}>
                  {Math.round(readingTime * 10) / 10} <span style={{ fontSize: '0.75rem', color: C.muted, fontWeight: 500 }}>Hours</span>
                </h4>
                <p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 600 }}>Total Reading Time</p>
                <p style={{ margin: 0, fontSize: '0.65rem', color: C.muted }}>Dynamically recorded reading hours</p>
              </div>
            </div>

            {/* Books Completed Stats Card */}
            <div className="premium-card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Star size={24} fill="#10b981" />
              </div>
              <div>
                <h4 style={{ margin: 0, fontSize: '1.35rem', fontWeight: '800' }}>
                  {completedBooks.length} <span style={{ fontSize: '0.75rem', color: C.muted, fontWeight: 500 }}>Fully Read</span>
                </h4>
                <p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 600 }}>Books Completed</p>
                <p style={{ margin: 0, fontSize: '0.65rem', color: C.muted }}>Books finished 100% on Redify</p>
              </div>
            </div>

            {/* Favorite Genre Card */}
            <div className="premium-card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(236, 72, 153, 0.1)', color: '#ec4899', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Tag size={24} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 700, color: C.text }}>Favorite Genres</p>
                <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                  {favoriteGenres.map((g, i) => (
                    <span key={i} style={{ fontSize: '0.6rem', padding: '0.1rem 0.4rem', borderRadius: '4px', background: C.glassSubtle, color: C.muted, border: `1px solid ${C.border}`, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden', maxWidth: '75px' }} title={g}>
                      {g}
                    </span>
                  ))}
                </div>
              </div>
            </div>

          </div>

          {/* GITHUB-STYLE CONTRIBUTION HEATMAP PANEL */}
          <section className="premium-card" style={{ padding: '1.5rem 2rem', marginBottom: '2.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Calendar size={18} className="text-green-400" /> Reading Activity Heatmap
                </h3>
                <p style={{ margin: 0, fontSize: '0.75rem', color: C.muted }}>Daily reading checklist check-ins across the last 24 weeks</p>
              </div>
              
              {/* Streaks Analytics Box */}
              <div style={{ display: 'flex', gap: '1.5rem', background: C.glassCard, padding: '0.5rem 1rem', borderRadius: '12px', border: `1px solid ${C.border}` }} className="heatmap-metrics">
                <div style={{ textAlign: 'center' }}>
                  <span style={{ display: 'block', fontSize: '0.6rem', fontWeight: 700, color: C.muted, textTransform: 'uppercase' }}>Active Days</span>
                  <span style={{ fontSize: '0.9rem', fontWeight: 800, color: C.accentLight }}>{dashboardStats?.readingDays || 0}</span>
                </div>
                <div style={{ width: '1px', background: C.border }} />
                <div style={{ textAlign: 'center' }}>
                  <span style={{ display: 'block', fontSize: '0.6rem', fontWeight: 700, color: C.muted, textTransform: 'uppercase' }}>Current Streak</span>
                  <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.2rem', justifyContent: 'center' }}>
                    <Flame size={12} fill="#f59e0b" /> {dashboardStats?.streak || 0}d
                  </span>
                </div>
              </div>
            </div>

            {/* HEATMAP GRID BOX */}
            <div style={{ display: 'flex', gap: '0.5rem', width: '100%' }}>
              
              {/* Row Labels (Days of Week) */}
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '16px 0 4px', fontSize: '0.6rem', color: C.muted, width: '20px', flexShrink: 0 }}>
                <span>Mon</span>
                <span>Wed</span>
                <span>Fri</span>
              </div>

              <div style={{ flex: 1, overflowX: 'auto', display: 'flex', flexDirection: 'column' }}>
                
                {/* Month Headers */}
                <div style={{ display: 'flex', position: 'relative', height: '14px', fontSize: '0.6rem', color: C.muted, marginBottom: '2px' }}>
                  {monthLabels.map((item, idx) => (
                    <span 
                      key={idx} 
                      style={{ 
                        position: 'absolute', 
                        left: `${(item.index / 24) * 100}%`,
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {item.label}
                    </span>
                  ))}
                </div>

                {/* Heatmap Grid Cell Rows */}
                <div style={{ display: 'grid', gridAutoFlow: 'column', gridTemplateRows: 'repeat(7, 10px)', gap: '3px', paddingBottom: '4px' }}>
                  {heatmapCells.map((cell, idx) => {
                    let cellBg = C.glassSubtle;
                    let borderStyle = '1px solid transparent';
                    
                    if (cell.isLogged) {
                      cellBg = '#10b981'; // Filled emerald
                    } else if (cell.isFuture) {
                      cellBg = 'transparent';
                    }
                    
                    if (cell.isToday) {
                      borderStyle = '1px solid var(--text)';
                    }

                    return (
                      <div 
                        key={idx}
                        style={{ 
                          width: '10px', 
                          height: '10px', 
                          borderRadius: '2px', 
                          background: cellBg,
                          border: borderStyle,
                          opacity: cell.isFuture ? 0.05 : 1,
                          cursor: cell.isFuture ? 'default' : 'pointer',
                          transition: 'all 0.1s'
                        }}
                        onMouseEnter={e => {
                          if (!cell.isFuture) {
                            e.currentTarget.style.transform = 'scale(1.3)';
                            e.currentTarget.style.zIndex = '5';
                          }
                        }}
                        onMouseLeave={e => {
                          e.currentTarget.style.transform = 'scale(1)';
                          e.currentTarget.style.zIndex = '1';
                        }}
                        title={cell.isFuture ? 'Future' : `${cell.date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}: ${cell.isLogged ? 'Read logged' : 'No activity'}`}
                      />
                    );
                  })}
                </div>

              </div>

            </div>

            {/* Heatmap Legend */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.75rem', fontSize: '0.65rem', color: C.muted }}>
              <span>* Hover squares to inspect date records</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span>Less</span>
                <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: C.glassSubtle }} />
                <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: 'rgba(16, 185, 129, 0.35)' }} />
                <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: 'rgba(16, 185, 129, 0.7)' }} />
                <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#10b981' }} />
                <span>More</span>
              </div>
            </div>

          </section>

          {/* ACTIVE TAB CONTROL CAROUSEL / NAV BAR */}
          <div style={{ borderBottom: `1px solid ${C.border}`, display: 'flex', gap: '1.5rem', marginBottom: '2rem', overflowX: 'auto', scrollbarWidth: 'none' }} className="tab-menu">
            <button onClick={() => setActiveTab('shelf')} style={{ border: 'none', background: 'none', color: activeTab === 'shelf' ? C.accentLight : C.muted, padding: '0.75rem 0.25rem', fontSize: '0.9rem', fontWeight: 700, cursor: 'pointer', borderBottom: activeTab === 'shelf' ? `2px solid ${C.accent}` : 'none', whiteSpace: 'nowrap' }}>
              My Shelf ({shelfBooks.length})
            </button>
            <button onClick={() => setActiveTab('favorites')} style={{ border: 'none', background: 'none', color: activeTab === 'favorites' ? C.accentLight : C.muted, padding: '0.75rem 0.25rem', fontSize: '0.9rem', fontWeight: 700, cursor: 'pointer', borderBottom: activeTab === 'favorites' ? `2px solid ${C.accent}` : 'none', whiteSpace: 'nowrap' }}>
              Favorites ({favoriteBooks.length})
            </button>
            <button onClick={() => setActiveTab('recent')} style={{ border: 'none', background: 'none', color: activeTab === 'recent' ? C.accentLight : C.muted, padding: '0.75rem 0.25rem', fontSize: '0.9rem', fontWeight: 700, cursor: 'pointer', borderBottom: activeTab === 'recent' ? `2px solid ${C.accent}` : 'none', whiteSpace: 'nowrap' }}>
              Recently Read ({recentBooks.length})
            </button>
            <button onClick={() => setActiveTab('notes')} style={{ border: 'none', background: 'none', color: activeTab === 'notes' ? C.accentLight : C.muted, padding: '0.75rem 0.25rem', fontSize: '0.9rem', fontWeight: 700, cursor: 'pointer', borderBottom: activeTab === 'notes' ? `2px solid ${C.accent}` : 'none', whiteSpace: 'nowrap' }}>
              My Highlights ({notes.length})
            </button>
            {user?.role === 'Admin' && (
              <button onClick={() => setActiveTab('admin')} style={{ border: 'none', background: 'none', color: activeTab === 'admin' ? '#c084fc' : C.muted, padding: '0.75rem 0.25rem', fontSize: '0.9rem', fontWeight: 700, cursor: 'pointer', borderBottom: activeTab === 'admin' ? `2px solid #a855f7` : 'none', whiteSpace: 'nowrap' }}>
                Admin Portal
              </button>
            )}
          </div>

          {/* ACTIVE TABS VIEWPORT */}
          <div style={{ marginBottom: '3rem' }}>
            
            {/* Shelf Tab */}
            {activeTab === 'shelf' && (
              <div>
                {shelfBooks.length === 0 ? (
                  <EmptyState icon={Library} title="Your shelf is empty" desc="Add books to your shelf to start building your personal digital reading room." buttonText="Explore Catalog" action={() => navigate('/')} />
                ) : (
                  <BookGrid books={shelfBooks} onBookClick={(id) => navigate(`/book/${id}`)} userId={user.id} />
                )}
              </div>
            )}

            {/* Favorites Tab */}
            {activeTab === 'favorites' && (
              <div>
                {favoriteBooks.length === 0 ? (
                  <EmptyState icon={Heart} title="No favorites added yet" desc="Heart books in the library catalog to quickly bookmark them in your favorites list." buttonText="Explore Catalog" action={() => navigate('/')} />
                ) : (
                  <BookGrid books={favoriteBooks} onBookClick={(id) => navigate(`/book/${id}`)} userId={user.id} />
                )}
              </div>
            )}

            {/* Recently Read / Continue Reading Tab */}
            {activeTab === 'recent' && (
              <div>
                {recentBooks.length === 0 ? (
                  <EmptyState icon={Clock} title="No recently read books" desc="Once you open any book and begin reading, it will show up here along with your saved progress." buttonText="Explore Catalog" action={() => navigate('/')} />
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1.5rem' }}>
                    {recentBooks.map((book) => {
                      const progress = JSON.parse(localStorage.getItem(`progress_${user.id}_${book.id}`) || '{}');
                      const pCount = book.pages || book.content?.pages?.length || 3;
                      const curPage = progress.currentPage || 0;
                      const pct = Math.round(((curPage + 1) / pCount) * 100);

                      return (
                        <div key={book.id} className="premium-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
                            <div style={{ width: '70px', height: '100px', borderRadius: '8px', overflow: 'hidden', background: '#18181b', flexShrink: 0 }}>
                              <img src={book.coverUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, lineClamp: 2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{book.title}</h4>
                              <p style={{ margin: '0.2rem 0 0', fontSize: '0.75rem', color: C.muted }}>by {book.author}</p>
                              <span style={{ display: 'inline-block', fontSize: '0.65rem', padding: '0.1rem 0.35rem', borderRadius: '4px', background: C.accentBg, color: C.accentLight, marginTop: '0.5rem', fontWeight: 600 }}>
                                {pct}% Read
                              </span>
                            </div>
                          </div>

                          <div>
                            <div style={{ width: '100%', height: '4px', background: C.glassSubtle, borderRadius: '2px', overflow: 'hidden', marginBottom: '1rem' }}>
                              <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', background: C.accent }} />
                            </div>
                            <button 
                              onClick={() => navigate(`/read/${book.id}`)}
                              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '0.6rem', borderRadius: '10px', background: C.accent, border: 'none', color: 'white', fontWeight: '700', cursor: 'pointer', fontSize: '0.8rem', transition: 'all 0.2s' }}
                              onMouseEnter={e => e.currentTarget.style.background = C.accentLight}
                              onMouseLeave={e => e.currentTarget.style.background = C.accent}
                            >
                              <Play size={14} fill="white" /> Resume Reading
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* My Notes Tab */}
            {activeTab === 'notes' && (
              <div>
                {notes.length === 0 ? (
                  <EmptyState icon={FileText} title="No highlights saved yet" desc="While reading a book in Redify, type reflections or copy memorable quotes into the left side panel to save them here." buttonText="Start Reading" action={() => {
                    const lastId = localStorage.getItem('lastReadBook');
                    if (lastId) navigate(`/read/${lastId}`);
                    else navigate('/');
                  }} />
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
                    {notes.map((note) => (
                      <div key={note.id} className="premium-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                          <div>
                            <span style={{ display: 'inline-block', fontSize: '0.65rem', padding: '0.1rem 0.45rem', borderRadius: '4px', background: C.accentBg, color: C.accentLight, fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                              {note.bookTitle}
                            </span>
                            <p style={{ margin: 0, fontSize: '0.65rem', color: C.muted }}>Page {note.page} • {new Date(note.createdAt).toLocaleDateString()}</p>
                          </div>
                          <button 
                            onClick={() => deleteNote(note.id)}
                            style={{ background: 'rgba(239, 68, 68, 0.05)', border: 'none', color: '#f87171', cursor: 'pointer', padding: '6px', borderRadius: '8px', transition: 'all 0.2s' }}
                            title="Delete note"
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.15)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.05)'}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        
                        <blockquote style={{ margin: 0, paddingLeft: '0.75rem', borderLeft: `3px solid ${C.accent}`, fontStyle: 'italic', fontSize: '0.85rem', color: C.text, lineHeight: '1.6' }}>
                          "{note.content}"
                        </blockquote>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Admin Deck Tab */}
            {activeTab === 'admin' && user?.role === 'Admin' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                
                {/* Live Stats Row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem' }} className="admin-stats-row">
                  <div className="premium-card" style={{ padding: '1.25rem', background: 'rgba(168, 85, 247, 0.05)' }}>
                    <p style={{ margin: 0, fontSize: '0.7rem', color: '#c084fc', fontWeight: 700, textTransform: 'uppercase' }}>Database</p>
                    <h3 style={{ margin: '0.2rem 0', fontSize: '1.75rem', fontWeight: 800 }}>{adminStats?.totalUsers ?? '—'}</h3>
                    <p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 600 }}>Total Registered Users</p>
                  </div>
                  <div className="premium-card" style={{ padding: '1.25rem', background: 'rgba(16, 185, 129, 0.05)' }}>
                    <p style={{ margin: 0, fontSize: '0.7rem', color: C.accentLight, fontWeight: 700, textTransform: 'uppercase' }}>Library</p>
                    <h3 style={{ margin: '0.2rem 0', fontSize: '1.75rem', fontWeight: 800 }}>{adminStats?.totalBooks ?? '—'}</h3>
                    <p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 600 }}>Total Books Uploaded</p>
                  </div>
                  <div className="premium-card" style={{ padding: '1.25rem', background: 'rgba(59, 130, 246, 0.05)' }}>
                    <p style={{ margin: 0, fontSize: '0.7rem', color: '#60a5fa', fontWeight: 700, textTransform: 'uppercase' }}>Engagement</p>
                    <h3 style={{ margin: '0.2rem 0', fontSize: '1.75rem', fontWeight: 800 }}>{adminStats?.activeReaders ?? '—'}</h3>
                    <p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 600 }}>Active Readers</p>
                  </div>
                  <div className="premium-card" style={{ padding: '1.25rem', background: 'rgba(245, 158, 11, 0.05)' }}>
                    <p style={{ margin: 0, fontSize: '0.7rem', color: '#fbbf24', fontWeight: 700, textTransform: 'uppercase' }}>Genres</p>
                    <h3 style={{ margin: '0.2rem 0', fontSize: '1.75rem', fontWeight: 800 }}>{adminStats?.totalCategories ?? '—'}</h3>
                    <p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 600 }}>Total Categories</p>
                  </div>
                </div>

                {/* Admin Quick Actions Dashboard */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }} className="admin-actions-grid">
                  
                  {/* Upload Actions Panel */}
                  <div className="premium-card" style={{ padding: '1.5rem' }}>
                    <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Book Ingestion Panel</h4>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: C.muted, marginBottom: '1.5rem' }}>Upload Gutenberg or custom files to populate the book databases directly.</p>
                    <button 
                      onClick={() => setShowUploadModal(true)}
                      style={{ padding: '0.75rem 1.5rem', borderRadius: '12px', background: C.accent, color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}
                    >
                      <Plus size={16} /> Upload New Book File
                    </button>
                  </div>

                  {/* Redirection Shortcuts */}
                  <div className="premium-card" style={{ padding: '1.5rem' }}>
                    <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Administration Redirects</h4>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: C.muted, marginBottom: '1.5rem' }}>Quickly access deep configurations portals to manage roles and bookshelves.</p>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                      <button 
                        onClick={() => navigate('/admin')}
                        style={{ padding: '0.75rem 1.25rem', borderRadius: '12px', background: C.glassSubtle, border: `1px solid ${C.border}`, color: C.text, fontWeight: 700, cursor: 'pointer', fontSize: '0.85rem' }}
                      >
                        Manage Users
                      </button>
                      <button 
                        onClick={() => navigate('/admin')}
                        style={{ padding: '0.75rem 1.25rem', borderRadius: '12px', background: C.glassSubtle, border: `1px solid ${C.border}`, color: C.text, fontWeight: 700, cursor: 'pointer', fontSize: '0.85rem' }}
                      >
                        Manage Books Table
                      </button>
                    </div>
                  </div>

                </div>

              </div>
            )}

          </div>

          {/* CONTINUE READING WIDGET ROW (IF SHELF NOT EMPTY) */}
          {recentBooks.length > 0 && activeTab !== 'recent' && (
            <section style={{ marginBottom: '2.5rem' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '800', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Clock size={18} className="text-emerald-400" /> Continue Reading
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.25rem' }}>
                {recentBooks.slice(0, 3).map((book) => {
                  const progress = JSON.parse(localStorage.getItem(`progress_${user.id}_${book.id}`) || '{}');
                  const pCount = book.pages || book.content?.pages?.length || 3;
                  const curPage = progress.currentPage || 0;
                  const pct = Math.round(((curPage + 1) / pCount) * 100);

                  return (
                    <div key={book.id} className="premium-card" style={{ padding: '1rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
                      <div style={{ width: '56px', height: '80px', borderRadius: '6px', overflow: 'hidden', background: '#121215', flexShrink: 0 }}>
                        <img src={book.coverUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.title}</h4>
                        <p style={{ margin: '0.1rem 0 0', fontSize: '0.75rem', color: C.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>by {book.author}</p>
                        
                        {/* Tiny Reading Bar */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
                          <div style={{ flex: 1, height: '3px', background: 'rgba(255,255,255,0.05)', borderRadius: '1.5px', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', background: C.accent }} />
                          </div>
                          <span style={{ fontSize: '0.6rem', color: C.accentLight, fontWeight: 700 }}>{pct}%</span>
                        </div>
                      </div>
                      <button 
                        onClick={() => navigate(`/read/${book.id}`)}
                        style={{ width: '32px', height: '32px', borderRadius: '50%', background: C.accentBg, border: `1px solid ${C.accentBorder}`, color: C.accentLight, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
                        title="Resume Reading"
                      >
                        <Play size={12} fill="currentColor" style={{ marginLeft: '1.5px' }} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* DYNAMIC MATCHMAKING RECOMMENDATIONS ROW */}
          {recommendations.length > 0 && (
            <section style={{ marginBottom: '2.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Compass size={18} className="text-emerald-400" /> Recommended For You
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.75rem', color: C.muted }}>Match scoring computed dynamically based on shelf categories</p>
                </div>
              </div>
              
              <div className="horizontal-carousel">
                {recommendations.map(book => (
                  <div 
                    key={book.id} 
                    onClick={() => navigate(`/book/${book.id}`)}
                    className="premium-card" 
                    style={{ padding: '0.85rem', width: '160px', flexShrink: 0, cursor: 'pointer', position: 'relative' }}
                  >
                    <div style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', zIndex: 5, fontSize: '0.6rem', fontWeight: 700, padding: '0.15rem 0.35rem', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.95)', color: 'white', backdropFilter: 'blur(4px)' }}>
                      {book.matchPercent}% Match
                    </div>
                    
                    <div style={{ aspectRatio: '2/3', background: '#121215', borderRadius: '10px', overflow: 'hidden', marginBottom: '0.75rem', border: `1px solid ${C.border}` }}>
                      <img src={book.coverUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                    <h4 style={{ margin: 0, fontSize: '0.8rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.title}</h4>
                    <p style={{ margin: 0, fontSize: '0.7rem', color: C.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.author}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* DUAL WIDGET SECTION: TRENDING BOOKS AND RECENTLY ADDED */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', marginBottom: '2.5rem' }} className="dual-catalog-grid">
            
            {/* Trending Carousel */}
            <section>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '800', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Star size={18} className="text-yellow-400" /> Trending This Week
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {allBooks.slice().sort((a, b) => b.reviewsCount - a.reviewsCount).slice(0, 3).map((book, idx) => (
                  <div 
                    key={book.id} 
                    onClick={() => navigate(`/book/${book.id}`)}
                    className="premium-card" 
                    style={{ padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', gap: '1rem', cursor: 'pointer' }}
                  >
                    <span style={{ fontSize: '1.25rem', fontWeight: 800, color: 'rgba(255,255,255,0.08)', width: '20px' }}>#{idx + 1}</span>
                    <div style={{ width: '40px', height: '56px', borderRadius: '4px', overflow: 'hidden', background: '#121215', flexShrink: 0 }}>
                      <img src={book.coverUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.title}</h4>
                      <p style={{ margin: 0, fontSize: '0.7rem', color: C.muted }}>by {book.author}</p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', color: '#fbbf24', fontSize: '0.75rem', fontWeight: 700 }}>
                      <Star size={12} fill="#fbbf24" /> {book.rating || '4.5'}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Recently Added Table */}
            <section>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '800', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Plus size={18} className="text-blue-400" /> Recently Added
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {allBooks.slice(-3).reverse().map((book) => (
                  <div 
                    key={book.id} 
                    onClick={() => navigate(`/book/${book.id}`)}
                    className="premium-card" 
                    style={{ padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', gap: '1rem', cursor: 'pointer' }}
                  >
                    <div style={{ width: '40px', height: '56px', borderRadius: '4px', overflow: 'hidden', background: '#121215', flexShrink: 0 }}>
                      <img src={book.coverUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.title}</h4>
                      <p style={{ margin: 0, fontSize: '0.7rem', color: C.muted }}>by {book.author}</p>
                    </div>
                    <span style={{ fontSize: '0.65rem', color: C.muted, padding: '0.15rem 0.45rem', borderRadius: '6px', background: 'rgba(255,255,255,0.02)', border: `1px solid ${C.border}` }}>
                      {book.category}
                    </span>
                  </div>
                ))}
              </div>
            </section>

          </div>

          {/* QUICK ACTIONS CONSOLE */}
          <section style={{ marginBottom: '2.5rem' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: '800', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Compass size={18} className="text-purple-400" /> Quick Actions Console
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem' }} className="quick-actions-grid">
              {quickActions.map((qa, i) => (
                <div 
                  key={i} 
                  onClick={qa.action}
                  className="premium-card" 
                  style={{ padding: '1.25rem', cursor: 'pointer', display: 'flex', gap: '1rem', alignItems: 'center' }}
                >
                  <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'rgba(139, 92, 246, 0.08)', color: '#a855f7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <qa.icon size={18} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <h4 style={{ margin: 0, fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.2rem', color: C.text }}>
                      {qa.title} <ArrowUpRight size={10} style={{ opacity: 0.5 }} />
                    </h4>
                    <p style={{ margin: 0, fontSize: '0.65rem', color: C.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{qa.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

        </main>

      </div>

      {/* ADMIN UPLOAD BOOK POPUP DIALOG MODAL */}
      {showUploadModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', zIndex: 110, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
          <div className="premium-card" style={{ background: '#0e0e13', width: '100%', maxWidth: '650px', maxHeight: '90vh', overflowY: 'auto', border: `1px solid ${C.border}`, boxShadow: '0 20px 50px rgba(0,0,0,0.6)' }} onClick={e => e.stopPropagation()}>
            
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem 1.5rem', borderBottom: `1px solid ${C.border}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Upload size={20} className="text-purple-400" />
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>Admin Ingestion Console — Upload Book</h3>
              </div>
              <button onClick={() => setShowUploadModal(false)} style={{ background: 'none', border: 'none', color: C.muted, cursor: 'pointer', padding: '4px' }}>
                <X size={20} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleUploadBook} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {uploadError && (
                <div style={{ padding: '0.75rem 1rem', borderRadius: '10px', background: C.dangerBg, border: `1px solid rgba(239, 68, 68, 0.2)`, color: '#f87171', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <X size={16} /> {uploadError}
                </div>
              )}

              {uploadSuccess && (
                <div style={{ padding: '0.75rem 1rem', borderRadius: '10px', background: C.accentBg, border: `1px solid ${C.accentBorder}`, color: C.accentLight, fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Check size={16} /> Book successfully created and imported into Library!
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }} className="form-row-2">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: C.muted }}>Book Title *</label>
                  <input 
                    type="text" value={uploadForm.title} onChange={e => setUploadForm({...uploadForm, title: e.target.value})}
                    placeholder="e.g. Beyond Good and Evil"
                    style={{ background: C.glassSubtle, border: `1px solid ${C.border}`, borderRadius: '10px', padding: '0.65rem 0.85rem', color: C.text, fontSize: '0.85rem', outline: 'none' }}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: C.muted }}>Author Name *</label>
                  <input 
                    type="text" value={uploadForm.author} onChange={e => setUploadForm({...uploadForm, author: e.target.value})}
                    placeholder="e.g. Friedrich Nietzsche"
                    style={{ background: C.glassSubtle, border: `1px solid ${C.border}`, borderRadius: '10px', padding: '0.65rem 0.85rem', color: C.text, fontSize: '0.85rem', outline: 'none' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }} className="form-row-2">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: C.muted }}>Category (Subject) *</label>
                  <input 
                    type="text" value={uploadForm.category} onChange={e => setUploadForm({...uploadForm, category: e.target.value})}
                    placeholder="e.g. Philosophy, Self-Help, Fiction"
                    style={{ background: C.glassSubtle, border: `1px solid ${C.border}`, borderRadius: '10px', padding: '0.65rem 0.85rem', color: C.text, fontSize: '0.85rem', outline: 'none' }}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: C.muted }}>Specific Genre (Optional)</label>
                  <input 
                    type="text" value={uploadForm.genre} onChange={e => setUploadForm({...uploadForm, genre: e.target.value})}
                    placeholder="e.g. Existentialism"
                    style={{ background: C.glassSubtle, border: `1px solid ${C.border}`, borderRadius: '10px', padding: '0.65rem 0.85rem', color: C.text, fontSize: '0.85rem', outline: 'none' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }} className="form-row-2">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600, color: C.muted }}>Cover Image URL</label>
                  <input 
                    type="text" value={uploadForm.coverUrl} onChange={e => setUploadForm({...uploadForm, coverUrl: e.target.value})}
                    placeholder="https://images.unsplash.com/..."
                    style={{ background: C.glassSubtle, border: `1px solid ${C.border}`, borderRadius: '10px', padding: '0.65rem 0.85rem', color: C.text, fontSize: '0.85rem', outline: 'none' }}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 600, color: C.muted }}>Total Pages</label>
                    <input 
                      type="number" value={uploadForm.pages} onChange={e => setUploadForm({...uploadForm, pages: e.target.value})}
                      style={{ background: C.glassSubtle, border: `1px solid ${C.border}`, borderRadius: '10px', padding: '0.65rem 0.85rem', color: C.text, fontSize: '0.85rem', outline: 'none' }}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 600, color: C.muted }}>Year</label>
                    <input 
                      type="text" value={uploadForm.publishedYear} onChange={e => setUploadForm({...uploadForm, publishedYear: e.target.value})}
                      style={{ background: C.glassSubtle, border: `1px solid ${C.border}`, borderRadius: '10px', padding: '0.65rem 0.85rem', color: C.text, fontSize: '0.85rem', outline: 'none' }}
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: C.muted }}>Description Summary</label>
                <textarea 
                  value={uploadForm.description} onChange={e => setUploadForm({...uploadForm, description: e.target.value})}
                  placeholder="Provide a compelling overview of this book for readers..."
                  style={{ background: C.glassSubtle, border: `1px solid ${C.border}`, borderRadius: '10px', padding: '0.65rem 0.85rem', color: C.text, fontSize: '0.85rem', outline: 'none', minHeight: '60px', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: C.muted }}>Sample Reading Content (First Page Text)</label>
                <textarea 
                  value={uploadForm.sampleContent} onChange={e => setUploadForm({...uploadForm, sampleContent: e.target.value})}
                  placeholder="Enter the full text for page 1 of this book. Readers will see this when opening the book reader..."
                  style={{ background: C.glassSubtle, border: `1px solid ${C.border}`, borderRadius: '10px', padding: '0.65rem 0.85rem', color: C.text, fontSize: '0.85rem', outline: 'none', minHeight: '80px', resize: 'vertical' }}
                />
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '0.5rem', borderTop: `1px solid ${C.border}`, paddingTop: '1.25rem' }}>
                <button 
                  type="button" onClick={() => setShowUploadModal(false)}
                  style={{ padding: '0.65rem 1.25rem', borderRadius: '12px', background: C.glassCard, border: `1px solid ${C.border}`, color: C.text, fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem' }}
                >
                  Cancel
                </button>
                <button 
                  type="submit" disabled={uploading}
                  style={{ padding: '0.65rem 1.5rem', borderRadius: '12px', background: C.accent, border: 'none', color: 'white', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                  {uploading ? <Loader2 className="animate-spin" size={16} /> : <Check size={16} />} 
                  {uploading ? 'Uploading...' : 'Publish Book'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* MOBILE CSS MEDIA QUERY SIMULATION OVERLAY */}
      <style>{`
        @media (max-width: 1024px) {
          .analytics-grid {
            grid-template-columns: repeat(2, 1fr) !important;
          }
          .secondary-stats-grid {
            grid-template-columns: 1fr !important;
          }
          .quick-actions-grid {
            grid-template-columns: repeat(2, 1fr) !important;
          }
        }

        @media (max-width: 768px) {
          .dashboard-sidebar {
            position: fixed !important;
            top: 64px !important;
            left: 0 !important;
            height: calc(100vh - 64px) !important;
            transform: translateX(-100%) !important;
          }
          .dashboard-sidebar.mobile-open {
            transform: translateX(0) !important;
          }
          .mobile-hamburger-btn {
            display: flex !important;
          }
          .dashboard-main-content {
            padding: 1.5rem !important;
          }
          .analytics-grid {
            grid-template-columns: 1fr !important;
          }
          .dual-catalog-grid {
            grid-template-columns: 1fr !important;
          }
          .quick-actions-grid {
            grid-template-columns: 1fr !important;
          }
          .admin-stats-row {
            grid-template-columns: repeat(2, 1fr) !important;
          }
          .admin-actions-grid {
            grid-template-columns: 1fr !important;
          }
          .heatmap-metrics {
            width: 100% !important;
            justify-content: space-around !important;
            margin-top: 0.5rem !important;
          }
        }
      `}</style>
    </div>
  );
}

function MenuItem({ icon: Icon, label, count, active = false, onClick }) {
  return (
    <button 
      onClick={onClick}
      className={active ? 'active-tab-btn' : ''}
      style={{ 
        display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid transparent',
        background: 'transparent', color: C.muted, cursor: 'pointer', fontSize: '0.85rem', width: '100%', textAlign: 'left',
        transition: 'all 0.2s', fontWeight: 600
      }}
      onMouseEnter={e => {
        if (!active) {
          e.currentTarget.style.background = C.glassCard;
          e.currentTarget.style.color = C.text;
        }
      }}
      onMouseLeave={e => {
        if (!active) {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = C.muted;
        }
      }}
    >
      <Icon size={18} /> <span style={{ flex: 1 }}>{label}</span>
      {count !== undefined && (
        <span style={{ 
          fontSize: '0.7rem', 
          background: active ? C.accentBg : C.glassSubtle, 
          padding: '0.1rem 0.45rem', 
          borderRadius: '6px', 
          color: active ? C.accentLight : C.muted,
          border: active ? `1px solid ${C.accentBorder}` : `1px solid ${C.border}`
        }}>{count}</span>
      )}
    </button>
  );
}

function BookGrid({ books, onBookClick, userId }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '1.5rem' }}>
      {books.map((book) => {
        const progress = JSON.parse(localStorage.getItem(`progress_${userId}_${book.id}`) || '{}');
        const pCount = book.pages || book.content?.pages?.length || 3;
        const curPage = progress.currentPage || 0;
        const pct = Math.round(((curPage + 1) / pCount) * 100);

        return (
          <div 
            key={book.id} 
            onClick={() => onBookClick(book.id)} 
            className="premium-card"
            style={{ cursor: 'pointer', padding: '0.85rem', position: 'relative' }}
          >
            <div style={{ aspectRatio: '2/3', background: '#121215', borderRadius: '12px', overflow: 'hidden', marginBottom: '0.75rem', border: `1px solid ${C.border}` }}>
              <img src={book.coverUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            
            <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: C.text }}>{book.title}</h4>
            <p style={{ margin: '0.1rem 0 0', fontSize: '0.75rem', color: C.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.author}</p>
            
            {/* Display reading status if started */}
            {pct > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.5rem' }}>
                <div style={{ flex: 1, height: '3px', background: C.glassSubtle, borderRadius: '1.5px', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', background: pct >= 100 ? '#10b981' : '#3b82f6' }} />
                </div>
                <span style={{ fontSize: '0.65rem', fontWeight: 700, color: pct >= 100 ? '#10b981' : '#3b82f6' }}>
                  {pct >= 100 ? 'Completed' : `${pct}%`}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function EmptyState({ icon: Icon, title, desc, buttonText, action }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 2rem', textAlign: 'center', background: C.surface, borderRadius: '20px', border: `1px dashed ${C.border}`, color: C.muted }}>
      <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: C.glassCard, border: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.muted, marginBottom: '1.25rem' }}>
        <Icon size={26} />
      </div>
      <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: C.text, marginBottom: '0.5rem' }}>{title}</h4>
      <p style={{ margin: 0, fontSize: '0.8rem', color: C.muted, maxWidth: '380px', lineHeight: '1.6', marginBottom: '1.5rem' }}>{desc}</p>
      {buttonText && (
        <button 
          onClick={action}
          style={{ padding: '0.6rem 1.25rem', borderRadius: '10px', background: C.accentBg, border: `1px solid ${C.accentBorder}`, color: C.accentLight, fontWeight: 700, cursor: 'pointer', fontSize: '0.8rem' }}
        >
          {buttonText}
        </button>
      )}
    </div>
  );
}
