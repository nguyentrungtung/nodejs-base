import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { CreateUserForm } from '../../src/features/user-management/CreateUserForm';

const mockMutateAsync = vi.fn();
const mockCreateUser = {
  mutateAsync: mockMutateAsync,
  isPending: false,
  isError: false,
  error: null,
};

const mockRoles = [
  { id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', code: 'USER', name: 'User', isSystem: false },
  { id: 'b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22', code: 'ADMIN', name: 'Admin', isSystem: true },
];

vi.mock('../../src/entities/user/user.api', () => ({
  useCreateUser: () => mockCreateUser,
}));

vi.mock('../../src/entities/role/role.api', () => ({
  useRoles: () => ({ data: mockRoles }),
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByPlaceholderText('Nguyễn'), 'Nguyen');
  await user.type(screen.getByPlaceholderText('Văn A'), 'Van A');
  // Use fireEvent for email to avoid jsdom type="email" restrictions
  fireEvent.change(screen.getByPlaceholderText('user@example.com'), {
    target: { value: 'test@example.com' },
  });
  await user.type(screen.getByPlaceholderText(/username \(tùy chọn\)/i), 'testuser');
  const form = document.querySelector('form')!;
  const pwInput = form.querySelector('input[type="password"]') as HTMLInputElement;
  await user.type(pwInput, 'SecurePass@123');
  const selects = form.querySelectorAll('select');
  fireEvent.change(selects[0], { target: { value: mockRoles[0].id } }); // roleId
}

describe('CreateUserForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMutateAsync.mockResolvedValue({});
  });

  it('renders all required field placeholders', () => {
    render(<CreateUserForm />, { wrapper });
    expect(screen.getByPlaceholderText('Nguyễn')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Văn A')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('user@example.com')).toBeInTheDocument();
    expect(screen.getByText('Tạo người dùng')).toBeInTheDocument();
  });

  it('shows required field errors on empty submit', async () => {
    const user = userEvent.setup();
    render(<CreateUserForm />, { wrapper });

    await user.click(screen.getByText('Tạo người dùng'));

    await waitFor(() => {
      const errors = screen.getAllByText('Bắt buộc');
      expect(errors.length).toBeGreaterThanOrEqual(2);
    });
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it('shows email validation error on submit without email', async () => {
    const user = userEvent.setup();
    render(<CreateUserForm />, { wrapper });

    // Fill all fields except email
    await user.type(screen.getByPlaceholderText('Nguyễn'), 'Test');
    await user.type(screen.getByPlaceholderText('Văn A'), 'User');
    // Leave email empty

    await user.click(screen.getByText('Tạo người dùng'));

    // Empty string fails z.string().email() with 'Email không hợp lệ'
    await waitFor(() => {
      expect(screen.getByText('Email không hợp lệ')).toBeInTheDocument();
    }, { timeout: 3000 });

    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it('shows password minimum length error', async () => {
    const user = userEvent.setup();
    render(<CreateUserForm />, { wrapper });

    const form = screen.getByPlaceholderText('Nguyễn').closest('form')!;
    const pwInput = form.querySelector('input[type="password"]') as HTMLInputElement;
    await user.type(pwInput, 'short');

    await user.click(screen.getByText('Tạo người dùng'));

    await waitFor(() => {
      expect(screen.getByText('Tối thiểu 8 ký tự')).toBeInTheDocument();
    });
  });

  it('submits with valid data and navigates to /users', async () => {
    const user = userEvent.setup();
    render(<CreateUserForm />, { wrapper });

    await fillValidForm(user);
    await user.click(screen.getByText('Tạo người dùng'));

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Nguyen',
          lastName: 'Van A',
          email: 'test@example.com',
          temporaryPassword: 'SecurePass@123',
          roleId: mockRoles[0].id,
          status: 'active',
        }),
      );
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/users');
    });
  });

  it('renders role options from useRoles hook', () => {
    render(<CreateUserForm />, { wrapper });
    expect(screen.getByText('User')).toBeInTheDocument();
    expect(screen.getByText('Admin')).toBeInTheDocument();
  });

  it('cancel button navigates to /users', async () => {
    const user = userEvent.setup();
    render(<CreateUserForm />, { wrapper });
    await user.click(screen.getByText('Hủy'));
    expect(mockNavigate).toHaveBeenCalledWith('/users');
  });
});
