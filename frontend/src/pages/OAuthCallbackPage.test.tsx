import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { OAuthCallbackPage } from './OAuthCallbackPage';

const mockSetToken = vi.fn();
const mockNavigate = vi.fn();

vi.mock('@shared/hooks/useAuth', () => ({
  useAuth: () => ({
    setToken: mockSetToken,
  }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

function renderWithSearch(search: string) {
  return render(
    <MemoryRouter initialEntries={[`/auth/callback${search}`]}>
      <Routes>
        <Route path="/auth/callback" element={<OAuthCallbackPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('OAuthCallbackPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls setToken and navigates to / when access_token is present', async () => {
    renderWithSearch('?access_token=my-jwt-token');

    await waitFor(() => {
      expect(mockSetToken).toHaveBeenCalledWith('my-jwt-token', []);
      expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true });
    });
  });

  it('navigates to /login?error=oauth_failed when access_token is missing', async () => {
    renderWithSearch('');

    await waitFor(() => {
      expect(mockSetToken).not.toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/login?error=oauth_failed', { replace: true });
    });
  });

  it('navigates to /login?error=oauth_failed when error param is present', async () => {
    renderWithSearch('?error=access_denied');

    await waitFor(() => {
      expect(mockSetToken).not.toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/login?error=oauth_failed', { replace: true });
    });
  });

  it('renders a loading spinner while processing', () => {
    const { container } = renderWithSearch('?access_token=tok');
    // Page renders loading UI before effect runs
    expect(container.firstChild).not.toBeNull();
  });
});
