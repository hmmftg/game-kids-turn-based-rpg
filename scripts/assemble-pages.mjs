import { access, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import ts from 'typescript';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const gamePages = [
  { source: 'examples/garden-adventure/dist', route: 'garden' },
  { source: 'examples/hello-world/dist', route: 'hello-world' },
  { source: 'examples/scene-demo/dist', route: 'blood-leaf' },
];

async function installPublishedNavigation(repositoryRoot, destination) {
  const index = join(destination, 'index.html');
  const html = await readFile(index, 'utf8');
  if (!html.includes('<games-navigation')) return;

  // Navigation belongs to the published collection, not independent consumers.
  // Compile the single canonical implementation into a self-contained module
  // inside each page's service-worker scope.
  const copy = await readFile(join(repositoryRoot, 'src/content/fa/gamesNavigation.ts'), 'utf8');
  const component = await readFile(join(repositoryRoot, 'src/ui/gamesNavigation.ts'), 'utf8');
  const source = component.replace(
    "import { gamesNavigationCopy } from '../content/fa/gamesNavigation.js';",
    copy,
  );
  if (source === component || !html.includes('</body>'))
    throw new Error('Published navigation source or page template changed.');
  const result = ts.transpileModule(
    source + "\ndocument.documentElement.style.setProperty('--games-navigation-height', '72px');\n",
    {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
      reportDiagnostics: true,
    },
  );
  if (result.diagnostics?.some((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error))
    throw new Error('Published navigation could not be compiled.');
  await writeFile(join(destination, 'games-navigation.js'), result.outputText);
  await writeFile(
    index,
    html.replace('</body>', '<script type="module" src="./games-navigation.js"></script></body>'),
  );
}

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
    await installPublishedNavigation(repositoryRoot, destination);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assemblePages().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
