import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { optimizeBitsImports } from '../scripts/optimize-bits';
import { optimizeLucideImports } from '../scripts/optimize-lucide';
import { clientData } from '../scripts/client-data';

export default defineConfig(({ mode }) => {
	const preview = mode === 'studio-preview';
	const mock = (name: string) => resolve('studio/preview', name);
	return {
		publicDir: false,
		base: './',
		// Escape non-ASCII literals in the bundle so the offline preview HTML
		// can use a one-byte string. Rendered text and user input stay Unicode.
		esbuild: { charset: 'ascii' },
		define: {
			'process.env.NODE_ENV': JSON.stringify('production'),
			__GIT_HASH__: JSON.stringify('preview'),
			__SITE_CONTENT__: clientData.__SITE_CONTENT__,
			__COUNTRY_DATA__: JSON.stringify(
				JSON.parse(clientData.__COUNTRY_DATA__).filter((row: string[]) =>
					['ITA', 'GBR', 'USA'].includes(row[0])
				)
			)
		},
		resolve: {
			alias: {
				'./api': mock('api.ts'),
				'$lib/api': mock('api.ts'),
				'$app/state': mock('state.svelte.ts'),
				'$app/stores': mock('router.ts'),
				'$app/environment': mock('router.ts'),
				'$app/navigation': mock('router.ts'),
				$lib: resolve('src/lib'),
				'@': resolve('src/lib')
			}
		},
		plugins: [
			optimizeLucideImports(),
			preview && optimizeBitsImports(),
			preview && tailwindcss(),
			svelte({ configFile: false })
		],
		build: {
			write: false,
			cssCodeSplit: false,
			reportCompressedSize: false,
			lib: {
				entry: preview ? mock('index.ts') : resolve('studio/index.ts'),
				name: preview ? 'TrxdPreview' : 'TrxdStudio',
				formats: ['iife']
			},
			rollupOptions: { output: { inlineDynamicImports: true } }
		}
	};
});
