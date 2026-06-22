const { test, expect } = require('@playwright/test');

test.describe('Favorites Flow', () => {
  test('User can view favorites page', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'tenant@propertybecho.com'); 
    await page.fill('input[type="password"]', 'Password123');
    await page.click('button[type="submit"]');
    
    await page.goto('/favorites');
    await expect(page.locator('h1', { hasText: 'My Favorites' })).toBeVisible();
  });
});
