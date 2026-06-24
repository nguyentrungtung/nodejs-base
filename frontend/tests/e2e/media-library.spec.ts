import { test, expect, Page } from '@playwright/test';
import path from 'path';

async function login(page: Page) {
  await page.goto('/login');
  await page.fill('input[name="email"]', 'admin@example.com');
  await page.fill('input[name="password"]', 'Admin@1234');
  await page.click('button[type="submit"]');
  await page.waitForURL('/');
}

test.describe('Media Library', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto('/media');
    await page.waitForLoadState('networkidle');
  });

  test('renders page with sidebar and filters', async ({ page }) => {
    await expect(page.getByText('Thư viện phương tiện')).toBeVisible();
    await expect(page.getByText('Tất cả file')).toBeVisible();
    await expect(page.getByRole('button', { name: /tải lên/i })).toBeVisible();
  });

  test('creates a new folder', async ({ page }) => {
    await page.getByRole('button', { name: /tạo thư mục/i }).click();
    await expect(page.getByText('Tạo thư mục mới')).toBeVisible();
    await page.fill('input#folder-name', 'E2E Test Folder');
    await page.getByRole('button', { name: /tạo thư mục/i }).last().click();
    await expect(page.getByText('E2E Test Folder')).toBeVisible();
  });

  test('uploads a file via dialog', async ({ page }) => {
    await page.getByRole('button', { name: /tải lên/i }).click();
    await expect(page.getByText(/kéo thả file/i)).toBeVisible();

    const filePath = path.join(__dirname, '../fixtures/test-image.png');
    const input = page.locator('input[type="file"]');
    await input.setInputFiles(filePath);

    await expect(page.locator('.text-green-500').first()).toBeVisible({ timeout: 10000 });
  });

  test('switches between grid and list view', async ({ page }) => {
    await page.getByTitle('Dạng danh sách').click();
    await expect(page.getByRole('table')).toBeVisible();

    await page.getByTitle('Dạng lưới').click();
    await expect(page.locator('.grid')).toBeVisible();
  });

  test('searches for files', async ({ page }) => {
    await page.fill('input[placeholder="Tìm kiếm file..."]', 'nonexistent-xyz-abc');
    await page.waitForTimeout(600);
    await expect(page.getByText('Chưa có file nào')).toBeVisible();
  });

  test('filters by image category', async ({ page }) => {
    await page.getByRole('tab', { name: 'Ảnh' }).click();
    await page.waitForTimeout(400);
    // Only images or empty state should be visible — no document icons
    const docIcons = page.locator('[data-testid="doc-icon"]');
    await expect(docIcons).toHaveCount(0);
  });

  test('selects a folder from tree', async ({ page }) => {
    const folderItem = page.getByText('E2E Test Folder').first();
    if (await folderItem.isVisible()) {
      await folderItem.click();
      await expect(page.getByText('Chưa có file nào')).toBeVisible();
    }
  });
});
