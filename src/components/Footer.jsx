import React from 'react';
import { BookOpen } from 'lucide-react';

export default function Footer() {
  return (
    <footer 
      style={{ 
        background: 'var(--surface)', 
        borderTop: '1px solid var(--border)',
        backdropFilter: 'blur(10px)'
      }} 
      className="py-6 mt-12"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          
          {/* Compact Brand */}
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <span className="font-bold" style={{ color: 'var(--text)' }}>Redify</span>
            <span className="hidden md:block mx-2" style={{ color: 'var(--border)' }}>|</span>
            <p className="text-xs" style={{ color: 'var(--muted)', margin: 0 }}>
              © {new Date().getFullYear()} All rights reserved.
            </p>
          </div>

          {/* Minimalist Links */}
          <div className="flex items-center gap-6">
            {['Privacy', 'Terms', 'About', 'Contact'].map(link => (
              <a 
                key={link} 
                href="#" 
                className="text-xs font-medium transition-colors no-underline"
                style={{ color: 'var(--muted)' }}
                onMouseEnter={e => e.currentTarget.style.color = 'var(--text)'}
                onMouseLeave={e => e.currentTarget.style.color = 'var(--muted)'}
              >
                {link}
              </a>
            ))}
          </div>

        </div>
      </div>
    </footer>
  );
}
