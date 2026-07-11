import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from './LoginPage';

const mockLogin = vi.fn();
const mockNavigate = vi.fn();

vi.mock('@shared/hooks/useAuth', () => ({
  useAuth: () => ({
    login: mockLogin,
  }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('@entities/settings/settings.api', () => ({
  usePublicSettings: () => ({
    data: {
      'oauth.google.enabled': true,
      'oauth.facebook.enabled': true,
    },
    isLoading: false,
  }),
}));

// Stub shared UI components to avoid deep dependency chains
vi.mock('@shared/ui/button', () => ({
  Button: ({ children, asChild, ...props }: { children: React.ReactNode; asChild?: boolean; [k: string]: unknown }) => {
    if (asChild) return <>{children}</>;
    return <button {...props as React.ButtonHTMLAttributes<HTMLButtonElement>}>{children}</button>;
  },
}));

vi.mock('@shared/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}));

function renderLoginPage(search = '') {
  return render(
    <MemoryRouter initialEntries={[`/login${search}`]}>
      <LoginPage />
    </MemoryRouter>
  );
}

describe('LoginPage — social login buttons', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders a Google sign-in link', () => {
    renderLoginPage();
    const googleLink = screen.getByRole('link', { name: /google/i });
    expect(googleLink).toBeInTheDocument();
    expect(googleLink.getAttribute('href')).toMatch(/\/api\/v1\/auth\/google/);
  });

  it('renders a Facebook sign-in link', () => {
    renderLoginPage();
    const facebookLink = screen.getByRole('link', { name: /facebook/i });
    expect(facebookLink).toBeInTheDocument();
    expect(facebookLink.getAttribute('href')).toMatch(/\/api\/v1\/auth\/facebook/);
  });

  it('shows oauth_failed error message when error=oauth_failed query param is present', async () => {
    renderLoginPage('?error=oauth_failed');

    await waitFor(() => {
      expect(screen.getByText(/đăng nhập mạng xã hội thất bại/i)).toBeInTheDocument();
    });
  });

  it('does not show oauth error message when no error query param', () => {
    renderLoginPage();
    expect(screen.queryByText(/đăng nhập mạng xã hội thất bại/i)).not.toBeInTheDocument();
  });

  it('renders email and password fields', () => {
    renderLoginPage();
    expect(screen.getByPlaceholderText(/you@example.com/i)).toBeInTheDocument();
    expect(document.querySelector('input[type="password"]')).toBeInTheDocument();
  });
});
