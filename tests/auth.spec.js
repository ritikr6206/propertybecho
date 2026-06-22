const { test, expect } = require('@playwright/test');

test.describe('Authentication Flow', () => {
  const testEmail = `testuser_${Date.now()}@example.com`;
  const testPassword = 'Password123!';

  test('User can register successfully', async ({ page }) => {
    await page.goto('/register');
    
    await page.fill('input[name="name"]', 'Test User');
    await page.fill('input[name="email"]', testEmail);
    await page.fill('input[name="phone"]', '9876543210');
    await page.fill('input[name="password"]', testPassword);
    
    await page.click('button[type="submit"]');
    
    // Should navigate away from register or show success message
    await expect(page).toHaveURL(/.*\\/login|.*\\//);
  });

  test('User can login successfully', async ({ page }) => {
    await page.goto('/login');
    
    // Need an existing user, or assume testEmail exists from previous step
    // In a real isolated suite we'd use a seeded database
    await page.fill('input[type="email"]', 'admin@propertybecho.com'); // Example seeded user
    await page.fill('input[type="password"]', 'Admin123');
    
    await page.click('button[type="submit"]');
    
    await expect(page).toHaveURL('/');
    // Check for logout button or profile avatar
    await expect(page.locator('button:has-text("Logout"), a[href="/profile"]')).toBeVisible();
  });

  test('User can logout', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@propertybecho.com');
    await page.fill('input[type="password"]', 'Admin123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/');

    await page.click('button:has-text("Logout"), img[alt="Profile"]');
    // If it's a dropdown menu
    const logoutBtn = page.locator('text="Logout"');
    if (await logoutBtn.isVisible()) {
      await logoutBtn.click();
    }
    
    await expect(page).toHaveURL('/');
    await expect(page.locator('a[href="/login"]')).toBeVisible();
  });
});
