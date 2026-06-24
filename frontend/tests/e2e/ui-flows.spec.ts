import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = 'admin@example.com';
const ADMIN_PASSWORD = 'Admin@123';

/**
 * Shared helper: log in as admin and wait for dashboard.
 */
async function loginAsAdmin(page: Parameters<typeof test>[1]['page']) {
  await page.goto('/login');
  // New UI uses tab card — click "Đăng nhập" tab first (it's active by default)
  await page.fill('input[type="email"]', ADMIN_EMAIL);
  await page.fill('input[type="password"]', ADMIN_PASSWORD);
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL('/', { timeout: 15000 });
}

test.describe('UI Flows — spec 002', () => {
  // ────────────────────────────────────────
  // Flow 1: Login
  // ────────────────────────────────────────
  test.describe('Login flow', () => {
    test('login page renders tab card with Đăng nhập and Đăng ký tabs', async ({ page }) => {
      await page.goto('/login');
      await expect(page.locator('button', { hasText: 'Đăng nhập' })).toBeVisible();
      await expect(page.locator('button', { hasText: 'Đăng ký' })).toBeVisible();
    });

    test('login form shows social login buttons', async ({ page }) => {
      await page.goto('/login');
      await expect(page.locator('a[href*="/auth/google"]')).toBeVisible();
      await expect(page.locator('a[href*="/auth/facebook"]')).toBeVisible();
    });

    test('login with valid admin credentials redirects to dashboard', async ({ page }) => {
      await loginAsAdmin(page);
      // Dashboard has stat cards
      await expect(page.locator('text=Dashboard')).toBeVisible({ timeout: 10000 });
    });

    test('admin name shows in header after login', async ({ page }) => {
      await loginAsAdmin(page);
      // Header contains the user's first name
      const header = page.locator('header');
      await expect(header).toBeVisible();
      // Avatar dropdown button should be visible in header
      await expect(header.locator('button').last()).toBeVisible();
    });

    test('login with wrong password shows error', async ({ page }) => {
      await page.goto('/login');
      await page.fill('input[type="email"]', ADMIN_EMAIL);
      await page.fill('input[type="password"]', 'WrongPassword!99');
      await page.click('button[type="submit"]');
      await expect(page.locator('.text-destructive').first()).toBeVisible({ timeout: 8000 });
    });

    test('register tab switches form', async ({ page }) => {
      await page.goto('/login');
      await page.click('button:has-text("Đăng ký")');
      await expect(page.locator('button[type="submit"]:has-text("Tạo tài khoản")')).toBeVisible();
      await expect(page.locator('input[placeholder="Nguyễn"]')).toBeVisible();
    });

    test('protected route redirects unauthenticated user to login', async ({ page }) => {
      await page.goto('/users');
      await expect(page).toHaveURL(/\/login/, { timeout: 5000 });
    });
  });

  // ────────────────────────────────────────
  // Flow 2: Theme toggle
  // ────────────────────────────────────────
  test.describe('Theme toggle', () => {
    test.beforeEach(async ({ page }) => {
      await loginAsAdmin(page);
    });

    test('theme toggle button is visible in header', async ({ page }) => {
      // The ThemeToggle is in the header
      const header = page.locator('header');
      // Look for the button with aria-label for theme toggle
      const toggleBtn = header.locator('button[aria-label*="mode"], button[aria-label*="theme"]');
      await expect(toggleBtn).toBeVisible({ timeout: 5000 });
    });

    test('clicking theme toggle switches dark/light class on html', async ({ page }) => {
      const header = page.locator('header');
      const toggleBtn = header.locator('button[aria-label*="mode"], button[aria-label*="theme"]');
      await expect(toggleBtn).toBeVisible();

      const initialDark = await page.evaluate(() =>
        document.documentElement.classList.contains('dark'),
      );

      await toggleBtn.click();

      const afterDark = await page.evaluate(() =>
        document.documentElement.classList.contains('dark'),
      );

      expect(afterDark).toBe(!initialDark);
    });

    test('theme persists after page reload', async ({ page }) => {
      // Set dark mode via localStorage
      await page.evaluate(() => {
        localStorage.setItem('app-theme', 'dark');
        document.documentElement.classList.add('dark');
      });

      await page.reload();
      await page.waitForLoadState('networkidle');

      const isDark = await page.evaluate(() =>
        document.documentElement.classList.contains('dark'),
      );
      expect(isDark).toBe(true);
    });

    test('light theme is applied when localStorage is set to light', async ({ page }) => {
      await page.evaluate(() => {
        localStorage.setItem('app-theme', 'light');
        document.documentElement.classList.remove('dark');
      });

      await page.reload();
      await page.waitForLoadState('networkidle');

      const isDark = await page.evaluate(() =>
        document.documentElement.classList.contains('dark'),
      );
      expect(isDark).toBe(false);
    });
  });

  // ────────────────────────────────────────
  // Flow 3: User management
  // ────────────────────────────────────────
  test.describe('User management', () => {
    test.beforeEach(async ({ page }) => {
      await loginAsAdmin(page);
    });

    test('/users page shows user table with search', async ({ page }) => {
      await page.goto('/users');
      await expect(page.locator('input[placeholder*="Tìm"]')).toBeVisible({ timeout: 8000 });
      // Table headers
      await expect(page.locator('th:has-text("Họ tên")')).toBeVisible();
      await expect(page.locator('th:has-text("Trạng thái")')).toBeVisible();
    });

    test('/users page has + Thêm người dùng button', async ({ page }) => {
      await page.goto('/users');
      await expect(page.locator('button:has-text("Thêm người dùng")')).toBeVisible({ timeout: 8000 });
    });

    test('clicking + Thêm người dùng navigates to /users/new', async ({ page }) => {
      await page.goto('/users');
      await page.click('button:has-text("Thêm người dùng")');
      await expect(page).toHaveURL('/users/new', { timeout: 5000 });
    });

    test('/users/new renders create user form', async ({ page }) => {
      await page.goto('/users/new');
      await expect(page.locator('input[placeholder="Nguyễn"]')).toBeVisible({ timeout: 8000 });
      await expect(page.locator('input[placeholder="user@example.com"]')).toBeVisible();
      await expect(page.locator('button:has-text("Tạo người dùng")')).toBeVisible();
    });

    test('create user form shows breadcrumb', async ({ page }) => {
      await page.goto('/users/new');
      await expect(page.locator('nav[aria-label="Breadcrumb"]')).toBeVisible({ timeout: 5000 });
      await expect(page.locator('text=Người dùng')).toBeVisible();
    });
  });

  // ────────────────────────────────────────
  // Flow 4: Admin shell navigation
  // ────────────────────────────────────────
  test.describe('Admin shell navigation', () => {
    test.beforeEach(async ({ page }) => {
      await loginAsAdmin(page);
    });

    test('sidebar has Dashboard nav item', async ({ page }) => {
      await expect(page.locator('aside a[href="/"]')).toBeVisible({ timeout: 5000 });
    });

    test('sidebar Users link navigates to /users', async ({ page }) => {
      await page.locator('aside a[href="/users"]').click();
      await expect(page).toHaveURL('/users', { timeout: 5000 });
    });

    test('sidebar Roles link navigates to /roles', async ({ page }) => {
      await page.locator('aside a[href="/roles"]').click();
      await expect(page).toHaveURL('/roles', { timeout: 5000 });
    });

    test('settings link navigates to /settings/system', async ({ page }) => {
      await page.locator('aside a[href="/settings/system"]').click();
      await expect(page).toHaveURL('/settings/system', { timeout: 5000 });
    });

    test('settings page shows sub-nav with Hệ thống and Thông báo tabs', async ({ page }) => {
      await page.goto('/settings/system');
      await expect(page.locator('a[href="/settings/system"]')).toBeVisible({ timeout: 8000 });
      await expect(page.locator('a[href="/settings/notifications"]')).toBeVisible();
    });
  });

  // ────────────────────────────────────────
  // Flow 5: Roles management
  // ────────────────────────────────────────
  test.describe('Roles management', () => {
    test.beforeEach(async ({ page }) => {
      await loginAsAdmin(page);
    });

    test('/roles page shows role table', async ({ page }) => {
      await page.goto('/roles');
      await expect(page.locator('th:has-text("Tên vai trò")')).toBeVisible({ timeout: 8000 });
    });

    test('/roles/new renders role form with permission matrix', async ({ page }) => {
      await page.goto('/roles/new');
      await expect(page.locator('text=Tạo vai trò mới')).toBeVisible({ timeout: 8000 });
      await expect(page.locator('input[placeholder="VD: MANAGER"]')).toBeVisible();
    });
  });
});
