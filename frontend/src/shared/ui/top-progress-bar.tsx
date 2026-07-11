import { useEffect, useState } from 'react';
import { useIsFetching, useIsMutating } from '@tanstack/react-query';
import { useNavigation } from 'react-router-dom';
import { useProgressStore } from '@shared/hooks/useProgressStore';

export function TopProgressBar() {
  const isFetching = useIsFetching();
  const isMutating = useIsMutating();
  const navigation = useNavigation();
  const isLazyLoading = useProgressStore((state) => state.isLazyLoading);

  const isNavigating = navigation.state === 'loading';
  const isGlobalLoading = isFetching > 0 || isMutating > 0 || isNavigating || isLazyLoading;

  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (isGlobalLoading) {
      setVisible(true);
      setProgress(10); // Start at 10%
      interval = setInterval(() => {
        setProgress((prev) => {
          // Increment progress slowly up to 90%
          if (prev >= 90) return prev;
          return prev + Math.random() * 10;
        });
      }, 300);
    } else {
      // Complete the progress bar when loading stops
      setProgress(100);
      const timeout = setTimeout(() => {
        setVisible(false);
        setProgress(0); // Reset after it hides
      }, 300);
      return () => clearTimeout(timeout);
    }

    return () => clearInterval(interval);
  }, [isGlobalLoading]);

  if (!visible) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] pointer-events-none">
      <div 
        className="h-1 bg-primary transition-all duration-300 ease-out shadow-[0_0_10px_theme('colors.primary.DEFAULT')]"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
