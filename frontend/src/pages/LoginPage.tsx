import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@shared/hooks/useAuth';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { SocialLoginButtons } from '@features/auth/SocialLoginButtons';
import { TwoFactorChallenge } from '@features/auth/TwoFactorChallenge';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { usePublicSettings } from '@entities/settings/settings.api';

const getLoginSchema = (t: any) => z.object({
  email: z.string().email(t('ui.auth.invalidEmail')),
  password: z.string().min(1, t('ui.auth.requirePassword')),
});

const getRegisterSchema = (t: any) => z.object({
  firstName: z.string().min(1, t('ui.auth.required')).max(100),
  lastName: z.string().min(1, t('ui.auth.required')).max(100),
  email: z.string().email(t('ui.auth.invalidEmail')),
  password: z
    .string()
    .min(8, t('ui.auth.min8Chars'))
    .regex(/[A-Z]/, t('ui.auth.requireUppercase'))
    .regex(/[a-z]/, t('ui.auth.requireLowercase'))
    .regex(/[0-9]/, t('ui.auth.requireNumber'))
    .regex(/[^A-Za-z0-9]/, t('ui.auth.requireSpecial')),
});

type LoginForm = z.infer<ReturnType<typeof getLoginSchema>>;
type RegisterForm = z.infer<ReturnType<typeof getRegisterSchema>>;

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

function LoginForm({ onError, onMfaChallenge }: { onError: (msg: string | null) => void; onMfaChallenge: (token: string) => void }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const schema = getLoginSchema(t);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: LoginForm) => {
    onError(null);
    try {
      const result = await login(data.email, data.password);
      if (result.type === 'mfa') {
        onMfaChallenge(result.challengeToken);
        return;
      }
      if (result.type === 'setup_required') {
        onError('Two-factor authentication is required. Please set it up in your profile settings after logging in.');
        return;
      }
      navigate('/');
    } catch (e: any) {
      onError(e?.response?.data?.error?.message ?? e?.response?.data?.message ?? t('ui.auth.loginFailed'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1">
        <label className="text-sm font-medium">{t('ui.auth.email')}</label>
        <Input type="email" placeholder="you@example.com" {...register('email')} />
        {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium">{t('ui.auth.password')}</label>
          <Link to="/forgot-password" className="text-xs text-primary hover:underline">
            {t('ui.auth.forgotPassword')}
          </Link>
        </div>
        <Input type="password" {...register('password')} />
        {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
      </div>
      <Button type="submit" className="w-full" loading={isSubmitting}>
        {t('ui.auth.login')}
      </Button>
    </form>
  );
}

function RegisterForm({ onError }: { onError: (msg: string | null) => void }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  
  const schema = getRegisterSchema(t);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterForm>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: RegisterForm) => {
    onError(null);
    try {
      const res = await fetch(`${API_URL}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? t('ui.auth.registerFailed'));
      navigate('/login?registered=1');
    } catch (e: any) {
      onError(e?.message ?? t('ui.auth.registerFailed'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-sm font-medium">{t('ui.auth.firstName')}</label>
          <Input placeholder="Nguyễn" {...register('firstName')} />
          {errors.firstName && <p className="text-xs text-destructive">{errors.firstName.message}</p>}
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">{t('ui.auth.lastName')}</label>
          <Input placeholder="Văn A" {...register('lastName')} />
          {errors.lastName && <p className="text-xs text-destructive">{errors.lastName.message}</p>}
        </div>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">{t('ui.auth.email')}</label>
        <Input type="email" placeholder="you@example.com" {...register('email')} />
        {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">{t('ui.auth.password')}</label>
        <Input type="password" {...register('password')} />
        {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
      </div>
      <Button type="submit" className="w-full" loading={isSubmitting}>
        {t('ui.auth.createAccount')}
      </Button>
    </form>
  );
}

type Tab = 'login' | 'register';

export function LoginPage() {
  const [tab, setTab] = useState<Tab>('login');
  const [error, setError] = useState<string | null>(null);
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { data: publicSettings } = usePublicSettings();

  const isViEnabled = publicSettings?.['localization.lang_vi'] === 'true' || publicSettings?.['localization.lang_vi'] === true;
  const isFrEnabled = publicSettings?.['localization.lang_fr'] === 'true' || publicSettings?.['localization.lang_fr'] === true;

  useEffect(() => {
    if (searchParams.get('error') === 'oauth_failed') {
      setError(t('ui.auth.socialLoginFailed'));
    }
    if (searchParams.get('registered') === '1') {
      setTab('login');
    }
  }, [searchParams, t]);

  const handleTabChange = (t: Tab) => {
    setTab(t);
    setError(null);
    setMfaChallengeToken(null);
  };

  const handleMfaSuccess = () => {
    navigate('/');
  };

  if (mfaChallengeToken) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-xl border bg-card shadow-sm p-6">
          <TwoFactorChallenge
            challengeToken={mfaChallengeToken}
            onSuccess={handleMfaSuccess}
            onBack={() => setMfaChallengeToken(null)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative">
      <div className="absolute top-4 right-4 flex gap-2">
        <select
          className="text-sm bg-transparent border-none outline-none cursor-pointer p-1"
          value={i18n.language}
          onChange={(e) => i18n.changeLanguage(e.target.value)}
        >
          <option value="en">English</option>
          {isViEnabled && <option value="vi">Tiếng Việt</option>}
          {isFrEnabled && <option value="fr">Français</option>}
        </select>
      </div>

      <div className="w-full max-w-md">
        {/* Card */}
        <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
          {/* Tab header */}
          <div className="grid grid-cols-2 border-b">
            {(['login', 'register'] as Tab[]).map((tabId) => (
              <button
                key={tabId}
                onClick={() => handleTabChange(tabId)}
                className={`py-3 text-sm font-medium transition-colors ${
                  tab === tabId
                    ? 'text-foreground border-b-2 border-primary bg-card'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tabId === 'login' ? t('ui.auth.login') : t('ui.auth.register')}
              </button>
            ))}
          </div>

          <div className="p-6 space-y-5">
            {error && (
              <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                {error}
              </div>
            )}

            {tab === 'login' ? (
              <LoginForm onError={setError} onMfaChallenge={setMfaChallengeToken} />
            ) : (
              <RegisterForm onError={setError} />
            )}

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">{t('ui.auth.orContinueWith')}</span>
              </div>
            </div>

            <SocialLoginButtons />
          </div>
        </div>
      </div>
    </div>
  );
}
