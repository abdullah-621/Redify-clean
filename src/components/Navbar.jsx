import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Search, BookOpen, Menu, X, User, LogOut, 
  ChevronDown, Sun, Moon, Bell, LayoutDashboard, Library 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Navbar({ isFixed = true, forceDark = false }) {
  const { theme, toggleTheme } = useTheme();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuRef = useRef(null);
  
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (forceDark) {
      setIsScrolled(true);
      return;
    }
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [forceDark]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
    };
    if (showUserMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [showUserMenu]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/?search=${encodeURIComponent(searchQuery.trim())}`);
      setMobileMenuOpen(false);
    }
  };

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Dashboard', path: '/dashboard' },
  ];

  const isActive = (path) => location.pathname === path;

  return (
    <nav
      className={`${isFixed ? 'fixed top-0 left-0' : 'relative'} w-full z-50 transition-all duration-300`}
      style={{
        padding: isScrolled ? '0.75rem 0' : '1.25rem 0',
        background: isScrolled ? 'var(--surface)' : 'transparent',
        backdropFilter: isScrolled ? 'blur(16px)' : 'none',
        borderBottom: isScrolled ? '1px solid var(--border)' : 'none',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center">
          
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 cursor-pointer group no-underline">
            <div style={{ padding: '0.5rem', background: 'var(--accent-bg)', borderRadius: '0.75rem' }}>
              <BookOpen className="w-6 h-6" style={{ color: 'var(--accent)' }} />
            </div>
            <span className="text-xl font-bold tracking-tight transition-colors" style={{ color: 'var(--text)' }}>
              Redify
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <Link
                key={link.name}
                to={link.path}
                className="text-sm font-medium transition-colors no-underline"
                style={{ 
                  color: isActive(link.path) ? 'var(--accent)' : 'var(--muted)',
                  fontWeight: isActive(link.path) ? '700' : '500'
                }}
                onMouseEnter={e => {
                  if (!isActive(link.path)) e.currentTarget.style.color = 'var(--text)';
                }}
                onMouseLeave={e => {
                  if (!isActive(link.path)) e.currentTarget.style.color = 'var(--muted)';
                }}
              >
                {link.name}
              </Link>
            ))}
            
            <form onSubmit={handleSearch} className="relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4" style={{ color: 'var(--muted)' }} />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search books..."
                className="pl-10 pr-4 py-2 rounded-full text-sm focus:outline-none transition-all w-48 focus:w-64"
                style={{
                  background: 'var(--surface-hover)',
                  border: '1px solid var(--border)',
                  color: 'var(--text)',
                  outline: 'none',
                }}
              />
            </form>
          </div>

          <div className="hidden md:flex items-center gap-4">
            
            {/* Theme Toggle Button */}
            <button 
              onClick={toggleTheme}
              className="p-2 rounded-full transition-colors cursor-pointer"
              style={{ color: 'var(--muted)', background: 'transparent' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--accent-bg)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" style={{ color: '#fbbf24' }} /> : <Moon className="w-5 h-5" style={{ color: '#6366f1' }} />}
            </button>

            {/* Notification Bell */}
            <button 
              className="p-2 rounded-full transition-colors relative"
              style={{ color: 'var(--muted)', background: 'transparent' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--accent-bg)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              <div style={{ position: 'absolute', top: '8px', right: '8px', width: '8px', height: '8px', background: 'var(--accent)', borderRadius: '50%', border: '2px solid var(--bg)' }} />
              <Bell className="w-5 h-5" />
            </button>
            
            {user ? (
              <div className="relative" ref={userMenuRef}>
                <button 
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2 p-1 pl-3 pr-2 rounded-full transition-colors border cursor-pointer"
                  style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>{user.name.split(' ')[0]}</span>
                  <div 
                    className="w-8 h-8 rounded-full flex items-center justify-center text-green-400 font-bold border border-green-500/30 overflow-hidden"
                    style={{ 
                      background: user.avatar && user.avatar.length > 5 ? `url(${user.avatar}) center/cover` : 'var(--accent-bg)' 
                    }}
                  >
                    {(!user.avatar || user.avatar.length <= 5) && (user.name.charAt(0).toUpperCase())}
                  </div>
                  <ChevronDown className={`w-4 h-4 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} style={{ color: 'var(--muted)' }} />
                </button>

                {showUserMenu && (
                  <div className="absolute right-0 mt-2 w-48 rounded-2xl shadow-xl border overflow-hidden" style={{ background: 'var(--surface)', borderColor: 'var(--border)', backdropFilter: 'blur(20px)' }}>
                    <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--text)', margin: 0 }}>{user.name}</p>
                      <p className="text-xs truncate text-neutral-500" style={{ margin: 0 }}>{user.email}</p>
                    </div>
                    <div className="py-2">
                      {user.role === 'Admin' && (
                        <Link to="/admin" className="flex items-center gap-2 px-4 py-2 text-sm transition-colors no-underline" style={{ color: 'var(--accent-light)' }} onClick={() => setShowUserMenu(false)}>
                          <LayoutDashboard className="w-4 h-4" /> Admin Panel
                        </Link>
                      )}
                      <Link to="/dashboard" className="flex items-center gap-2 px-4 py-2 text-sm transition-colors no-underline" style={{ color: 'var(--muted)' }} onMouseEnter={e => e.currentTarget.style.color = 'var(--text)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--muted)'} onClick={() => setShowUserMenu(false)}>
                        <Library className="w-4 h-4" /> My Dashboard
                      </Link>
                      <Link to="/profile" className="flex items-center gap-2 px-4 py-2 text-sm transition-colors no-underline" style={{ color: 'var(--muted)' }} onMouseEnter={e => e.currentTarget.style.color = 'var(--text)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--muted)'} onClick={() => setShowUserMenu(false)}>
                        <User className="w-4 h-4" /> Account Settings
                      </Link>
                      <button 
                        onClick={() => { logout(); setShowUserMenu(false); }}
                        className="flex items-center gap-2 px-4 py-2 text-sm text-red-500 hover:bg-red-500/10 w-full text-left transition-colors border-none bg-transparent cursor-pointer font-semibold"
                      >
                        <LogOut className="w-4 h-4" /> Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="primary-button no-underline">
                <User className="w-4 h-4" />
                <span>Sign In</span>
              </Link>
            )}
          </div>

          {/* Mobile Menu Toggle Button */}
          <div className="md:hidden flex items-center gap-2">
            <button 
              onClick={toggleTheme}
              className="p-2 rounded-full transition-colors cursor-pointer"
              style={{ color: 'var(--muted)', background: 'transparent' }}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" style={{ color: '#fbbf24' }} /> : <Moon className="w-5 h-5" style={{ color: '#6366f1' }} />}
            </button>
            <button 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)} 
              className="p-2 focus:outline-none"
              style={{ color: 'var(--muted)' }}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Collapse Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden mx-4 mt-2 p-4 rounded-2xl flex flex-col gap-4 border" style={{ background: 'var(--surface)', borderColor: 'var(--border)', backdropFilter: 'blur(16px)' }}>
          {/* Mobile Search Bar */}
          <form onSubmit={handleSearch} className="relative group w-full">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4" style={{ color: 'var(--muted)' }} />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search books..."
              className="pl-10 pr-4 py-2.5 rounded-full text-sm focus:outline-none transition-all w-full"
              style={{
                background: 'var(--surface-hover)',
                border: '1px solid var(--border)',
                color: 'var(--text)',
                outline: 'none',
              }}
            />
          </form>

          {navLinks.map((link) => (
            <Link
              key={link.name}
              to={link.path}
              className="text-sm font-semibold p-2 rounded-lg no-underline transition-colors"
              style={{ 
                color: isActive(link.path) ? 'var(--accent)' : 'var(--muted)',
                background: isActive(link.path) ? 'var(--accent-bg)' : 'transparent'
              }}
              onClick={() => setMobileMenuOpen(false)}
            >
              {link.name}
            </Link>
          ))}
          {user ? (
             <button 
                onClick={() => { logout(); setMobileMenuOpen(false); }}
                className="w-full mt-2 py-2 rounded-xl text-red-500 font-semibold cursor-pointer border"
                style={{ background: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.15)' }}
             >
               Sign Out
             </button>
          ) : (
            <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="primary-button w-full mt-2 no-underline text-center">
              Sign In
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}
