import adapter from '@sveltejs/adapter-static';
import { withRouteHints } from './scripts/route-hints.mjs';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	// Consult https://svelte.dev/docs/kit/integrations
	// for more information about preprocessors
	preprocess: vitePreprocess(),

	kit: {
		// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
		// If your environment is not supported, or you settled on a specific environment, switch out the adapter.
		// See https://svelte.dev/docs/kit/adapters for more information about adapters.
		alias: {
			'@/*': './src/lib/'
		},
		adapter: withRouteHints(adapter({ fallback: 'index.html' })),
		csp: {
			mode: 'hash',
			directives: {
				'script-src': ['self'],
				'style-src': ['self', 'unsafe-inline'],
				'img-src': ['self', 'data:', 'https://*.tenor.com'],
				'connect-src': ['self'],
				'form-action': ['self'],
				'font-src': ['self'],
				'default-src': ['none'],
				'frame-ancestors': ['none'],
				'base-uri': ['none']
			}
		}
	}
};

export default config;
