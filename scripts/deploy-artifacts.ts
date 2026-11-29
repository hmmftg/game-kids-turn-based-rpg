const forbiddenArchive = /\.(?:tgz|tar(?:\.gz)?)$/i;
const forbiddenDeclaration = /\.d\.(?:ts|mts|cts)(?:\.map)?$/i;
const forbiddenDirectory = /(?:^|\/)(?:packages|examples|core-consumer|fixtures?)(?:\/|$)/i;
const forbiddenManifest = /(?:^|\/)(?:package\.json|package-lock\.json)$/i;

export function containsExamplePrecacheEntries(serviceWorker: string): boolean {
  const precache = serviceWorker.match(/precacheAndRoute\(\[([\s\S]*?)\],\{\}\)/)?.[1];
  if (precache === undefined) return true;
  const assets = Array.from(precache.matchAll(/url:"([^"]+)"/g), (match) => match[1] ?? '');
  if (assets.length === 0) return true;
  return assets.some(
    (asset) => /(?:^|\/)examples(?:\/|$)/i.test(asset) || asset.includes('hello-world'),
  );
}

export function isForbiddenDeployArtifact(file: string): boolean {
  const normalized = file.replaceAll('\\', '/');
  return (
    forbiddenArchive.test(normalized) ||
    forbiddenDeclaration.test(normalized) ||
    forbiddenDirectory.test(normalized) ||
    forbiddenManifest.test(normalized)
  );
}
