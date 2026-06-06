import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, Globe, BookOpen, CheckCircle2, Loader2, Eye, EyeOff, User } from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { config } from '../config';

const C = {
  bg: 'var(--bg)',
  surface: 'var(--surface)',
  surfaceLight: 'var(--surface-hover)',
  border: 'var(--border)',
  text: 'var(--text)',
  muted: 'var(--muted)',
  accent: 'var(--accent)',
  accentLight: 'var(--accent-light)',
  accentDark: 'var(--accent-dark)',
  accentBg: 'var(--accent-bg)',
};

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [otp, setOtp] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  const handleEmailPasswordLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all required fields.');
      return;
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) {
      setError('Please provide a valid email address.');
      return;
    }

    setLoginLoading(true);
    setError('');

    try {
      const response = await fetch(`${config.apiUrl}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        login(data.user);
        navigate('/');
      } else {
        setError(data.message || 'Invalid email or password.');
      }
    } catch (err) {
      setError('Could not connect to the authentication service.');
      console.error(err);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e) => {
    if (e) e.preventDefault();
    if (!name || !email || !password || !confirmPassword) {
      setError('Please fill in all required fields.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) {
      setError('Please provide a valid email address.');
      return;
    }

    setLoginLoading(true);
    setError('');

    try {
      const response = await fetch(`${config.apiUrl}/register/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setIsVerifying(true);
        setOtp('');
        setCooldown(60);
      } else {
        setError(data.message || 'Failed to request verification code. Please try again.');
      }
    } catch (err) {
      setError('Could not connect to the registration service.');
      console.error(err);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otp) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoginLoading(true);
    setError('');

    try {
      const response = await fetch(`${config.apiUrl}/register/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, otp }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        login(data.user);
        navigate('/');
      } else {
        setError(data.message || 'Verification failed. Please check the code and try again.');
      }
    } catch (err) {
      setError('Could not connect to the verification service.');
      console.error(err);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleGoogleLogin = async (token) => {
    setLoading(true);
    setError('');
    
    try {
      const response = await fetch(`${config.apiUrl}/google-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });

      const data = await response.json();
      if (response.ok) {
        login(data.user);
        navigate('/');
      } else {
        setError(data.message || 'Google Authentication failed. Please try again.');
      }
    } catch (err) {
      setError('Could not connect to Google authentication service.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initGsi = () => {
      const cid = config.googleClientId || '';
      
      // Mask the Client ID for safe console debugging
      const masked = cid.length > 15 
        ? cid.substring(0, 8) + '...' + cid.substring(cid.length - 15) 
        : cid || '(empty)';
      console.log('[Google OAuth Debug] Loaded VITE_GOOGLE_CLIENT_ID:', masked);

      // Cryptographic client ID validation check
      const isPlaceholder = !cid || 
                            cid.startsWith('your-') || 
                            cid.startsWith('placeholder') || 
                            !cid.endsWith('.apps.googleusercontent.com') ||
                            !/^\d+/.test(cid);

      if (isPlaceholder) {
        setError(
          `⚠️ Invalid Google OAuth Client ID loaded: "${masked}". ` +
          `A valid Client ID must be obtained from Google Cloud Console, start with numbers, and end with ".apps.googleusercontent.com". ` +
          `Please configure VITE_GOOGLE_CLIENT_ID in your root .env file and restart your Vite server.`
        );
        return;
      }

      if (window.google) {
        try {
          window.google.accounts.id.initialize({
            client_id: cid,
            callback: (response) => {
              if (response.credential) {
                handleGoogleLogin(response.credential);
              } else {
                setError('Failed to retrieve credential from Google.');
              }
            }
          });

          window.google.accounts.id.renderButton(
            document.getElementById('googleSignInButton'),
            { 
              theme: 'filled_black', 
              size: 'large', 
              width: 320, 
              text: 'continue_with', 
              shape: 'pill' 
            }
          );
        } catch (err) {
          console.error('Google Sign-In initialization failed:', err);
        }
      }
    };

    initGsi();

    // Check script load delay fallback
    const timer = setTimeout(() => {
      if (!window.google) {
        setError('Google Accounts service is taking a moment to load. Please make sure no ad-blocker is blocking Google services.');
      } else {
        initGsi();
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: C.bg, color: C.text, fontFamily: "'Inter', sans-serif" }}>
      <Navbar isFixed={true} forceDark={true} />
      
      <div style={{ flex: 1, display: 'flex', paddingTop: '64px' }}>
        
        {/* LEFT SIDE — Quote & Features */}
        <div className="hidden lg:flex" style={{ 
          flex: 1, 
          background: 'linear-gradient(135deg, #0a0a0a 0%, #111111 100%)', 
          padding: '4rem', 
          flexDirection: 'column', 
          justifyContent: 'center',
          borderRight: `1px solid ${C.border}`,
          position: 'relative',
          overflow: 'hidden'
        }}>
          {/* Background Decorative element */}
          <div style={{ 
            position: 'absolute', 
            top: '-10%', 
            left: '-10%', 
            width: '400px', 
            height: '400px', 
            background: 'radial-gradient(circle, rgba(34,197,94,0.05) 0%, transparent 70%)',
            zIndex: 0
          }} />

          <div style={{ position: 'relative', zIndex: 1, maxWidth: '500px' }}>
            <h2 style={{ 
              fontSize: '2.5rem', 
              fontWeight: '700', 
              lineHeight: '1.2', 
              marginBottom: '1.5rem',
              fontFamily: 'Georgia, serif'
            }}>
              "A reader lives a thousand lives before he dies. <span style={{ color: C.accentLight }}>The man who never reads lives only one."</span>
            </h2>
            <p style={{ color: C.muted, fontSize: '1rem', marginBottom: '3rem' }}>— George R.R. Martin</p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <FeatureItem text="Access thousands of books instantly" />
              <FeatureItem text="Smart notes and highlights" />
              <FeatureItem text="Track your reading progress" />
              <FeatureItem text="Beautiful night reading mode" />
              <FeatureItem text="Never lose your place" />
            </div>
          </div>

          <div style={{ marginTop: 'auto', color: C.muted, fontSize: '0.8rem', opacity: 0.5 }}>
            © 2026 Redify · Privacy Policy · Terms of Service
          </div>
        </div>

        {/* RIGHT SIDE — Single Sign-In Option */}
        <div style={{ 
          flex: 1, 
          background: '#0a0a0a', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center', 
          padding: '2rem' 
        }}>
          <div style={{ width: '100%', maxWidth: '400px', textAlign: 'center' }}>
            
            <div style={{ 
              width: '56px', height: '56px', borderRadius: '16px', background: C.accentBg,
              display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem',
              border: '1px solid rgba(34,197,94,0.15)'
            }}>
              <BookOpen size={28} color={C.accentLight} />
            </div>

            <h1 style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '0.75rem', letterSpacing: '-0.02em' }}>
              Welcome to Redify
            </h1>
            <p style={{ color: C.muted, fontSize: '0.95rem', marginBottom: '2rem', lineHeight: '1.5' }}>
              Access your digital library or create a fresh reading account today.
            </p>

            {error && (
              <div style={{ 
                padding: '0.85rem 1rem', 
                background: 'rgba(239, 68, 68, 0.08)', 
                border: '1px solid rgba(239, 68, 68, 0.15)', 
                borderRadius: '12px', 
                color: '#ef4444', 
                fontSize: '0.95rem',
                marginBottom: '1.5rem',
                textAlign: 'left',
                lineHeight: '1.4'
              }}>
                {error}
              </div>
            )}

            {/* TABS */}
            <div style={{ 
              display: 'flex', 
              background: C.surfaceLight, 
              borderRadius: '12px', 
              padding: '4px', 
              marginBottom: '2rem',
              border: `1px solid ${C.border}`
            }}>
              <button 
                type="button"
                onClick={() => { setActiveTab('signin'); setError(''); setIsVerifying(false); setOtp(''); }}
                style={{ 
                  flex: 1, 
                  padding: '0.65rem', 
                  borderRadius: '8px', 
                  background: activeTab === 'signin' ? C.accent : 'transparent', 
                  color: activeTab === 'signin' ? '#000' : C.muted, 
                  fontWeight: '700', 
                  fontSize: '0.9rem',
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                Sign In
              </button>
              <button 
                type="button"
                onClick={() => { setActiveTab('signup'); setError(''); setIsVerifying(false); setOtp(''); }}
                style={{ 
                  flex: 1, 
                  padding: '0.65rem', 
                  borderRadius: '8px', 
                  background: activeTab === 'signup' ? C.accent : 'transparent', 
                  color: activeTab === 'signup' ? '#000' : C.muted, 
                  fontWeight: '700', 
                  fontSize: '0.9rem',
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                Create Account
              </button>
            </div>

            {activeTab === 'signin' ? (
              /* SIGN IN FORM */
              <form onSubmit={handleEmailPasswordLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', textAlign: 'left' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: '600', color: C.muted }}>Email Address</label>
                  <div style={{ position: 'relative' }}>
                    <Mail size={18} color={C.muted} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input 
                      type="email" 
                      placeholder="your-email@example.com" 
                      required
                      disabled={loading || loginLoading}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      style={{ 
                        width: '100%', 
                        padding: '0.8rem 1rem 0.8rem 2.5rem', 
                        background: C.surfaceLight, 
                        border: `1px solid ${C.border}`, 
                        borderRadius: '12px', 
                        color: C.text, 
                        fontSize: '0.95rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'between', alignItems: 'center' }}>
                    <label style={{ fontSize: '0.85rem', fontWeight: '600', color: C.muted }}>Password</label>
                    <a href="#" onClick={(e) => { e.preventDefault(); alert('Forgot Password support will be available soon.'); }} style={{ fontSize: '0.8rem', color: C.accentLight, textDecoration: 'none', marginLeft: 'auto' }}>Forgot?</a>
                  </div>
                  <div style={{ position: 'relative' }}>
                    <Lock size={18} color={C.muted} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input 
                      type={showPassword ? "text" : "password"} 
                      placeholder="••••••••" 
                      required
                      disabled={loading || loginLoading}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={{ 
                        width: '100%', 
                        padding: '0.8rem 2.8rem 0.8rem 2.5rem', 
                        background: C.surfaceLight, 
                        border: `1px solid ${C.border}`, 
                        borderRadius: '12px', 
                        color: C.text, 
                        fontSize: '0.95rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                    <button 
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: C.muted,
                        padding: 0
                      }}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={loginLoading || loading}
                  style={{ 
                    width: '100%', 
                    padding: '0.85rem', 
                    background: C.accent, 
                    color: '#000', 
                    fontWeight: '700', 
                    borderRadius: '12px', 
                    border: 'none',
                    cursor: (loginLoading || loading) ? 'not-allowed' : 'pointer',
                    fontSize: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    marginTop: '0.5rem',
                    opacity: (loginLoading || loading) ? 0.7 : 1
                  }}
                >
                  {loginLoading ? (
                    <>
                      <Loader2 className="animate-spin" size={18} />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In with Email</span>
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
            ) : isVerifying ? (
              /* OTP VERIFICATION FORM */
              <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', textAlign: 'left' }}>
                <div style={{ textAlign: 'center', marginBottom: '0.5rem' }}>
                  <p style={{ color: C.muted, fontSize: '0.95rem', lineHeight: '1.5', margin: 0 }}>
                    We've sent a 6-digit verification code to <strong style={{ color: C.text }}>{email}</strong>.
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: '600', color: C.muted }}>Verification Code</label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={18} color={C.muted} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input 
                      type="text" 
                      placeholder="Enter 6-digit OTP" 
                      required
                      maxLength={6}
                      disabled={loading || loginLoading}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      style={{ 
                        width: '100%', 
                        padding: '0.8rem 1rem 0.8rem 2.5rem', 
                        background: C.surfaceLight, 
                        border: `1px solid ${C.border}`, 
                        borderRadius: '12px', 
                        color: C.text, 
                        fontSize: '1.1rem',
                        fontWeight: '700',
                        letterSpacing: '0.1em',
                        textAlign: 'center',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={loginLoading || loading}
                  style={{ 
                    width: '100%', 
                    padding: '0.85rem', 
                    background: C.accent, 
                    color: '#000', 
                    fontWeight: '700', 
                    borderRadius: '12px', 
                    border: 'none',
                    cursor: (loginLoading || loading) ? 'not-allowed' : 'pointer',
                    fontSize: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    marginTop: '0.5rem',
                    opacity: (loginLoading || loading) ? 0.7 : 1
                  }}
                >
                  {loginLoading ? (
                    <>
                      <Loader2 className="animate-spin" size={18} />
                      <span>Verifying Code...</span>
                    </>
                  ) : (
                    <>
                      <span>Verify & Create Account</span>
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
                  <button 
                    type="button" 
                    disabled={cooldown > 0 || loginLoading || loading}
                    onClick={() => handleRegister(null)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: cooldown > 0 ? C.muted : C.accentLight,
                      fontWeight: '600',
                      cursor: cooldown > 0 ? 'not-allowed' : 'pointer',
                      fontSize: '0.85rem',
                      padding: 0,
                      textDecoration: cooldown > 0 ? 'none' : 'underline'
                    }}
                  >
                    {cooldown > 0 ? `Resend Code in ${cooldown}s` : 'Resend Code'}
                  </button>

                  <button 
                    type="button"
                    onClick={() => { setIsVerifying(false); setOtp(''); setError(''); }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: C.muted,
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                      padding: 0,
                      textDecoration: 'underline'
                    }}
                  >
                    Edit Email Details
                  </button>
                </div>
              </form>
            ) : (
              /* CREATE ACCOUNT FORM */
              <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', textAlign: 'left' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: '600', color: C.muted }}>Display Name</label>
                  <div style={{ position: 'relative' }}>
                    <User size={18} color={C.muted} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input 
                      type="text" 
                      placeholder="Your Name" 
                      required
                      disabled={loading || loginLoading}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      style={{ 
                        width: '100%', 
                        padding: '0.8rem 1rem 0.8rem 2.5rem', 
                        background: C.surfaceLight, 
                        border: `1px solid ${C.border}`, 
                        borderRadius: '12px', 
                        color: C.text, 
                        fontSize: '0.95rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: '600', color: C.muted }}>Email Address</label>
                  <div style={{ position: 'relative' }}>
                    <Mail size={18} color={C.muted} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input 
                      type="email" 
                      placeholder="your-email@example.com" 
                      required
                      disabled={loading || loginLoading}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      style={{ 
                        width: '100%', 
                        padding: '0.8rem 1rem 0.8rem 2.5rem', 
                        background: C.surfaceLight, 
                        border: `1px solid ${C.border}`, 
                        borderRadius: '12px', 
                        color: C.text, 
                        fontSize: '0.95rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: '600', color: C.muted }}>Password</label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={18} color={C.muted} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input 
                      type={showPassword ? "text" : "password"} 
                      placeholder="••••••••" 
                      required
                      disabled={loading || loginLoading}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={{ 
                        width: '100%', 
                        padding: '0.8rem 2.8rem 0.8rem 2.5rem', 
                        background: C.surfaceLight, 
                        border: `1px solid ${C.border}`, 
                        borderRadius: '12px', 
                        color: C.text, 
                        fontSize: '0.95rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                    <button 
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: C.muted,
                        padding: 0
                      }}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: '600', color: C.muted }}>Confirm Password</label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={18} color={C.muted} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input 
                      type={showConfirmPassword ? "text" : "password"} 
                      placeholder="••••••••" 
                      required
                      disabled={loading || loginLoading}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      style={{ 
                        width: '100%', 
                        padding: '0.8rem 2.8rem 0.8rem 2.5rem', 
                        background: C.surfaceLight, 
                        border: `1px solid ${C.border}`, 
                        borderRadius: '12px', 
                        color: C.text, 
                        fontSize: '0.95rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                    <button 
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: C.muted,
                        padding: 0
                      }}
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={loginLoading || loading}
                  style={{ 
                    width: '100%', 
                    padding: '0.85rem', 
                    background: C.accent, 
                    color: '#000', 
                    fontWeight: '700', 
                    borderRadius: '12px', 
                    border: 'none',
                    cursor: (loginLoading || loading) ? 'not-allowed' : 'pointer',
                    fontSize: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    marginTop: '0.5rem',
                    opacity: (loginLoading || loading) ? 0.7 : 1
                  }}
                >
                  {loginLoading ? (
                    <>
                      <Loader2 className="animate-spin" size={18} />
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <>
                      <span>Create Account</span>
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* DIVIDER */}
            <div style={{ display: 'flex', alignItems: 'center', margin: '1.5rem 0', gap: '1rem' }}>
              <div style={{ flex: 1, height: '1px', background: C.border }} />
              <span style={{ fontSize: '0.85rem', color: C.muted, textTransform: 'uppercase', letterSpacing: '0.05em' }}>or</span>
              <div style={{ flex: 1, height: '1px', background: C.border }} />
            </div>

            {/* REAL GOOGLE BUTTON CONTAINER */}
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
              justifyContent: 'center',
              minHeight: '50px',
              margin: '1rem 0'
            }}>
              {loading ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: C.muted }}>
                  <Loader2 className="animate-spin" size={20} color={C.accentLight} />
                  <span>Verifying account...</span>
                </div>
              ) : (
                <div id="googleSignInButton"></div>
              )}
            </div>

            <div style={{ marginTop: '2.5rem', fontSize: '0.75rem', color: C.muted, opacity: 0.6, lineHeight: '1.4' }}>
              By continuing, you agree to Redify's <a href="#" style={{ color: C.text, textDecoration: 'underline' }}>Terms of Service</a> and acknowledge our <a href="#" style={{ color: C.text, textDecoration: 'underline' }}>Privacy Policy</a>.
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}

function FeatureItem({ text }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
      <div style={{ 
        width: '24px', 
        height: '24px', 
        borderRadius: '6px', 
        background: C.accentBg, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center' 
      }}>
        <CheckCircle2 size={16} color={C.accentLight} />
      </div>
      <span style={{ fontSize: '1rem', color: C.text, opacity: 0.9 }}>{text}</span>
    </div>
  );
}
