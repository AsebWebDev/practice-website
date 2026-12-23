// Before a build in CI, writes the opening hours and notices the practice
// saved on the editing page into src/content/, so the HTML shows them
// without waiting for the browser to ask the API.
//
// Without CONTENT_URL, as in local builds and the checks, the files from
// the repository stay: no opening hours and no notices. With it, the
// command fails when the API does not answer or answers with something
// invalid. The deployment then stops and the running site stays, rather
// than replacing it with one that lacks the practice's content.

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { validLiveParts } from './live-content.ts';

const url = process.env.CONTENT_URL;
const contentDir = join(import.meta.dirname, '..', 'src', 'content');

// A function that has been idle can take several seconds to start.
const timeoutMs = 20_000;
const attempts = 2;

async function fetchBody(): Promise<unknown> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url!, {
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) throw new Error(`answered ${response.status}`);
      return await response.json();
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}

if (!url) {
  console.log('CONTENT_URL is not set; using the content from the repository.');
} else {
  try {
    const parts = validLiveParts(await fetchBody());
    if (!parts) throw new Error('the answer is not valid content');

    await writeFile(
      join(contentDir, 'opening-hours.json'),
      `${JSON.stringify(parts.openingHours, null, 2)}\n`,
    );
    await writeFile(
      join(contentDir, 'notices.json'),
      `${JSON.stringify(parts.notices, null, 2)}\n`,
    );

    console.log(
      parts.openingHours
        ? `Using the saved opening hours and notices from ${url}.`
        : `No opening hours saved at ${url} yet; using the saved notices.`,
    );
  } catch (error) {
    console.error(`Could not load the content from ${url}: ${String(error)}`);
    process.exitCode = 1;
  }
}
