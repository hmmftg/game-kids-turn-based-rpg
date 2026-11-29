import { describe, expect, it } from 'vitest';
import {
  containsExamplePrecacheEntries,
  isForbiddenDeployArtifact,
} from '../../scripts/deploy-artifacts.ts';

describe('isForbiddenDeployArtifact', () => {
  it.each([
    'waypoint-rpg-core-0.1.0.tgz',
    'framework.tar',
    'framework.tar.gz',
    'assets/index.d.ts',
    'assets/index.d.mts',
    'assets/index.d.cts',
    'assets/index.d.ts.map',
    'assets\\index.d.ts',
    'packages/core/dist/index.js',
    'examples/hello-world/index.html',
    'core-consumer/src/main.ts',
    'fixtures/consumer/package.json',
    'nested/package-lock.json',
  ])('rejects %s', (file) => {
    expect(isForbiddenDeployArtifact(file)).toBe(true);
  });

  it.each(['index.html', 'assets/index-abc.js', 'models/kid.glb', 'audio/theme.mp3'])(
    'allows %s',
    (file) => {
      expect(isForbiddenDeployArtifact(file)).toBe(false);
    },
  );
});

describe('containsExamplePrecacheEntries', () => {
  it('ignores example route names in the navigation fallback denylist', () => {
    const worker =
      'precacheAndRoute([{url:"index.html"}],{});registerRoute({denylist:[/hello-world/]});';
    expect(containsExamplePrecacheEntries(worker)).toBe(false);
  });

  it('detects example paths in the generated precache', () => {
    const worker = 'precacheAndRoute([{url:"examples/hello-world/index.html"}],{});';
    expect(containsExamplePrecacheEntries(worker)).toBe(true);
  });

  it('fails closed when no precache manifest can be read', () => {
    expect(containsExamplePrecacheEntries('self.addEventListener("fetch", () => {});')).toBe(true);
  });
});
