/**
 * Turns a path inside the site into a link. The site does not always sit at
 * the root of its host: the preview is served from a sub-folder.
 */
export function sitePath(
  path: string,
  base: string = import.meta.env.BASE_URL,
): string {
  return `${base.replace(/\/$/, '')}/${path}`;
}
