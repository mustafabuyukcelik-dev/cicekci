import { defineConfig } from 'vite';
import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';

// BASE_PATH: where the site lives on the server.
//   GitHub Pages project page → "/<repo>/" (the deploy workflow fills this in)
//   anything else             → "./" (relative: works from any folder, even file-less hosts)
// SITE_URL: full public address, only used to make the share-image link absolute.
const base = process.env.BASE_PATH || './';
const site = (process.env.SITE_URL || '').replace(/\/?$/, '/');

export default defineConfig({
  base,
  // listen on all interfaces so a phone on the same Wi-Fi can open the dev server
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: { chunkSizeWarningLimit: 700 },
  plugins: [
    {
      name: 'share-links',
      // with SITE_URL the share tags get absolute links (what Facebook/WhatsApp want);
      // without it they stay relative and the og:url line is dropped
      transformIndexHtml: (html) =>
        process.env.SITE_URL
          ? html.replaceAll('%SITE_URL%', site)
          : html.replace(/\s*<meta property="og:url"[^>]*>/, '').replaceAll('%SITE_URL%', ''),
    },
    {
      // GitHub Pages shows 404.html for unknown paths: make it the app itself
      name: 'spa-404',
      apply: 'build',
      closeBundle() {
        copyFileSync(resolve('dist/index.html'), resolve('dist/404.html'));
      },
    },
  ],
});
