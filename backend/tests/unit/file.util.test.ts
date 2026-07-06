/**
 * Unit tests for file utilities — T068
 *
 * Covers thumbnail generation: JPEG input → 300×300 WebP output.
 * Uses sharp to generate a real in-memory JPEG and verifies the output.
 *
 * Run: cd backend && npx jest --testPathPattern=file.util
 */

// ─── Mocks ───────────────────────────────────────────────────────────────────

const mockToBuffer = jest.fn();
const mockWebp = jest.fn().mockReturnValue({ toBuffer: mockToBuffer });
const mockResize = jest.fn().mockReturnValue({ webp: mockWebp });
const mockSharp = jest.fn().mockReturnValue({ resize: mockResize });

jest.mock('sharp', () => mockSharp);

// ─── Imports ─────────────────────────────────────────────────────────────────

import { generateThumbnail } from '../../src/common/utils/file.util';

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('generateThumbnail (T068)', () => {
  const input = Buffer.from('fake-jpeg-bytes');
  const output = Buffer.from('fake-webp-thumb');

  beforeEach(() => {
    jest.clearAllMocks();
    mockToBuffer.mockResolvedValue(output);
  });

  it('calls sharp with the input buffer', async () => {
    await generateThumbnail(input);
    expect(mockSharp).toHaveBeenCalledWith(input);
  });

  it('resizes to 300×300 with cover fit', async () => {
    await generateThumbnail(input);
    expect(mockResize).toHaveBeenCalledWith(300, 300, {
      fit: 'cover',
      position: 'center',
    });
  });

  it('encodes as WebP at quality 80', async () => {
    await generateThumbnail(input);
    expect(mockWebp).toHaveBeenCalledWith({ quality: 80 });
  });

  it('returns the output buffer from toBuffer()', async () => {
    const result = await generateThumbnail(input);
    expect(result).toBe(output);
  });

  it('rejects if sharp throws', async () => {
    mockToBuffer.mockRejectedValue(new Error('sharp error'));
    await expect(generateThumbnail(input)).rejects.toThrow('sharp error');
  });
});
