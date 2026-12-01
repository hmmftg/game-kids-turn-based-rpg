import { expect, test, type Page } from '@playwright/test';

const saveKey = 'waypoint-rpg:garden-adventure:save';

async function interact(page: Page, targetId: string) {
  const target = page.getByTestId(`target-${targetId}`);
  if ((await target.getAttribute('data-nearby')) !== 'true') {
    await target.click();
    await expect(target).toHaveAttribute('data-nearby', 'true');
  }
  await target.click();
}

async function action(page: Page, target: string, choice: string) {
  await interact(page, target);
  await expect(page.getByTestId('optional-dialogue-panel')).toBeVisible();
  await page.getByTestId('optional-choice-' + choice).click();
  await page.getByTestId('optional-dialogue-exit').click();
  await expect(page.getByTestId('optional-dialogue-panel')).toHaveCount(0);
}

test('plays all three optional stories and persists the secondary irrigation', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByTestId('garden-start').click();
  await interact(page, 'gardener');
  await page.getByTestId('dialogue-choice-listen-gardener').click();
  await page.getByTestId('dialogue-choice-help-gardener').click();
  await interact(page, 'seed-basket');
  await interact(page, 'garden-gate');
  await interact(page, 'planting-bed');
  await page.getByTestId('ending-close').click();
  await interact(page, 'shrine-gate');
  await page.getByTestId('dialogue-exit').click();
  for (const id of ['water-inscription', 'light-inscription', 'growth-inscription']) {
    await interact(page, id);
    await page.getByTestId('dialogue-exit').click();
  }
  await interact(page, 'spring-mechanism');
  for (const symbol of ['water', 'light', 'growth'])
    await page.getByTestId('shrine-puzzle-' + symbol).click();
  await page.getByTestId('ending-close').click();
  await action(page, 'shrine-keeper', 'accept-water');
  await action(page, 'shrine-history-inscription', 'start-history');
  await action(page, 'shrine-carved-bowl', 'read-bowl');
  await action(page, 'shrine-carved-gate', 'read-gate');
  await action(page, 'shrine-keeper', 'interpret-water');
  await action(page, 'shrine-water-outlet', 'inspect-outlet');
  await interact(page, 'shrine-return-gate');
  await action(page, 'garden-water-channel', 'inspect-channel');
  await action(page, 'garden-water-channel', 'clear-channel');
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.__gardenProbe?.renderedConsequences.includes('secondary-irrigation'),
      ),
    )
    .toBe(true);
  await interact(page, 'village-gate');
  await action(page, 'gardener', 'accept-keepsake');
  await interact(page, 'garden-gate');
  await action(page, 'keepsake-marker', 'discover-keepsake');
  await interact(page, 'village-gate');
  await action(page, 'gardener', 'report-keepsake');
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.optionalNarrative?.quests,
        saveKey,
      ),
    )
    .toEqual({
      'gardeners-keepsake': 'completed',
      'trail-of-water': 'completed',
      'message-of-stones': 'completed',
    });
  const save = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), saveKey);
  expect(save.schemaVersion).toBe(4);
  expect(save.chapterNarratives['chapter-forgotten-shrine'].endingId).toBe(
    'ending-spring-restored',
  );
  expect(JSON.parse(save.gameplay).characterProgress['garden-hero'].experience).toBe(36);
  await page.reload();
  await page.getByTestId('garden-continue').click();
  if (await page.getByTestId('ending-panel').isVisible())
    await page.getByTestId('ending-close').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('optional-journal')).toBeVisible();
  await page.getByTestId('optional-journal').locator('summary').click();
  for (const quest of ['gardeners-keepsake', 'trail-of-water', 'message-of-stones'])
    await expect(page.getByTestId('optional-quest-' + quest)).toContainText('پایان‌یافته');
  expect(errors).toEqual([]);
});
