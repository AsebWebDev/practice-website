// Puts the bundled functions into api-deploy/ in the shape Azure Static Web
// Apps expects: host.json, a package.json that names the entry files, and
// the bundles. No dependencies: each bundle already contains them, and
// pnpm's linked node_modules would not survive the upload.

import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const target = join(root, 'api-deploy');

await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
await cp(join(root, 'api', 'dist'), join(target, 'dist'), { recursive: true });
await cp(join(root, 'api', 'host.json'), join(target, 'host.json'));
await writeFile(
  join(target, 'package.json'),
  `${JSON.stringify(
    {
      name: 'practice-website-api',
      private: true,
      type: 'module',
      main: 'dist/functions/*.js',
    },
    null,
    2,
  )}\n`,
);

console.log('Prepared api-deploy/ for upload.');
