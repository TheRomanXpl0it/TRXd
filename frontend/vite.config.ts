import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { buildMonaco } from './scripts/build-monaco';
import { routeHints } from './scripts/route-hints.mjs';
import { menuAttributes } from './scripts/menu-attributes';
import { clientChunk } from './scripts/client-chunks';
import { clientOnlyViews } from './scripts/client-only-views';
import { optimizeBitsImports } from './scripts/optimize-bits';
import { optimizeLucideImports } from './scripts/optimize-lucide';
import { clientData, countryFlagAssets } from './scripts/client-data';

const getGitHash = () => {
	return process.env.VITE_GIT_HASH ?? 'unknown';
};

export default defineConfig(({ command }) => ({
	// Keep large JS sources eligible for one-byte storage in the browser.
	// esbuild escapes Unicode literals without changing the displayed text.
	esbuild: command === 'build' ? { charset: 'ascii' } : {},
	define: {
		__GIT_HASH__: JSON.stringify(getGitHash()),
		...clientData
	},
	plugins: [
		clientOnlyViews(),
		menuAttributes(),
		routeHints(),
		buildMonaco(),
		countryFlagAssets(),
		optimizeLucideImports(),
		optimizeBitsImports(),
		tailwindcss(),
		sveltekit()
	],
	// Icon imports are rewritten per component. Discovering them one at a time
	// during development otherwise triggers repeated reloads on first navigation.
	optimizeDeps: { exclude: ['@lucide/svelte'] },
	resolve: {
		alias: {
			$lib: resolve(dirname(fileURLToPath(import.meta.url)), 'src/lib'),
			'@': resolve(dirname(fileURLToPath(import.meta.url)), 'src/lib') // so "@/components/..." works
		}
	},
	server: {
		proxy: {
			'/api': {
				target: 'http://localhost:1337',
				changeOrigin: true,
				secure: false,
				configure: (proxy) => {
					proxy.on('error', (_err, _req, res) => {
						if ('writeHead' in res && !res.headersSent) {
							res.writeHead(503, { 'Content-Type': 'application/json' });
							res.end(
								JSON.stringify({ error: 'Cannot connect to server. Please check your connection.' })
							);
						}
					});
				}
			}
		}
	},
	// This static SPA disables SSR at the root. Only the client needs the UI libraries.
	ssr:
		command === 'build'
			? { external: ['bits-ui', '@lucide/svelte', 'svelte-sonner', '@tanstack/svelte-query'] }
			: { noExternal: ['bits-ui', 'svelte-sonner'] },
	environments: {
		client: {
			build: {
				rollupOptions: {
					output: { manualChunks: clientChunk }
				}
			}
		}
	},
	build: {
		reportCompressedSize: false
	}
}));
