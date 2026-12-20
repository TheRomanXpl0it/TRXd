import { describe, expect, it } from 'vitest';
import {
	applyTheme,
	contrastRatio,
	defaultTheme,
	normalizeTheme,
	themeVariables
} from '$lib/branding';
import { normalizeSiteContent, resolveSiteContent } from '$lib/site-content';

describe('site branding', () => {
	it('keeps build-time content and original artwork for installations without a profile', () => {
		const baked = { brand: { shortName: 'Campus CTF' }, home: { rulesMarkdown: 'Rules' } };
		const result = resolveSiteContent(baked, undefined);
		expect(result).toEqual(normalizeSiteContent(baked));
		expect(result.theme).toEqual(defaultTheme);
		expect(result.brand.logo).toBe('/trx.svg');
		expect(result.brand.favicon).toBe('/favicon.ico');
		expect(result.home.template).toBe('rome');
	});

	it('overrides only explicitly provided content and allows clearing previous settings', () => {
		const baked = {
			brand: { shortName: 'Spring', discordUrl: 'https://example.org' },
			home: { prizes: [{ amount: '100' }] },
			features: { noLandingPage: true, hideCountdown: true }
		};
		const runtime = {
			brand: { logo: '/event/logo.png', favicon: '/event/icon.png', discordUrl: '' },
			home: { template: 'banner', artwork: '/event/art.png', prizes: [] },
			features: { hideCountdown: false },
			theme: { font: 'mono', radius: 0 }
		};
		expect(resolveSiteContent(baked, runtime)).toMatchObject({
			...runtime,
			brand: { ...runtime.brand, shortName: 'Spring' },
			features: { noLandingPage: true, hideCountdown: false }
		});
	});

	it('normalizes malformed values and bounds the corner radius', () => {
		expect(
			normalizeTheme({ primary: '#abc', secondary: 'red', font: 'Comic', radius: NaN })
		).toEqual(defaultTheme);
		expect(normalizeTheme({ radius: -4 }).radius).toBe(0);
		expect(normalizeTheme({ radius: 80 }).radius).toBe(32);
		const result = normalizeSiteContent({ brand: { logo: ' ' }, home: { template: 'unknown' } });
		expect(result.home.template).toBe('rome');
		expect(result.brand.logo).toBe('/trx.svg');
	});

	it.each(['#000000', '#ffffff', '#ffff00', '#0000ff', '#5800db', '#ab15e7'])(
		'keeps readable accent colors in both modes for %s',
		(primary) => {
			const vars = themeVariables({ ...defaultTheme, primary });
			expect(vars['--brand-primary']).toBe(primary);
			expect(contrastRatio(vars['--brand-ink-light'], '#fafafa')).toBeGreaterThanOrEqual(4.5);
			expect(contrastRatio(vars['--brand-ink-dark'], '#18181b')).toBeGreaterThanOrEqual(4.5);
		}
	);

	it('applies the same variables as the exported pre-paint script, then resets cleanly', () => {
		const root = document.createElement('div');
		root.classList.add('dark');
		const custom = normalizeTheme({
			primary: '#EA580C',
			secondary: '#9E0A73',
			font: 'serif',
			radius: 0
		});
		applyTheme(custom, root);
		expect(root).toHaveAttribute('data-brand-colors');
		for (const [name, value] of Object.entries(themeVariables(custom))) {
			expect(root.style.getPropertyValue(name)).toBe(value);
		}
		expect(root.style.getPropertyValue('--brand-primary')).toBe('#ea580c');
		expect(root.style.getPropertyValue('--brand-font')).toContain('Georgia');
		expect(root.style.getPropertyValue('--brand-radius')).toBe('0px');
		applyTheme(defaultTheme, root);
		expect(root).not.toHaveAttribute('data-brand-colors');
		expect(root.style.getPropertyValue('--brand-primary')).toBe(defaultTheme.primary);
		expect(root.classList.contains('dark')).toBe(true);
	});
});
