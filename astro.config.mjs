import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://appliedpoetics.org',
  devToolbar: {
    enabled: false
  },
  integrations: [react()],
  vite: {
    server: {
      watch: {
        ignored: ['**/playwright-report/**', '**/test-results/**'],
      },
      proxy: {
        '/turco-api': {
          target: 'https://turco.appliedpoetics.org',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/turco-api/, ''),
        },
      },
    },
  },
});
