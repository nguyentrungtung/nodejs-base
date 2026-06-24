import { useEffect } from 'react';
import { useTheme } from '@shared/hooks/useTheme';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Apply theme on mount without re-triggering hydration
  useEffect(() => {
    const stored = localStorage.getItem('app-theme');
    if (!stored) {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (prefersDark) document.documentElement.classList.add('dark');
    } else if (stored === 'dark') {
      document.documentElement.classList.add('dark');
    }
  }, []);

  return <>{children}</>;
}
