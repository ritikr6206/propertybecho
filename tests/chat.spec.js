const { test, expect } = require('@playwright/test');

test.describe('Chat & Messaging Flow', () => {
  test('User can navigate to messages hub', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'tenant@propertybecho.com'); 
    await page.fill('input[type="password"]', 'Password123');
    await page.click('button[type="submit"]');
    
    await page.goto('/messages');
    await expect(page.locator('h1', { hasText: 'Messages' })).toBeVisible();
  });
});
