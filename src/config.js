const isLocal = typeof window !== 'undefined' && (
  window.location.hostname === 'localhost' || 
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname.startsWith('192.168.')
);

export const config = {
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID,
  apiUrl: import.meta.env.VITE_API_URL || (isLocal ? 'http://localhost:5000/api' : 'https://redify-backend-4oqe.onrender.com/api')
};
