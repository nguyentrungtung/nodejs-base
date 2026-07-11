import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FileUploader } from '@features/media-library/FileUploader';

vi.mock('@shared/api/client', () => ({
  apiClient: {
    post: vi.fn(),
  },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('FileUploader', () => {
  const onComplete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders drop zone', () => {
    wrap(<FileUploader folderId={null} onComplete={onComplete} />);
    expect(screen.getByText(/kéo thả (file|tệp)/i)).toBeInTheDocument();
  });

  it('shows error toast for oversized file', async () => {
    const { toast } = await import('sonner');
    wrap(<FileUploader folderId={null} onComplete={onComplete} />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const bigFile = new File(['x'.repeat(11 * 1024 * 1024)], 'big.png', { type: 'image/png' });
    Object.defineProperty(bigFile, 'size', { value: 11 * 1024 * 1024 });
    fireEvent.change(input, { target: { files: [bigFile] } });
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/(10MB|quá lớn)/i));
    });
  });

  it('shows error toast for unsupported mime type', async () => {
    const { toast } = await import('sonner');
    wrap(<FileUploader folderId={null} onComplete={onComplete} />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const badFile = new File(['abc'], 'script.exe', { type: 'application/x-executable' });
    fireEvent.change(input, { target: { files: [badFile] } });
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('không được hỗ trợ'));
    });
  });

  it('renders cancel/close button when onClose provided', () => {
    const onClose = vi.fn();
    wrap(<FileUploader folderId={null} onComplete={onComplete} onClose={onClose} />);
    const btn = screen.getByRole('button', { name: /hủy/i });
    fireEvent.click(btn);
    expect(onClose).toHaveBeenCalled();
  });
});
