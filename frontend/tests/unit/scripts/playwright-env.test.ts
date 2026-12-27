// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
	vi.unstubAllEnvs();
	vi.resetModules();
});

it.each([
	['1', undefined, '0'],
	['1', '2', '2'],
	[undefined, undefined, undefined]
])(
	'resolves Playwright color flags when NO_COLOR=%s and FORCE_COLOR=%s',
	async (noColor, force, expected) => {
		vi.stubEnv('NO_COLOR', noColor);
		vi.stubEnv('FORCE_COLOR', force);
		await import('../../playwright-env');
		expect(process.env.NO_COLOR).toBeUndefined();
		expect(process.env.FORCE_COLOR).toBe(expected);
	}
);
