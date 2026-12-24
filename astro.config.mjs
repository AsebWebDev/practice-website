import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  // The public address of the site, for canonical links; set by the deploy
  // workflow and unset locally. BASE_PATH is for hosts that serve the site
  // from a sub-folder.
  site: process.env.SITE_URL,
  base: process.env.BASE_PATH ?? '/',
  build: {
    // The Content-Security-Policy allows only files from the site's own
    // origin, so styles must stay in separate files.
    inlineStylesheets: 'never',
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Astro embeds scripts below this size into the HTML, which the
      // Content-Security-Policy would block.
      assetsInlineLimit: 0,
    },
  },
});
