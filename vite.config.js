import { defineConfig } from 'vite';

export default defineConfig({
  // listen on all interfaces so a phone on the same Wi-Fi can open the dev server
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
});
