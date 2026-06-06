import { useEffect, useLayoutEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * ScrollRestoration component handles automatic scroll position saving and restoration.
 * 
 * - Disables native browser scroll restoration using window.history.scrollRestoration = 'manual' to prevent interference.
 * - Saves scroll coordinates mapped to path + query parameters on scroll.
 * - Uses useLayoutEffect to synchronously stretch document.body/html and scroll to the previous position BEFORE the browser paints the screen, eliminating any scroll-to-top jump/flicker.
 * - Forces a synchronous reflow to guarantee the browser respects the stretched container height before scrollTo is called.
 * - Smart height polling holds the stretched height locked until the page's actual React content is loaded and height stabilizes.
 */
export default function ScrollRestoration() {
  const location = useLocation();
  const navType = useNavigationType();

  // 1. Disable native browser scroll restoration to prevent SPA routing interference
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    return () => {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'auto';
      }
    };
  }, []);

  // 2. Synchronous pre-paint scroll tracking and restoration
  useLayoutEffect(() => {
    const cacheKey = `scroll_${location.pathname}${location.search}`;

    // Debounce scroll events to save scroll coordinates
    let scrollTimeout;
    const handleScroll = () => {
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(() => {
        // Only save scroll if we are not actively in the middle of a restoration process
        if (!document.body.dataset.restoring) {
          sessionStorage.setItem(cacheKey, window.scrollY.toString());
        }
      }, 50);
    };

    window.addEventListener('scroll', handleScroll);

    // Restore scroll position logic
    const savedScroll = sessionStorage.getItem(cacheKey);

    if (navType === 'POP' && savedScroll) {
      const targetScroll = parseInt(savedScroll, 10);
      if (targetScroll > 0) {
        // Mark that we are restoring to prevent scroll events from overwriting the value
        document.body.dataset.restoring = 'true';

        // Capture original inline styles to restore them later
        const prevBodyMinHeight = document.body.style.minHeight;
        const prevDocMinHeight = document.documentElement.style.minHeight;
        const prevBodyScrollBehavior = document.body.style.scrollBehavior;
        const prevDocScrollBehavior = document.documentElement.style.scrollBehavior;

        // Temporarily stretch container heights synchronously before paint to prevent clamping to 0
        const stretchHeight = `${targetScroll + window.innerHeight + 500}px`;
        document.body.style.minHeight = stretchHeight;
        document.documentElement.style.minHeight = stretchHeight;

        // Disable smooth scrolling during restoration to ensure it is instant
        document.body.style.scrollBehavior = 'auto';
        document.documentElement.style.scrollBehavior = 'auto';

        // Force a synchronous reflow to guarantee the browser registers the new height immediately
        // before calling scrollTo (otherwise, scrollTo will clamp to the unstretched height).
        const reflowBody = document.body.offsetHeight;
        const reflowDoc = document.documentElement.offsetHeight;

        // Instantly scroll before the browser paints
        window.scrollTo(0, targetScroll);

        // Keep polling to maintain scroll position while page content renders asynchronously
        let attempts = 0;
        const maxAttempts = 40; // up to ~1.2 seconds (40 * 30ms)
        
        const scrollInterval = setInterval(() => {
          // Keep forcing the scroll position to targetScroll to counter any async layout changes
          window.scrollTo(0, targetScroll);

          const rootElement = document.getElementById('root');
          const naturalHeight = rootElement ? rootElement.scrollHeight : 0;

          // If the page content has naturally loaded to a height that supports our target scroll,
          // or if we reached the maximum timeout, we can release the min-height locks.
          const isContentLoaded = naturalHeight >= targetScroll;
          const isTimeout = attempts >= maxAttempts;

          if (isContentLoaded || isTimeout) {
            // Restore original styles
            document.body.style.minHeight = prevBodyMinHeight;
            document.documentElement.style.minHeight = prevDocMinHeight;
            document.body.style.scrollBehavior = prevBodyScrollBehavior;
            document.documentElement.style.scrollBehavior = prevDocScrollBehavior;
            
            delete document.body.dataset.restoring;

            // Final scroll to lock in position once released
            window.scrollTo(0, targetScroll);
            clearInterval(scrollInterval);
          }
          attempts++;
        }, 30);

        return () => {
          document.body.style.minHeight = prevBodyMinHeight;
          document.documentElement.style.minHeight = prevDocMinHeight;
          document.body.style.scrollBehavior = prevBodyScrollBehavior;
          document.documentElement.style.scrollBehavior = prevDocScrollBehavior;
          delete document.body.dataset.restoring;
          clearInterval(scrollInterval);
          clearTimeout(scrollTimeout);
          window.removeEventListener('scroll', handleScroll);
        };
      }
    } else {
      // For any PUSH/REPLACE navigation, reset page view to top before paint
      window.scrollTo(0, 0);
    }

    return () => {
      clearTimeout(scrollTimeout);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [location.pathname, location.search, navType]);

  return null;
}

