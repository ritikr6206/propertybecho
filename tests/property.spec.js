const { test, expect } = require('@playwright/test');

test.describe('Properties Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Quick login for tests
    await page.goto('/login');
    await page.fill('input[type="email"]', 'landlord@propertybecho.com'); // assume seeded
    await page.fill('input[type="password"]', 'Password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/');
  });

  test('User can view property listings', async ({ page }) => {
    await page.goto('/properties');
    await expect(page.locator('.grid')).toBeVisible();
    // Assuming at least one property exists
    await expect(page.locator('.property-card').first()).toBeVisible();
  });

  test('User can navigate to create property page', async ({ page }) => {
    await page.goto('/properties/create');
    await expect(page.locator('text=Post a Property')).toBeVisible();
    await expect(page.locator('form')).toBeVisible();
  });

  // Create, Edit, Delete would require more setup to prevent side effects
  // Mocks could be implemented here via page.route
});
