import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@shared/hooks/useAuth';
import { LoadingSpinner } from '@shared/ui/loading-spinner';

export function OAuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const { setToken } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const accessToken = searchParams.get('access_token');
    const error = searchParams.get('error');

    if (error || !accessToken) {
      navigate('/login?error=oauth_failed', { replace: true });
      return;
    }

    setToken(accessToken, []);
    navigate('/', { replace: true });
  }, [searchParams, setToken, navigate]);

  return <LoadingSpinner className="min-h-screen" />;
}
