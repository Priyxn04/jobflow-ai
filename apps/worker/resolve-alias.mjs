// Runtime resolver: maps "@/..." to the web app's root (../web/...)
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve as pathResolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));   // apps/worker
const webRoot = pathResolve(here, '../web');            // apps/web

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const target = pathToFileURL(pathResolve(webRoot, specifier.slice(2))).href;
    return nextResolve(target, context);
  }
  return nextResolve(specifier, context);
}
