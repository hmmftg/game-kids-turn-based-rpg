import { expect, test } from '@playwright/test';

const games = [
  { id: 'mahalle', path: '/' },
  { id: 'garden', path: '/garden/' },
  { id: 'hello-world', path: '/hello-world/' },
  { id: 'blood-leaf', path: '/blood-leaf/' },
] as const;

test('top navigation opens every published game and stays touch-sized', async ({ page }) => {
  await page.goto('/hello-world/');

  for (const game of games) {
    const link = page.getByTestId(`game-nav-${game.id}`);
    await expect(link).toBeVisible();

    const layout = await link.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return {
        href: new URL((element as HTMLAnchorElement).href).pathname,
        width: rect.width,
        height: rect.height,
        left: rect.left,
        right: rect.right,
        viewportWidth: window.innerWidth,
      };
    });

    expect(layout.href).toBe(game.path);
    expect(layout.width).toBeGreaterThanOrEqual(64);
    expect(layout.height).toBeGreaterThanOrEqual(64);
    expect(layout.left).toBeGreaterThanOrEqual(0);
    expect(layout.right).toBeLessThanOrEqual(layout.viewportWidth);

    await link.click();
    await page.waitForURL((url) => url.pathname === game.path);
    await expect(page.getByTestId(`game-nav-${game.id}`)).toHaveAttribute('aria-current', 'page');
  }
});

test('each published route serves its own app instead of the Mahalle fallback', async ({
  page,
}) => {
  for (const game of games) {
    const response = await page.goto(game.path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('games-navigation')).toBeVisible();
    await expect(page.getByTestId(`game-nav-${game.id}`)).toHaveAttribute('aria-current', 'page');

    if (game.id === 'hello-world') {
      await expect(page.getByTestId('prop')).toBeVisible();
    } else if (game.id === 'garden' || game.id === 'blood-leaf') {
      await expect(page.locator('#root > *').first()).toBeAttached();
    } else {
      await expect(page.locator('#root')).toBeAttached();
    }
  }
});
