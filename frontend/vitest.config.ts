import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { resolve } from 'path';
import { optimizeLucideImports } from './scripts/optimize-lucide';
import { clientData } from './scripts/client-data';

export default defineConfig({
	define: clientData,
	plugins: [optimizeLucideImports(), svelte({ hot: !process.env.VITEST })],
	test: {
		environment: 'jsdom',
		globals: true,
		setupFiles: ['./src/test/setup.ts'],
		include: ['tests/**/*.{test,spec}.{js,ts}'],
		server: {
			deps: {
				inline: ['@lucide/svelte', 'bits-ui', 'svelte-sonner', 'clsx', 'tailwind-merge']
			}
		}
	},
	resolve: {
		alias: {
			'monaco-editor/esm/vs/editor/editor.api': resolve('./tests/unit/mocks/monaco-editor.ts'),
			'monaco-editor/esm/vs/basic-languages/yaml/yaml.js': resolve(
				'./tests/unit/mocks/monaco-yaml-contribution.ts'
			),
			'monaco-editor': resolve('./tests/unit/mocks/monaco-editor.ts'),
			$lib: resolve('./src/lib'),
			'@': resolve('./src/lib'),
			$routes: resolve('./src/routes'),
			'$app/navigation': resolve('./src/test/mocks/app-navigation.ts'),
			'$app/state': resolve('./tests/unit/mocks/app-state.ts'),
			'$app/stores': resolve('./src/test/mocks/app-stores.ts'),
			'$app/environment': resolve('./src/test/mocks/app-environment.ts')
		},
		conditions: ['browser']
	}
});
