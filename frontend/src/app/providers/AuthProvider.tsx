import { useEffect } from 'react';
import { useAuth } from '@shared/hooks/useAuth';
import { LoadingSpinner } from '@shared/ui/loading-spinner';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { hydrate, isLoading } = useAuth();

  useEffect(() => {
    hydrate();
  }, []);

  if (isLoading) {
    return <LoadingSpinner className="min-h-screen" />;
  }

  return <>{children}</>;
}
