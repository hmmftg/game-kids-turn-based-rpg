import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { assemblePages } from './assemble-pages.mjs';

test('assembles all standalone games under their Pages routes', async () => {
  const repositoryRoot = await mkdtemp(join(tmpdir(), 'games-pages-'));
  try {
    await mkdir(join(repositoryRoot, 'dist'), { recursive: true });
    await writeFile(join(repositoryRoot, 'dist/index.html'), 'mahalle');
    for (const game of ['garden-adventure', 'hello-world', 'scene-demo']) {
      const output = join(repositoryRoot, 'examples', game, 'dist');
      await mkdir(join(output, 'assets'), { recursive: true });
      await writeFile(join(output, 'index.html'), game);
      await writeFile(join(output, 'assets', 'game.js'), game);
    }

    await assemblePages(repositoryRoot);

    assert.equal(await readFile(join(repositoryRoot, 'dist/index.html'), 'utf8'), 'mahalle');
    for (const [source, route] of [
      ['garden-adventure', 'garden'],
      ['hello-world', 'hello-world'],
      ['scene-demo', 'blood-leaf'],
    ]) {
      assert.equal(
        await readFile(join(repositoryRoot, 'dist', route, 'index.html'), 'utf8'),
        source,
      );
      assert.equal(
        await readFile(join(repositoryRoot, 'dist', route, 'assets', 'game.js'), 'utf8'),
        source,
      );
    }
  } finally {
    await rm(repositoryRoot, { recursive: true, force: true });
  }
});


test('adds collection navigation only to assembled pages, not independent builds', async () => {
  const root = await mkdtemp(join(tmpdir(), 'published-navigation-'));
  try {
    await mkdir(join(root, 'dist'), { recursive: true });
    await writeFile(join(root, 'dist/index.html'), 'root');
    await mkdir(join(root, 'src/content/fa'), { recursive: true });
    await mkdir(join(root, 'src/ui'), { recursive: true });
    await writeFile(
      join(root, 'src/content/fa/gamesNavigation.ts'),
      "export const gamesNavigationCopy = { label: 'بازی‌ها' } as const;",
    );
    await writeFile(
      join(root, 'src/ui/gamesNavigation.ts'),
      "import { gamesNavigationCopy } from '../content/fa/gamesNavigation.js';\nconsole.log(gamesNavigationCopy.label);",
    );
    const html = '<body><games-navigation></games-navigation></body>';
    for (const game of ['garden-adventure', 'hello-world', 'scene-demo']) {
      const output = join(root, 'examples', game, 'dist');
      await mkdir(output, { recursive: true });
      await writeFile(join(output, 'index.html'), html);
    }
    await assemblePages(root);
    for (const route of ['garden', 'hello-world', 'blood-leaf']) {
      const output = join(root, 'dist', route);
      assert.match(await readFile(join(output, 'index.html'), 'utf8'), /games-navigation\.js/);
      const script = await readFile(join(output, 'games-navigation.js'), 'utf8');
      assert.match(script, /بازی‌ها/);
      assert.doesNotMatch(script, /import .*gamesNavigation/);
    }
    assert.equal(
      await readFile(join(root, 'examples/garden-adventure/dist/index.html'), 'utf8'),
      html,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
