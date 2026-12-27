import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import '../playwright-env';

export default defineConfig({
	testDir: '.',
	testMatch: '*.e2e.ts',
	outputDir: fileURLToPath(new URL('../../.svelte-kit/studio-results', import.meta.url)),
	workers: 1,
	reporter: 'line',
	use: {
		launchOptions: { executablePath: process.env.CHROMIUM_PATH },
		viewport: { width: 1440, height: 920 },
		colorScheme: 'dark',
		contextOptions: { reducedMotion: 'reduce' }
	}
});
