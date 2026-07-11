import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PermissionMatrix } from '../../src/features/role-management/PermissionMatrix';

const mockPermissions = [
  { id: 'p1', code: 'user.create', module: 'user', action: 'create', description: 'Tạo người dùng' },
  { id: 'p2', code: 'user.update', module: 'user', action: 'update', description: 'Cập nhật người dùng' },
  { id: 'p3', code: 'user.delete', module: 'user', action: 'delete', description: 'Xóa người dùng' },
  { id: 'p4', code: 'role.view', module: 'role', action: 'view', description: 'Xem vai trò' },
  { id: 'p5', code: 'role.create', module: 'role', action: 'create', description: 'Tạo vai trò' },
];

vi.mock('../../src/entities/role/role.api', () => ({
  usePermissions: () => ({ data: mockPermissions, isLoading: false }),
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe('PermissionMatrix', () => {
  it('renders permissions grouped by module', () => {
    render(<PermissionMatrix selectedIds={[]} onChange={vi.fn()} />, { wrapper });

    // Module headers (capitalize)
    expect(screen.getByText('user')).toBeInTheDocument();
    expect(screen.getByText('role')).toBeInTheDocument();

    // Permission actions (use getAllByText since 'create' exists in both modules)
    expect(screen.getAllByText(/create/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/update/i)).toBeInTheDocument();
    expect(screen.getByText(/delete/i)).toBeInTheDocument();
    expect(screen.getByText(/view/i)).toBeInTheDocument();
  });

  it('shows correct permission count per module', () => {
    render(<PermissionMatrix selectedIds={[]} onChange={vi.fn()} />, { wrapper });

    expect(screen.getByText('0/3')).toBeInTheDocument();
    expect(screen.getByText('0/2')).toBeInTheDocument();
  });

  it('shows selected count when some permissions are checked', () => {
    render(<PermissionMatrix selectedIds={['p1', 'p2']} onChange={vi.fn()} />, { wrapper });

    expect(screen.getByText('2/3')).toBeInTheDocument();
  });

  it('calls onChange when a permission checkbox is toggled on', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<PermissionMatrix selectedIds={[]} onChange={onChange} />, { wrapper });

    // Find the description text and go up to find the checkbox
    const descriptionEl = screen.getByText('Tạo người dùng');
    const label = descriptionEl.closest('label')!;
    const checkbox = label.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await user.click(checkbox);

    expect(onChange).toHaveBeenCalledWith(['p1']);
  });

  it('calls onChange removing permission when unchecked', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<PermissionMatrix selectedIds={['p1']} onChange={onChange} />, { wrapper });

    const descriptionEl = screen.getByText('Tạo người dùng');
    const label = descriptionEl.closest('label')!;
    const checkbox = label.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await user.click(checkbox);

    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('module checkbox selects all permissions in that module', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<PermissionMatrix selectedIds={[]} onChange={onChange} />, { wrapper });

    // The first module checkbox (for 'user') is the first checkbox in the DOM
    const allCheckboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    await user.click(allCheckboxes[0]);

    const result: string[] = onChange.mock.calls[0][0];
    expect(result).toContain('p1');
    expect(result).toContain('p2');
    expect(result).toContain('p3');
  });

  it('module checkbox deselects all when all are selected', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<PermissionMatrix selectedIds={['p1', 'p2', 'p3']} onChange={onChange} />, { wrapper });

    const allCheckboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    await user.click(allCheckboxes[0]);

    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('disables all checkboxes when disabled=true', () => {
    render(<PermissionMatrix selectedIds={[]} onChange={vi.fn()} disabled />, { wrapper });

    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    checkboxes.forEach((cb) => {
      expect(cb).toBeDisabled();
    });
  });

  it('shows permission descriptions in the matrix', () => {
    render(<PermissionMatrix selectedIds={[]} onChange={vi.fn()} />, { wrapper });

    expect(screen.getByText('Tạo người dùng')).toBeInTheDocument();
    expect(screen.getByText('Xóa người dùng')).toBeInTheDocument();
    expect(screen.getByText('Xem vai trò')).toBeInTheDocument();
    expect(screen.getByText('Tạo vai trò')).toBeInTheDocument();
  });
});
