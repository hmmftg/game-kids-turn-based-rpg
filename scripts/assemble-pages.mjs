import { access, cp, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const gamePages = [
  { source: 'examples/garden-adventure/dist', route: 'garden' },
  { source: 'examples/hello-world/dist', route: 'hello-world' },
  { source: 'examples/scene-demo/dist', route: 'blood-leaf' },
];

export async function assemblePages(repositoryRoot = process.cwd()) {
  const siteRoot = join(repositoryRoot, 'dist');
  await access(join(siteRoot, 'index.html'));

  for (const game of gamePages) {
    const source = join(repositoryRoot, game.source);
    await access(join(source, 'index.html')).catch(() => {
      throw new Error(
        `Missing ${game.source}/index.html. Build every standalone game before assembling Pages.`,
      );
    });

    const destination = join(siteRoot, game.route);
    await rm(destination, { recursive: true, force: true });
    await mkdir(destination, { recursive: true });
    await cp(source, destination, {
      recursive: true,
      filter: (path) => !path.endsWith('.map'),
    });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assemblePages().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
