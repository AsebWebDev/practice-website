// Finds what must never reach this public repository: Azure IDs, storage
// keys, and Terraform files that hold real values. Kept free of git and
// file access so it can be tested on its own.

export type Finding = { file: string; reason: string };

// Subscription, tenant and object IDs all have this shape.
const guid =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const placeholderGuid = '00000000-0000-0000-0000-000000000000';

// Azure storage keys are 88 base64 characters; 40 or more is enough to
// tell a key from other text after "AccountKey=".
const accountKey = /AccountKey=([A-Za-z0-9+/]{40,}={0,2})/g;
// Azurite's key is the same in every installation and only opens the
// local emulator; Microsoft publishes it in the Azurite documentation.
const azuriteKey =
  'Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==';

// Terraform files that hold real subscription IDs, emails or secrets.
// Their examples end in .example and stay allowed.
const forbiddenFile = /(^|\/)[^/]*\.(tfvars|tfbackend|tfstate(\.backup)?)$/;

export function findSensitive(file: string, content: string): Finding[] {
  const findings: Finding[] = [];
  const normalised = file.replaceAll('\\', '/');

  if (forbiddenFile.test(normalised)) {
    findings.push({
      file,
      reason:
        'Terraform file with real values; only *.example files belong in the repository',
    });
  }

  for (const [match] of content.matchAll(guid)) {
    if (match.toLowerCase() !== placeholderGuid) {
      findings.push({
        file,
        reason: `ID ${match.slice(0, 8)}… (subscription, tenant or object IDs stay in ignored local files)`,
      });
    }
  }

  for (const [, key] of content.matchAll(accountKey)) {
    if (key !== azuriteKey) {
      findings.push({ file, reason: 'storage account key' });
    }
  }

  return findings;
}

/**
 * Whether git would treat this content as binary: it looks for a NUL byte
 * in the first 8000 bytes. Binary files, such as images, are checked by
 * name only. Their bytes can look like IDs by chance, and the metadata of
 * an image can hold IDs of the tool that made it; an Azure ID shown in a
 * screenshot sits in the pixels, where no text search finds it anyway.
 */
export function isBinary(content: Uint8Array): boolean {
  return content.subarray(0, 8000).includes(0);
}
