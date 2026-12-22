import { describe, expect, test } from 'vitest';
import { findSensitive, isBinary } from '../scripts/sensitive-content.ts';

// A made-up ID in the shape of a subscription ID, assembled at runtime so
// this test file does not trip the check itself.
const fakeId = ['1234abcd', 'ab12', 'cd34', 'ef56', '1234567890ab'].join('-');

describe('findSensitive', () => {
  test('flags a subscription ID in any file', () => {
    expect(findSensitive('README.md', `subscription ${fakeId}`)).toHaveLength(
      1,
    );
  });

  test('accepts the all-zero placeholder in example files', () => {
    expect(
      findSensitive(
        'infra/terraform.tfvars.example',
        'subscription_id = "00000000-0000-0000-0000-000000000000"',
      ),
    ).toEqual([]);
  });

  test.each([
    'infra/terraform.tfvars',
    'infra/prod.tfbackend',
    'infra/terraform.tfstate',
    'infra/terraform.tfstate.backup',
    'infra\\terraform.tfvars',
  ])('refuses %s even when it holds nothing suspicious', (file) => {
    expect(findSensitive(file, '')).toHaveLength(1);
  });

  test.each([
    'infra/terraform.tfvars.example',
    'infra/backend.tfbackend.example',
  ])('allows %s', (file) => {
    expect(findSensitive(file, '')).toEqual([]);
  });

  test('flags a storage key but not the public Azurite key', () => {
    const azurite =
      'AccountKey=Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==;';
    const real = ['AccountKey=', 'c2VjcmV0S2V5'.repeat(6), '=='].join('');

    expect(findSensitive('api/local.settings.example.json', azurite)).toEqual(
      [],
    );
    expect(findSensitive('notes.txt', real)).toEqual([
      { file: 'notes.txt', reason: 'storage account key' },
    ]);
  });

  test('never repeats the full ID in its message', () => {
    const [finding] = findSensitive('README.md', fakeId);

    expect(finding?.reason).not.toContain(fakeId);
  });
});

test('does not mistake the word AccountKey in code for a key', () => {
  expect(
    findSensitive(
      'scripts/example.ts',
      'const pattern = /AccountKey=([^;]+)/;',
    ),
  ).toEqual([]);
});

describe('isBinary', () => {
  // The start of a JPEG, then metadata that holds an ID, as the content
  // credentials of an AI image do.
  const image = new Uint8Array([
    0xff,
    0xd8,
    0xff,
    0xe0,
    0x00,
    0x10,
    ...new TextEncoder().encode(`urn:c2pa:${fakeId}`),
  ]);
  const text = new TextEncoder().encode(`subscription_id = "${fakeId}"`);

  test('tells an image from text the way git does', () => {
    expect(isBinary(image)).toBe(true);
    expect(isBinary(text)).toBe(false);
  });

  const contentOf = (bytes: Uint8Array) =>
    isBinary(bytes) ? '' : new TextDecoder().decode(bytes);

  test('so an ID in image metadata passes, and the same ID in text does not', () => {
    expect(findSensitive('src/assets/photo.jpg', contentOf(image))).toEqual([]);
    expect(findSensitive('infra/main.tf', contentOf(text))).toHaveLength(1);
  });

  test('still refuses a Terraform state file by its name', () => {
    expect(
      findSensitive('infra/terraform.tfstate', contentOf(image)),
    ).toHaveLength(1);
  });
});
