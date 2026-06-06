import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Star, BookmarkPlus, Bookmark, Heart } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function BookCard({ book }) {
  const [hovered, setHovered] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();

  const [isFavorited, setIsFavorited] = useState(false);
  const [isOnShelf, setIsOnShelf] = useState(false);

  useEffect(() => {
    if (!user) {
      setIsFavorited(false);
      setIsOnShelf(false);
      return;
    }
    const favKey = `favorites_${user.id}`;
    const shelfKey = `shelf_${user.id}`;
    
    const favorites = JSON.parse(localStorage.getItem(favKey) || '[]');
    setIsFavorited(favorites.includes(parseInt(book.id)));
    
    const shelf = JSON.parse(localStorage.getItem(shelfKey) || '[]');
    setIsOnShelf(shelf.includes(parseInt(book.id)));
  }, [user, book.id]);

  const handleRead = (e) => {
    e.stopPropagation();
    navigate(`/read/${book.id}`);
  };

  const toggleFavorite = (e) => {
    e.stopPropagation();
    if (!user) {
      navigate('/login');
      return;
    }
    const favKey = `favorites_${user.id}`;
    const favorites = JSON.parse(localStorage.getItem(favKey) || '[]');
    const bookIdInt = parseInt(book.id);
    let newFavs;
    if (isFavorited) {
      newFavs = favorites.filter(fid => parseInt(fid) !== bookIdInt);
    } else {
      newFavs = [...favorites, bookIdInt];
    }
    localStorage.setItem(favKey, JSON.stringify(newFavs));
    setIsFavorited(!isFavorited);
  };

  const toggleShelf = (e) => {
    e.stopPropagation();
    if (!user) {
      navigate('/login');
      return;
    }
    const shelfKey = `shelf_${user.id}`;
    const shelf = JSON.parse(localStorage.getItem(shelfKey) || '[]');
    const bookIdInt = parseInt(book.id);
    let newShelf;
    if (isOnShelf) {
      newShelf = shelf.filter(sid => parseInt(sid) !== bookIdInt);
    } else {
      newShelf = [...shelf, bookIdInt];
    }
    localStorage.setItem(shelfKey, JSON.stringify(newShelf));
    setIsOnShelf(!isOnShelf);
  };

  const fifteenDaysAgo = new Date();
  fifteenDaysAgo.setDate(fifteenDaysAgo.getDate() - 15);
  const isNewRelease = book.createdAt && new Date(book.createdAt) >= fifteenDaysAgo;

  return (
    <div
      className="group cursor-pointer flex flex-col gap-3"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={handleRead}
    >
      {/* Cover Image */}
      <div
        className="relative rounded-xl overflow-hidden"
        style={{
          aspectRatio: '2/3',
          border: '1px solid var(--border)',
          background: 'var(--surface)',
          boxShadow: hovered ? '0 20px 40px -10px rgba(16,185,129,0.18)' : '0 4px 20px rgba(0,0,0,0.2)',
          transform: hovered ? 'translateY(-4px)' : 'translateY(0)',
          transition: 'all 0.35s ease',
        }}
      >
        <img
          src={book.coverUrl}
          alt={book.title}
          className="w-full h-full object-cover transition-transform duration-500"
          style={{ transform: hovered ? 'scale(1.08)' : 'scale(1)' }}
        />

        {isNewRelease && (
          <div
            style={{
              position: 'absolute',
              top: '12px',
              left: '12px',
              background: 'var(--accent)',
              color: 'white',
              fontSize: '0.65rem',
              fontWeight: '700',
              padding: '0.25rem 0.5rem',
              borderRadius: '6px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              zIndex: 10,
              boxShadow: '0 4px 10px rgba(16,185,129,0.3)',
            }}
          >
            New
          </div>
        )}

        {/* Hover Overlay */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 animate-fade-in"
          style={{
            background: 'rgba(0,0,0,0.65)',
            opacity: hovered ? 1 : 0,
            transition: 'opacity 0.3s',
          }}
        >
          <button
            onClick={handleRead}
            style={{
              width: '120px',
              padding: '0.5rem 0',
              borderRadius: '8px',
              background: 'var(--accent)',
              color: 'white',
              fontWeight: '600',
              fontSize: '0.875rem',
              border: 'none',
              cursor: 'pointer',
              transform: hovered ? 'translateY(0)' : 'translateY(14px)',
              transition: 'transform 0.3s 0.05s, background 0.2s',
              boxShadow: '0 4px 20px rgba(16,185,129,0.3)',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--accent-light)'}
            onMouseLeave={e => e.currentTarget.style.background = 'var(--accent)'}
          >
            Read Now
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); navigate(`/book/${book.id}`); }}
            style={{
              width: '120px',
              padding: '0.5rem 0',
              borderRadius: '8px',
              background: 'rgba(255,255,255,0.1)',
              color: 'white',
              fontWeight: '600',
              fontSize: '0.875rem',
              border: '1px solid rgba(255,255,255,0.2)',
              cursor: 'pointer',
              transform: hovered ? 'translateY(0)' : 'translateY(20px)',
              transition: 'transform 0.3s 0.1s, background 0.2s',
              backdropFilter: 'blur(4px)',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.2)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
          >
            Details
          </button>
        </div>

        {/* Floating Controls */}
        <div
          className="absolute top-3 right-3 flex gap-2"
          style={{
            opacity: hovered ? 1 : 0.6,
            transform: hovered ? 'translateY(0)' : 'translateY(-4px)',
            transition: 'all 0.3s',
            zIndex: 10,
          }}
        >
          {/* Favorite (Heart) Button */}
          <button
            onClick={toggleFavorite}
            className="rounded-full transition-colors flex items-center justify-center hover:scale-105"
            style={{
              padding: '0.45rem',
              background: 'rgba(0,0,0,0.6)',
              backdropFilter: 'blur(8px)',
              border: 'none',
              cursor: 'pointer',
              color: isFavorited ? '#ef4444' : 'rgba(255,255,255,0.7)',
              transition: 'all 0.2s',
            }}
          >
            <Heart
              style={{ width: '18px', height: '18px' }}
              fill={isFavorited ? '#ef4444' : 'none'}
            />
          </button>

          {/* Shelf (Bookmark) Button */}
          <button
            onClick={toggleShelf}
            className="rounded-full transition-colors flex items-center justify-center hover:scale-105"
            style={{
              padding: '0.45rem',
              background: 'rgba(0,0,0,0.6)',
              backdropFilter: 'blur(8px)',
              border: 'none',
              cursor: 'pointer',
              color: isOnShelf ? 'var(--accent-light)' : 'rgba(255,255,255,0.7)',
              transition: 'all 0.2s',
            }}
          >
            {isOnShelf ? (
              <Bookmark style={{ width: '18px', height: '18px' }} fill="var(--accent-light)" />
            ) : (
              <BookmarkPlus style={{ width: '18px', height: '18px' }} />
            )}
          </button>
        </div>
      </div>

      {/* Info */}
      <div className="flex flex-col gap-1">
        <h4
          className="font-medium line-clamp-1 transition-colors"
          style={{ color: hovered ? 'var(--accent-light)' : 'var(--text)', fontSize: '0.9rem' }}
        >
          {book.title}
        </h4>
        <p className="text-sm line-clamp-1" style={{ color: 'var(--muted)' }}>{book.author}</p>
        <div className="flex items-center gap-2 mt-1">
          <div className="flex items-center gap-1" style={{ color: 'var(--accent-light)' }}>
            <Star style={{ width: '13px', height: '13px', fill: 'var(--accent-light)' }} />
            <span style={{ fontSize: '0.75rem', fontWeight: '500' }}>{book.rating}</span>
          </div>
          <span style={{ fontSize: '0.7rem', color: 'var(--border)' }}>•</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{book.category || book.genre}</span>
        </div>
      </div>
    </div>
  );
}
