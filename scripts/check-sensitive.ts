// Refuses Azure IDs, storage keys and Terraform files with real values.
//
//   node scripts/check-sensitive.ts           checks every tracked file (CI)
//   node scripts/check-sensitive.ts --staged  checks what is about to be
//                                              committed (the pre-commit hook)
//
// The staged check reads the staged version of each file, so a file that
// was force-added past .gitignore is caught as well.

import { execFileSync } from 'node:child_process';
import { findSensitive, type Finding } from './sensitive-content.ts';

const staged = process.argv.includes('--staged');

const git = (...args: string[]) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const files = (
  staged
    ? git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
    : git('ls-files', '-z')
)
  .split('\0')
  .filter(Boolean);

const findings: Finding[] = [];

for (const file of files) {
  let content: string;
  try {
    content = git('show', `:${file}`);
  } catch {
    // A file git cannot show as text, such as a binary, is checked by name only.
    content = '';
  }
  findings.push(...findSensitive(file, content));
}

if (findings.length > 0) {
  for (const { file, reason } of findings) {
    console.error(`${file}: ${reason}`);
  }
  console.error(
    '\nNothing was committed. Remove these values, or keep them in an ignored file.',
  );
  process.exit(1);
}

console.log(
  `No IDs, keys or Terraform values in ${files.length} ${staged ? 'staged' : 'tracked'} file(s).`,
);
