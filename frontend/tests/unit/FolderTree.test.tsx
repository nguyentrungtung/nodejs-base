import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FolderTree } from '@features/media-library/FolderTree';

const mockFolders = [
  { id: 'f1', name: 'Ảnh sản phẩm', parentId: null, fileCount: 5, createdAt: '2026-01-01T00:00:00Z' },
  { id: 'f2', name: 'Tài liệu', parentId: null, fileCount: 3, createdAt: '2026-01-02T00:00:00Z' },
];

vi.mock('@entities/folder/folder.api', () => ({
  useFolders: () => ({ data: mockFolders, isLoading: false }),
  useDeleteFolder: () => ({ mutateAsync: vi.fn() }),
  useUpdateFolder: () => ({ mutateAsync: vi.fn() }),
  useCreateFolder: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('FolderTree', () => {
  const onSelectFolder = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders root item and folders', () => {
    wrap(<FolderTree selectedFolderId={null} onSelectFolder={onSelectFolder} />);
    expect(screen.getByText('Tất cả file')).toBeInTheDocument();
    expect(screen.getByText('Ảnh sản phẩm')).toBeInTheDocument();
    expect(screen.getByText('Tài liệu')).toBeInTheDocument();
  });

  it('calls onSelectFolder with null when clicking root', () => {
    wrap(<FolderTree selectedFolderId="f1" onSelectFolder={onSelectFolder} />);
    fireEvent.click(screen.getByText('Tất cả file'));
    expect(onSelectFolder).toHaveBeenCalledWith(null);
  });

  it('calls onSelectFolder with folder id when clicking folder', () => {
    wrap(<FolderTree selectedFolderId={null} onSelectFolder={onSelectFolder} />);
    fireEvent.click(screen.getByText('Ảnh sản phẩm'));
    expect(onSelectFolder).toHaveBeenCalledWith('f1');
  });

  it('shows file count badge', () => {
    wrap(<FolderTree selectedFolderId={null} onSelectFolder={onSelectFolder} />);
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('shows create folder button', () => {
    wrap(<FolderTree selectedFolderId={null} onSelectFolder={onSelectFolder} />);
    expect(screen.getByRole('button', { name: /tạo thư mục/i })).toBeInTheDocument();
  });

  it('opens FolderCreateModal on create button click', async () => {
    wrap(<FolderTree selectedFolderId={null} onSelectFolder={onSelectFolder} />);
    fireEvent.click(screen.getByRole('button', { name: /tạo thư mục/i }));
    await waitFor(() => {
      expect(screen.getByText('Tạo thư mục mới')).toBeInTheDocument();
    });
  });
});
