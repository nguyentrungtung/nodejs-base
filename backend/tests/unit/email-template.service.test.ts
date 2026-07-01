// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockFindAll = jest.fn();
const mockFindById = jest.fn();
const mockFindByName = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockSoftDelete = jest.fn();
const mockToggleActive = jest.fn();
const mockSyncParams = jest.fn();
const mockFindCategoryById = jest.fn();
const mockEmit = jest.fn();

jest.mock('../../src/modules/email-template/email-template.repository', () => ({
  findAll: (...a: unknown[]) => mockFindAll(...a),
  findById: (...a: unknown[]) => mockFindById(...a),
  findByName: (...a: unknown[]) => mockFindByName(...a),
  create: (...a: unknown[]) => mockCreate(...a),
  update: (...a: unknown[]) => mockUpdate(...a),
  softDelete: (...a: unknown[]) => mockSoftDelete(...a),
  toggleActive: (...a: unknown[]) => mockToggleActive(...a),
  syncParams: (...a: unknown[]) => mockSyncParams(...a),
}));

jest.mock('../../src/modules/email-template-category/email-template-category.service', () => ({
  findCategoryById: (...a: unknown[]) => mockFindCategoryById(...a),
}));

jest.mock('../../src/common/events/mitt-event-bus', () => ({
  eventBus: { emit: (...a: unknown[]) => mockEmit(...a) },
}));

// ─── Imports ──────────────────────────────────────────────────────────────────

import {
  detectParams,
  renderPreview,
  createEmailTemplate,
  deleteEmailTemplate,
  toggleEmailTemplateActive,
} from '../../src/modules/email-template/email-template.service';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const CATEGORY = { id: 'cat-1', name: 'System', slug: 'system', isSystem: true };

const TEMPLATE = {
  id: 'tpl-1',
  name: 'Welcome',
  slug: 'welcome',
  categoryId: 'cat-1',
  category: CATEGORY,
  subject: 'Welcome {{full_name}}',
  bodyHtml: '<p>Hello {{full_name}}, your code is {{code}}</p>',
  layoutType: 'container',
  isActive: true,
  params: [],
  paramCount: 2,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
  createdBy: null,
  updatedBy: null,
};

beforeEach(() => jest.clearAllMocks());

// ─── detectParams ──────────────────────────────────────────────────────────────

describe('detectParams', () => {
  it('extracts a single param from subject', () => {
    expect(detectParams('Hello {{name}}', '')).toEqual(['name']);
  });

  it('extracts multiple params from body', () => {
    const keys = detectParams('', '<p>{{salary}} for {{month}}</p>');
    expect(keys).toEqual(expect.arrayContaining(['salary', 'month']));
    expect(keys).toHaveLength(2);
  });

  it('deduplicates repeated params across subject and body', () => {
    const keys = detectParams('Hi {{name}}', 'Dear {{name}}, your {{role}} awaits');
    expect(keys).toEqual(expect.arrayContaining(['name', 'role']));
    expect(keys).toHaveLength(2);
  });

  it('returns empty array when no params present', () => {
    expect(detectParams('No params here', '<p>Plain content</p>')).toEqual([]);
  });

  it('ignores invalid param names (starting with number or uppercase)', () => {
    expect(detectParams('{{1invalid}}', '{{UPPER}}')).toEqual([]);
  });
});

// ─── renderPreview ─────────────────────────────────────────────────────────────

describe('renderPreview', () => {
  it('substitutes all provided params', () => {
    const result = renderPreview(TEMPLATE, { full_name: 'Alice', code: '123' });
    expect(result.renderedSubject).toBe('Welcome Alice');
    expect(result.renderedHtml).toContain('Hello Alice');
    expect(result.renderedHtml).toContain('123');
    expect(result.warnings).toHaveLength(0);
  });

  it('warns when a param value is missing and renders empty string', () => {
    const result = renderPreview(TEMPLATE, { full_name: 'Bob' });
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.warnings.some((w) => w.includes('code'))).toBe(true);
    expect(result.renderedHtml).toContain('Hello Bob');
  });

  it('wraps content in container div for container layout', () => {
    const result = renderPreview(TEMPLATE, { full_name: 'A', code: 'B' });
    expect(result.renderedHtml).toContain('max-width:600px');
    expect(result.layoutType).toBe('container');
  });

  it('does NOT wrap content for full layout', () => {
    const result = renderPreview(
      { ...TEMPLATE, layoutType: 'full' },
      { full_name: 'A', code: 'B' },
    );
    expect(result.renderedHtml).not.toContain('max-width:600px');
    expect(result.layoutType).toBe('full');
  });

  it('strips <script> tags (XSS attempt)', () => {
    const evil = { subject: 'Test', bodyHtml: '<script>alert(1)</script><p>Safe</p>', layoutType: 'full' };
    const result = renderPreview(evil, {});
    expect(result.renderedHtml).not.toContain('<script>');
    expect(result.renderedHtml).toContain('Safe');
  });

  it('removes on* event handlers from HTML', () => {
    const evil = { subject: '', bodyHtml: '<img src="x" onerror="alert(1)" />', layoutType: 'full' };
    const result = renderPreview(evil, {});
    expect(result.renderedHtml).not.toMatch(/onerror/i);
  });
});

// ─── createEmailTemplate ───────────────────────────────────────────────────────

describe('createEmailTemplate', () => {
  it('creates successfully and emits domain event', async () => {
    mockFindCategoryById.mockResolvedValue(CATEGORY);
    mockFindByName.mockResolvedValue(null);
    mockCreate.mockResolvedValue(TEMPLATE);
    mockSyncParams.mockResolvedValue(undefined);
    mockFindById.mockResolvedValue(TEMPLATE);

    const result = await createEmailTemplate(
      { name: 'Welcome', categoryId: 'cat-1', subject: 'Hi {{name}}', bodyHtml: '<p>Hi</p>', layoutType: 'container' },
      'user-1',
    );

    expect(result).toEqual(TEMPLATE);
    expect(mockEmit).toHaveBeenCalledWith('email-template.created', expect.objectContaining({ slug: TEMPLATE.slug }));
  });

  it('throws 409 when name already exists', async () => {
    mockFindCategoryById.mockResolvedValue(CATEGORY);
    mockFindByName.mockResolvedValue(TEMPLATE);

    await expect(
      createEmailTemplate(
        { name: 'Welcome', categoryId: 'cat-1', subject: 'S', bodyHtml: 'B', layoutType: 'container' },
        'user-1',
      ),
    ).rejects.toMatchObject({ statusCode: 409 });
  });
});

// ─── deleteEmailTemplate ──────────────────────────────────────────────────────

describe('deleteEmailTemplate', () => {
  it('soft-deletes and emits domain event', async () => {
    mockFindById.mockResolvedValue(TEMPLATE);
    mockSoftDelete.mockResolvedValue(undefined);

    await deleteEmailTemplate('tpl-1');

    expect(mockSoftDelete).toHaveBeenCalledWith('tpl-1');
    expect(mockEmit).toHaveBeenCalledWith('email-template.deleted', expect.objectContaining({ templateId: 'tpl-1' }));
  });

  it('throws 404 when template not found', async () => {
    mockFindById.mockResolvedValue(null);
    await expect(deleteEmailTemplate('missing')).rejects.toMatchObject({ statusCode: 404 });
  });
});

// ─── toggleEmailTemplateActive ────────────────────────────────────────────────

describe('toggleEmailTemplateActive', () => {
  it('calls toggleActive repository with correct args', async () => {
    mockFindById.mockResolvedValue(TEMPLATE);
    const updated = { ...TEMPLATE, isActive: false };
    mockToggleActive.mockResolvedValue(updated);

    const result = await toggleEmailTemplateActive('tpl-1', false);

    expect(result.isActive).toBe(false);
    expect(mockToggleActive).toHaveBeenCalledWith('tpl-1', false);
  });
});
