const { Sequelize, DataTypes } = require('sequelize');
require('dotenv').config();

const dbUrl = process.env.DATABASE_URL;

// Configure SSL dynamically for hosted environments (like Render/Railway)
const dialectOptions = {};
const isLocalhost = 
  process.env.DB_HOST === 'localhost' || 
  process.env.DB_HOST === '127.0.0.1' || 
  (dbUrl && (dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1')));

if (process.env.DB_SSL === 'true' || (process.env.NODE_ENV === 'production' && !isLocalhost)) {
  dialectOptions.ssl = {
    require: true,
    rejectUnauthorized: false // Required for platforms like Render/Railway that use self-signed certificates
  };
}

let sequelize;
if (dbUrl) {
  sequelize = new Sequelize(dbUrl, {
    dialect: 'mysql',
    logging: false,
    dialectOptions,
    pool: {
      max: parseInt(process.env.DB_POOL_MAX) || 5,
      min: parseInt(process.env.DB_POOL_MIN) || 0,
      acquire: parseInt(process.env.DB_POOL_ACQUIRE) || 30000,
      idle: parseInt(process.env.DB_POOL_IDLE) || 10000
    }
  });
} else {
  sequelize = new Sequelize(
    process.env.DB_NAME || 'redify',
    process.env.DB_USER || 'root',
    process.env.DB_PASSWORD || '',
    {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 3306,
      dialect: 'mysql',
      logging: false,
      dialectOptions,
      pool: {
        max: parseInt(process.env.DB_POOL_MAX) || 5,
        min: parseInt(process.env.DB_POOL_MIN) || 0,
        acquire: parseInt(process.env.DB_POOL_ACQUIRE) || 30000,
        idle: parseInt(process.env.DB_POOL_IDLE) || 10000
      }
    }
  );
}

const User = sequelize.define('User', {
  name: { type: DataTypes.STRING, allowNull: false },
  email: { type: DataTypes.STRING, unique: true, allowNull: false },
  password: { type: DataTypes.STRING, allowNull: true },
  avatar: { type: DataTypes.STRING },
  bio: { type: DataTypes.TEXT },
  role: { type: DataTypes.STRING, defaultValue: 'Reader' },
  googleId: { type: DataTypes.STRING },
  emailVerified: { type: DataTypes.BOOLEAN, defaultValue: false },
  readingGoal: { type: DataTypes.INTEGER, defaultValue: 20 },
  readingTime: { type: DataTypes.FLOAT, defaultValue: 0.0 }
});

const Book = sequelize.define('Book', {
  title: { type: DataTypes.STRING, allowNull: false },
  author: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT },
  coverUrl: { type: DataTypes.STRING },
  genre: { type: DataTypes.STRING },
  category: { type: DataTypes.STRING },
  rating: { type: DataTypes.FLOAT, defaultValue: 0 },
  reviewsCount: { type: DataTypes.INTEGER, defaultValue: 0 },
  pages: { type: DataTypes.INTEGER },
  publisher: { type: DataTypes.STRING },
  language: { type: DataTypes.STRING, defaultValue: 'English' },
  publishedYear: { type: DataTypes.STRING },
  content: { type: DataTypes.JSON } // Storing chapters/pages as JSON for simplicity
});

const Review = sequelize.define('Review', {
  userName: { type: DataTypes.STRING },
  comment: { type: DataTypes.TEXT },
  rating: { type: DataTypes.INTEGER },
  avatar: { type: DataTypes.STRING }
});

const Category = sequelize.define('Category', {
  name: { type: DataTypes.STRING, unique: true, allowNull: false }
});

const ReadingLog = sequelize.define('ReadingLog', {
  date: { type: DataTypes.DATEONLY, allowNull: false }
});

const Note = sequelize.define('Note', {
  content: { type: DataTypes.TEXT, allowNull: false },
  page: { type: DataTypes.INTEGER },
  bookId: { type: DataTypes.INTEGER },
  bookTitle: { type: DataTypes.STRING }
});

// Relationships
User.hasMany(ReadingLog);
ReadingLog.belongsTo(User);

User.hasMany(Note);
Note.belongsTo(User);

Book.hasMany(Review);
Review.belongsTo(Book);

module.exports = { sequelize, User, Book, Review, ReadingLog, Category, Note };
