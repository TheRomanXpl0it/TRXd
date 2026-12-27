import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import '../playwright-env';

// Run against the static production build, with all API responses provided by the tests.
const root = fileURLToPath(new URL('../..', import.meta.url));
const baseURL = 'http://127.0.0.1:4186';

export default defineConfig({
	testDir: '.',
	testMatch: '*.e2e.ts',
	outputDir: `${root}/.svelte-kit/browser-results`,
	workers: 1,
	reporter: 'line',
	use: {
		baseURL,
		launchOptions: { executablePath: process.env.CHROMIUM_PATH },
		colorScheme: 'dark',
		contextOptions: { reducedMotion: 'reduce' }
	},
	webServer: {
		command: 'npm run preview -- --host 127.0.0.1 --port 4186 --strictPort',
		cwd: root,
		url: baseURL
	}
});
