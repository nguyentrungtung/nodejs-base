import { test, expect } from '@playwright/test';

test.describe('RBAC Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'Admin@123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/');
  });

  test('roles page accessible to admin', async ({ page }) => {
    await page.goto('/roles');
    await expect(page.locator('h1')).toContainText('Roles');
  });
});
