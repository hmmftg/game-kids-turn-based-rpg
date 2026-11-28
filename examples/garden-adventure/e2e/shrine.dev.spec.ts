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

async function startAndFinishTreePath(page: Page) {
  await page.goto('/?cinematicprobe=1');
  await expect(page.getByTestId('garden-start')).toBeVisible();
  await page.getByTestId('garden-start').click();
  await expect(page.getByTestId('scene-village')).toBeVisible();
  await interact(page, 'gardener');
  await page.getByTestId('dialogue-choice-listen-gardener').click();
  await page.getByTestId('dialogue-choice-help-gardener').click();
  await interact(page, 'seed-basket');
  await interact(page, 'garden-gate');
  await expect(page.getByTestId('scene-garden')).toBeVisible();
  await interact(page, 'shrine-gate');
  await expect(page.getByTestId('movement-status')).toContainText('وقتی راز باغ کامل شود');
  await interact(page, 'planting-bed');
  await expect(page.getByTestId('ending-panel')).toContainText('دانه جوانه زد');
  await page.getByTestId('ending-close').click();
  await expect(page.getByTestId('target-shrine-gate')).toBeVisible();
}

async function enterShrine(page: Page) {
  await interact(page, 'shrine-gate');
  await expect(page.getByTestId('scene-forgotten-shrine')).toBeVisible();
  await expect(page.getByTestId('active-map')).toHaveText('نیایشگاه فراموش‌شده');
  await expect(page.getByTestId('dialogue-panel')).toContainText('درختی که در باغ رویید');
  await page.getByTestId('dialogue-exit').click();
}

test('plays, saves and resumes the Forgotten Shrine with accessible Persian puzzle feedback', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await startAndFinishTreePath(page);

  await enterShrine(page);
  await expect(page.getByTestId('quest-status')).toContainText('راز چشمه');

  await interact(page, 'shrine-keeper');
  await expect(page.getByTestId('dialogue-panel')).toContainText('آب، نور، رویش');
  await page.getByTestId('dialogue-exit').click();

  await interact(page, 'spring-mechanism');
  await expect(page.getByTestId('movement-status')).toContainText('سه سنگ‌نوشته را پیدا کن');

  for (const [targetId, clue] of [
    ['water-inscription', 'نخستین نشانه از آب'],
    ['light-inscription', 'دومین نشانه'],
    ['growth-inscription', 'سومین نشانه'],
  ] as const) {
    await interact(page, targetId);
    await expect(page.getByTestId('dialogue-panel')).toContainText(clue);
    await page.getByTestId('dialogue-exit').click();
  }

  await expect(page.getByTestId('quest-status')).toContainText('ترتیب آب، نور و رویش');
  await interact(page, 'spring-mechanism');
  const puzzle = page.getByTestId('shrine-puzzle-panel');
  await expect(puzzle).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(puzzle).toContainText('نخست آب، پس از آن نور، و در پایان رویش');
  for (const symbol of ['water', 'light', 'growth']) {
    const button = page.getByTestId(`shrine-puzzle-${symbol}`);
    await expect(button).toBeVisible();
    expect(
      await button.evaluate((element) => element.getBoundingClientRect().height),
    ).toBeGreaterThanOrEqual(48);
  }

  await page.getByTestId('shrine-puzzle-light').click();
  await expect(page.getByTestId('shrine-puzzle-retry')).toContainText('به سنگ‌نوشته‌ها نگاه کن');
  await expect(page.getByTestId('ending-panel')).toHaveCount(0);
  for (const symbol of ['water', 'light', 'growth'])
    await page.getByTestId(`shrine-puzzle-${symbol}`).click();

  await expect(page.getByTestId('ending-panel')).toContainText('چشمه دوباره جاری شد');
  await page.getByTestId('garden-skip-cinematic').click();
  await expect(page.getByTestId('cinematic-dialogue')).toContainText('چشمه دوباره جاری شد');
  await expect
    .poll(() => page.evaluate(() => window.__gardenEndingCinematicProbe?.status))
    .toBe('completed');
  await expect
    .poll(() =>
      page.evaluate(() => window.__gardenProbe?.renderedConsequences.includes('restored-spring')),
    )
    .toBe(true);
  await expect
    .poll(() =>
      page.evaluate((key) => {
        const save = JSON.parse(localStorage.getItem(key) ?? 'null');
        return (
          save?.schemaVersion === 3 &&
          save.chapterNarratives?.['chapter-forgotten-shrine']?.endingId ===
            'ending-spring-restored' &&
          JSON.parse(save.gameplay)?.appliedRewardIds?.filter(
            (id: string) => id === 'shrine-restoration',
          ).length === 1
        );
      }, saveKey),
    )
    .toBe(true);

  await page.getByTestId('ending-close').click();
  await page.reload();
  await expect(page.getByTestId('garden-continue')).toBeVisible();
  await page.getByTestId('garden-continue').click();
  await expect(page.getByTestId('scene-forgotten-shrine')).toBeVisible();
  await expect(page.getByTestId('ending-panel')).toContainText('چشمه دوباره جاری شد');
  expect(await page.evaluate(() => window.__gardenEndingCinematicProbe)).toBeUndefined();
  await expect
    .poll(() =>
      page.evaluate(() => window.__gardenProbe?.renderedConsequences.includes('restored-spring')),
    )
    .toBe(true);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('scene-forgotten-shrine')).toBeVisible();
  await expect(page.getByTestId('target-shrine-keeper')).toBeVisible();
  await expect(page.getByTestId('garden-canvas')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('canceling an ending cinematic leaves its committed chapter outcome unchanged', async ({
  page,
}) => {
  await page.goto('/?cinematicprobe=1');
  await expect(page.getByTestId('garden-start')).toBeVisible();
  await page.getByTestId('garden-start').click();
  await expect(page.getByTestId('scene-village')).toBeVisible();
  await interact(page, 'gardener');
  await page.getByTestId('dialogue-choice-listen-gardener').click();
  await page.getByTestId('dialogue-choice-help-gardener').click();
  await interact(page, 'seed-basket');
  await interact(page, 'garden-gate');
  await interact(page, 'planting-bed');
  await expect(page.getByTestId('ending-panel')).toBeVisible();
  await expect(page.getByTestId('garden-skip-cinematic')).toBeVisible();
  await page.getByTestId('ending-close').click();
  await expect(page.getByTestId('ending-panel')).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => window.__gardenEndingCinematicProbe?.status))
    .toBe('cancelled');
  await expect
    .poll(() =>
      page.evaluate((key) => {
        const save = JSON.parse(localStorage.getItem(key) ?? 'null');
        return (
          save?.chapterNarratives?.['chapter-garden-awakening']?.endingId === 'ending-garden' &&
          save.chapterNarratives['chapter-garden-awakening'].facts?.['tree-grown'] === true
        );
      }, saveKey),
    )
    .toBe(true);
});
