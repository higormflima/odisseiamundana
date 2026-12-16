import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://odisseiamundana.com',
  base: '/',
  integrations: [mdx()],
  vite: {
    server: {
      watch: {
        ignored: ['**/.pnpm-store/**'],
      },
    },
  },
});
