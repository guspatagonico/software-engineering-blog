import process from 'node:process';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import { rehypeD2 } from './src/lib/rehypeD2.mjs';

// Deployment targets are configured at build time:
//   - production/legacy: https://dev.ecim.tech + /software-engineering (defaults)
//   - staging:            https://seblog.brainsource.dev + /
const site = process.env.PUBLIC_SITE_URL ?? 'https://dev.ecim.tech';
const base = process.env.PUBLIC_BASE_PATH ?? '/software-engineering';

export default defineConfig({
  site,
  base,
  integrations: [react(), mdx({
    rehypePlugins: [rehypeD2],
  })],
  server: {
    host: '0.0.0.0',
    allowedHosts: ['galadriel', 'metaponto'],
  },
	vite: {
		build: {
			chunkSizeWarningLimit: 8500,
			rollupOptions: {
				output: {
					manualChunks(id) {
						if (id.includes('node_modules/three')) {
							return 'three';
						}
						if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
							return 'react-vendor';
						}
						if (id.includes('node_modules/@terrastruct/d2')) {
							return 'd2-wasm';
						}
					},
				},
			},
		},
	},
});
