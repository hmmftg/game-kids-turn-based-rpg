import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const fileNames = [
  '01-title.png',
  '02-village.png',
  '03-dialogue.png',
  '04-inventory.png',
  '05-garden-before.png',
  '06-garden-restored.png',
  '07-tactical-battle.png',
  '08-ability-effect.png',
  '09-guardian-outcome.png',
  '10-ending.png',
  '11-mobile.png',
  '12-restored.png',
  '13-shrine-entrance.png',
  '14-forgotten-shrine.png',
  '15-shrine-sage.png',
  '16-shrine-clue.png',
  '17-shrine-puzzle.png',
  '18-shrine-retry.png',
  '19-shrine-completion.png',
  '20-restored-spring.png',
  '21-shrine-mobile-portrait.png',
  '22-restored-chapter-two.png',
] as const;
const repoRoot = resolve(process.cwd(), '../..');
const output = resolve(repoRoot, 'docs/previews/garden-adventure');
const manifestPath = resolve(output, 'provenance.json');

async function waitForScene(page: Page, mapId: 'village' | 'garden' | 'forgotten-shrine') {
  await expect(page.getByTestId(`scene-${mapId}`)).toBeVisible();
  await expect(page.getByTestId('garden-canvas')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate((expected) => {
        const probe = window.__gardenProbe;
        return (
          probe?.activeMap === expected &&
          probe.cameraKind === 'orthographic' &&
          probe.visibleMeshCount > 10 &&
          probe.frameCount > 0
        );
      }, mapId),
    )
    .toBe(true);
}

async function interact(page: Page, targetId: string) {
  const target = page.getByTestId(`target-${targetId}`);
  if ((await target.getAttribute('data-nearby')) !== 'true') {
    await target.click();
    await expect(target).toHaveAttribute('data-nearby', 'true');
  }
  await target.click();
}

async function capture(
  page: Page,
  fileName: (typeof fileNames)[number],
  sceneState = fileName.replace(/\.png$/, ''),
) {
  const path = resolve(output, fileName);
  await page.screenshot({ path, fullPage: true, animations: 'disabled', caret: 'hide' });
  const bytes = readFileSync(path);
  expect(statSync(path).size, `Screenshot is unexpectedly small: ${fileName}`).toBeGreaterThan(
    5_000,
  );
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  expect(width, `Screenshot is unexpectedly narrow: ${fileName}`).toBeGreaterThan(300);
  expect(height, `Screenshot is unexpectedly short: ${fileName}`).toBeGreaterThan(300);
  return {
    file: fileName,
    sceneState,
    mapId: await page.evaluate(() => window.__gardenProbe?.activeMap ?? null),
    viewport: await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight })),
    width,
    height,
    bytes: bytes.byteLength,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
}

async function startGame(page: Page) {
  await page.getByTestId('garden-start').click();
  await waitForScene(page, 'village');
}

async function followGuardianPath(page: Page) {
  await interact(page, 'traveler');
  await page.getByTestId('dialogue-choice-meet-traveler').click();
  await expect(page.getByTestId('dialogue-panel')).toContainText('نشانی روی سنگ پنهان است');
  await page.getByTestId('dialogue-choice-follow-light').click();
  await interact(page, 'garden-gate');
  await waitForScene(page, 'garden');
  await interact(page, 'clue-stone');
  await interact(page, 'guardian');
  await expect(page.getByTestId('dialogue-panel')).toContainText('بازی نوری دوستانه');
  await page.getByTestId('dialogue-choice-challenge-guardian').click();
  await expect(page.getByTestId('battle-board').locator('button')).toHaveCount(25);
}

test('capture real production gameplay states and verify screenshot provenance', async ({
  page,
}) => {
  const dirtyRuntime = execFileSync(
    'git',
    [
      'status',
      '--porcelain',
      '--',
      'examples/garden-adventure/src',
      'examples/garden-adventure/public',
      'examples/garden-adventure/index.html',
      'examples/garden-adventure/vite.config.ts',
    ],
    { cwd: repoRoot, encoding: 'utf8' },
  );
  expect(dirtyRuntime, 'Commit sample runtime files before recording screenshot provenance').toBe(
    '',
  );
  const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: repoRoot,
    encoding: 'utf8',
  }).trim();
  expect(sourceCommit).toMatch(/^[0-9a-f]{40}$/);
  mkdirSync(output, { recursive: true });

  const pageErrors: string[] = [];
  const captures: Awaited<ReturnType<typeof capture>>[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/?cinematicprobe=1');
  await expect(page.getByRole('heading', { name: 'باغ قصه‌ها' })).toBeVisible();
  await expect(page.getByTestId('garden-offline-status')).toHaveText(
    'بازی برای باز شدن آفلاین آماده است',
  );
  captures.push(await capture(page, '01-title.png', 'title-screen'));

  await startGame(page);
  captures.push(await capture(page, '02-village.png', 'village-exploration'));
  await interact(page, 'gardener');
  await expect(page.getByTestId('dialogue-panel')).toContainText('چراغ باغ خاموش شده است');
  captures.push(await capture(page, '03-dialogue.png', 'chapter-one-gardener-dialogue'));
  await page.getByTestId('dialogue-choice-listen-gardener').click();
  await page.getByTestId('dialogue-choice-help-gardener').click();

  await interact(page, 'garden-gate');
  await waitForScene(page, 'garden');
  captures.push(await capture(page, '05-garden-before.png', 'chapter-one-garden-before'));
  await interact(page, 'village-gate');
  await waitForScene(page, 'village');
  await interact(page, 'seed-basket');
  await expect(page.getByTestId('quest-status')).toContainText('دانه را در بستر باغ بکار');
  await interact(page, 'garden-gate');
  await waitForScene(page, 'garden');
  await interact(page, 'planting-bed');
  await expect(page.getByTestId('ending-panel')).toContainText('دانه جوانه زد');
  await page.getByTestId('ending-close').click();
  await expect
    .poll(() =>
      page.evaluate(() => window.__gardenProbe?.renderedConsequences.includes('grown-tree')),
    )
    .toBe(true);
  captures.push(await capture(page, '06-garden-restored.png', 'chapter-one-tree-outcome'));
  await page.getByTestId('inventory-panel').locator('summary').click();
  await expect(page.getByTestId('inventory-lantern-charm')).toContainText('آویز فانوس: 1');
  await expect(page.getByTestId('toggle-lantern-charm')).toBeVisible();
  captures.push(await capture(page, '04-inventory.png', 'tree-outcome-inventory'));

  await page.setViewportSize({ width: 390, height: 844 });
  await waitForScene(page, 'garden');
  captures.push(await capture(page, '11-mobile.png', 'chapter-one-mobile-portrait'));
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.reload();
  await expect(page.getByTestId('garden-continue')).toBeVisible();
  await page.getByTestId('garden-continue').click();
  await waitForScene(page, 'garden');
  await expect(page.getByTestId('ending-panel')).toContainText('دانه جوانه زد');
  await page.getByTestId('ending-close').click();
  await expect
    .poll(() =>
      page.evaluate(() => window.__gardenProbe?.renderedConsequences.includes('grown-tree')),
    )
    .toBe(true);

  await page.getByTestId('garden-new-game').click();
  await page.getByTestId('garden-confirm-reset').click();
  await waitForScene(page, 'village');
  await followGuardianPath(page);
  captures.push(await capture(page, '07-tactical-battle.png', 'chapter-one-tactical-encounter'));
  await page.getByTestId('battle-cell-2-2').click();
  await expect(page.getByTestId('battle-statuses')).toContainText('گرده رنگین');
  await page.reload();
  await expect(page.getByTestId('garden-continue')).toBeVisible();
  await page.getByTestId('garden-continue').click();
  await expect(page.getByTestId('battle-layer')).toBeVisible();
  await expect(page.getByTestId('battle-statuses')).toContainText('گرده رنگین');
  captures.push(await capture(page, '12-restored.png', 'chapter-one-mid-combat-reload'));
  await page.getByTestId('battle-ability-gentle-ward').click();
  await expect(page.getByTestId('battle-statuses')).toContainText('درخشش پایدار');
  captures.push(await capture(page, '08-ability-effect.png', 'chapter-one-ability-effect'));
  await page.getByTestId('battle-ability-light-ray').click();
  await page.getByTestId('battle-ability-light-ray').click();
  await expect(page.getByTestId('ending-panel')).toContainText('فانوس روشن شد');
  await page.getByTestId('ending-close').click();
  await expect
    .poll(() =>
      page.evaluate(() => window.__gardenProbe?.renderedConsequences.includes('lit-lantern')),
    )
    .toBe(true);
  captures.push(await capture(page, '09-guardian-outcome.png', 'chapter-one-lantern-outcome'));
  await page.getByTestId('garden-view-recap').click();
  await expect(page.getByTestId('ending-panel')).toContainText('فانوس روشن شد');
  captures.push(await capture(page, '10-ending.png', 'chapter-one-lantern-recap'));
  await page.getByTestId('ending-close').click();
  await page.reload();
  await expect(page.getByTestId('garden-continue')).toBeVisible();
  await page.getByTestId('garden-continue').click();
  await expect(page.getByTestId('ending-panel')).toContainText('فانوس روشن شد');
  await page.getByTestId('ending-close').click();
  await expect
    .poll(() =>
      page.evaluate(() => window.__gardenProbe?.renderedConsequences.includes('lit-lantern')),
    )
    .toBe(true);

  captures.push(
    await capture(page, '13-shrine-entrance.png', 'chapter-two-unlocked-garden-entrance'),
  );
  await interact(page, 'shrine-gate');
  await waitForScene(page, 'forgotten-shrine');
  await expect(page.getByTestId('dialogue-panel')).toBeVisible();
  captures.push(await capture(page, '14-forgotten-shrine.png', 'shrine-arrival-and-introduction'));
  await page.getByTestId('dialogue-exit').click();

  await interact(page, 'shrine-keeper');
  await expect(page.getByTestId('dialogue-panel')).toContainText('آب، نور، رویش');
  captures.push(await capture(page, '15-shrine-sage.png', 'keeper-explains-symbol-order'));
  await page.getByTestId('dialogue-exit').click();

  await interact(page, 'water-inscription');
  await expect(page.getByTestId('dialogue-panel')).toContainText('نخستین نشانه از آب');
  captures.push(await capture(page, '16-shrine-clue.png', 'water-inscription-discovered'));
  await page.getByTestId('dialogue-exit').click();
  for (const targetId of ['light-inscription', 'growth-inscription']) {
    await interact(page, targetId);
    await page.getByTestId('dialogue-exit').click();
  }

  await interact(page, 'spring-mechanism');
  await expect(page.getByTestId('shrine-puzzle-panel')).toBeVisible();
  captures.push(await capture(page, '17-shrine-puzzle.png', 'ordered-symbol-puzzle'));
  await page.getByTestId('shrine-puzzle-light').click();
  await expect(page.getByTestId('shrine-puzzle-retry')).toBeVisible();
  captures.push(await capture(page, '18-shrine-retry.png', 'gentle-wrong-order-retry'));
  for (const symbol of ['water', 'light', 'growth'])
    await page.getByTestId(`shrine-puzzle-${symbol}`).click();
  await expect(page.getByTestId('ending-panel')).toContainText('چشمه دوباره جاری شد');
  await expect(page.getByTestId('garden-skip-cinematic')).toBeVisible();
  await page.getByTestId('garden-skip-cinematic').click();
  await expect(page.getByTestId('cinematic-dialogue')).toContainText('چشمه دوباره جاری شد');
  await expect
    .poll(() => page.evaluate(() => window.__gardenEndingCinematicProbe?.status))
    .toBe('completed');
  captures.push(
    await capture(page, '19-shrine-completion.png', 'chapter-two-completion-cinematic'),
  );
  await page.getByTestId('ending-close').click();
  await expect
    .poll(() =>
      page.evaluate(() => window.__gardenProbe?.renderedConsequences.includes('restored-spring')),
    )
    .toBe(true);
  captures.push(await capture(page, '20-restored-spring.png', 'persistent-restored-spring-world'));

  await page.setViewportSize({ width: 390, height: 844 });
  await waitForScene(page, 'forgotten-shrine');
  captures.push(await capture(page, '21-shrine-mobile-portrait.png', 'shrine-mobile-portrait'));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await expect(page.getByTestId('garden-continue')).toBeVisible();
  await page.getByTestId('garden-continue').click();
  await waitForScene(page, 'forgotten-shrine');
  await expect(page.getByTestId('ending-panel')).toContainText('چشمه دوباره جاری شد');
  captures.push(
    await capture(page, '22-restored-chapter-two.png', 'reloaded-completed-chapter-two'),
  );

  expect(pageErrors, 'Unhandled browser errors during Garden screenshot capture').toEqual([]);
  expect(captures.map((item) => item.file).sort()).toEqual([...fileNames].sort());

  const renderer = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    const gl = canvas?.getContext('webgl2') ?? canvas?.getContext('webgl');
    if (!gl) return { api: 'WebGL unavailable', vendor: 'unknown', renderer: 'unknown' };
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      api: gl instanceof WebGL2RenderingContext ? 'WebGL2' : 'WebGL',
      vendor: debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
      renderer: debug
        ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER),
    };
  });
  const browser = page.context().browser();
  const manifest = {
    schemaVersion: 3,
    sourceCommit,
    browser: {
      name: browser?.browserType().name() ?? 'unknown',
      version: browser?.version() ?? 'unknown',
      locale: 'fa-IR',
    },
    renderer,
    assetMode: 'bundled-and-procedural-public-fallbacks',
    images: captures.sort((a, b) => a.file.localeCompare(b.file)),
  };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
});

test('portrait layout remains legible and controls meet the responsive viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'باغ قصه‌ها' })).toBeVisible();
  await page.getByTestId('garden-start').click();
  await waitForScene(page, 'village');
  await expect(page.locator('.target-navigation')).toBeVisible();
  await expect(page.getByTestId('target-gardener')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});
