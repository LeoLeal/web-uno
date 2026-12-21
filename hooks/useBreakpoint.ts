import { useEffect, useState } from 'react';

type Breakpoint = 'mobile' | 'desktop' | 'short-mobile' | 'short-desktop';

/**
 * Allow room for the fixed hand and desktop chat on short screens.
 */
export const useBreakpoint = (): Breakpoint => {
  const [breakpoint, setBreakpoint] = useState<Breakpoint>('mobile');

  useEffect(() => {
    // Listener for resize events
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setBreakpoint(window.innerHeight < 800 ? 'short-desktop' : 'desktop');
      } else {
        setBreakpoint(window.innerHeight < 620 ? 'short-mobile' : 'mobile');
      }
    };

    // Set initial value
    handleResize();

    // Listen for resize events
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return breakpoint;
};
