import { describe, expect, it, vi } from 'vitest';
import original from '../../../static/site-content.json';
import { defaultTheme } from '../../../src/lib/branding';
import { listDrafts, readProfile, validateProfile } from '../../../studio/profiles';

const pixel = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';

describe('Studio event profiles', () => {
	it('keeps old events intact and drops retired metadata when importing a training profile', () => {
		const profile = readProfile({ home: { eventDurationValue: '72 hours' } });
		expect(profile.features.trainingMode).toBe(false);
		profile.features.trainingMode = true;
		const legacy = {
			...profile,
			training: { topics: 'Web', level: 'Beginner', format: 'Self-paced' }
		};
		expect(readProfile(JSON.stringify(legacy))).toEqual(profile);
		expect(profile).not.toHaveProperty('training');
		profile.brand.shortName = '';
		expect(validateProfile(profile)).toContain('Enter a platform name.');
	});

	it('accepts a legacy site-content.json and fills the new fields', () => {
		const profile = readProfile(JSON.stringify(original));
		expect(profile.brand.shortName).toBe(original.brand.shortName);
		expect(profile.home.template).toBe('rome');
		expect(profile.brand.logo).toBe('/trx.svg');
		expect(profile.brand.favicon).toBe('/favicon.ico');
		expect(profile.theme).toEqual(defaultTheme);
		expect(validateProfile(profile)).toEqual([]);
	});

	it('round trips a custom profile with a mix of uploaded and local images', () => {
		const profile = readProfile({
			theme: { font: 'mono', primary: '#44c1f3', radius: 0 },
			brand: { logo: pixel, discordUrl: 'https://discord.gg/example' },
			home: {
				template: 'banner',
				artwork: pixel,
				primaryCtaHref: '/challenges?category=Web',
				sponsors: [{ name: 'Acme', url: 'https://example.org/', logo: '/sponsors/acme.svg' }],
				prize1Label: 'First place',
				prize1Amount: '100'
			}
		});
		expect(profile.theme.radius).toBe(0);
		expect(profile.home.artwork).toBe(pixel);
		expect(profile.home.prizes).toEqual([{ amount: '100', label: 'First place', desc: '' }]);
		expect(readProfile(JSON.stringify(profile))).toEqual(profile);
	});

	it.each([
		'not JSON',
		'{}',
		'{"__proto__":{}}',
		null,
		[],
		{ brand: false },
		{ brand: { unknown: '' } },
		{ home: { sponsors: [null] } },
		{ home: { prizes: [{ amount: 100 }] } },
		{ home: { template: 'unknown' } },
		{ home: { rulesMarkdown: 'a'.repeat(131073) } },
		{ home: { sponsors: Array(101).fill({}) } },
		{ theme: { primary: '#123' } },
		{ theme: { radius: -1 } },
		{ theme: { radius: Number.NaN } },
		{ theme: { font: 'unavailable' } },
		{ features: { hideCountdown: 'false' } },
		{ features: { trainingMode: 'false' } },
		{ training: { topics: ['Web'] } }
	])('rejects malformed or oversized input case %# before applying defaults', (input) => {
		expect(() => readProfile(input)).toThrow();
	});

	it.each([
		{ home: { primaryCtaHref: '//external.example' } },
		{ home: { secondaryCtaHref: 'file:///local' } },
		{ home: { sponsors: [{ url: 'javascript:void(0)' }] } },
		{ home: { artwork: 'https://example.org/hero.png' } },
		{ brand: { logo: 'data:image/svg+xml;base64,PHN2Zy8+' } },
		{ brand: { favicon: 'data:image/png;base64,PHN2Zy8+' } },
		{ brand: { logo: 'data:image/jpeg;base64,broken' } },
		{ brand: { discordUrl: '/contact' } }
	])('rejects unsupported image and link formats case %#', (input) => {
		expect(() => readProfile(input)).toThrow();
	});

	it('reports multiple export problems while retaining incomplete edits', () => {
		const content = readProfile(original);
		content.brand.shortName = '  ';
		content.auth.supportEmail = 'invalid';
		const errors = validateProfile(content);
		expect(errors).toContainEqual(expect.stringContaining('event name'));
		expect(errors).toContainEqual(expect.stringContaining('support email'));
		expect(content.brand.shortName).toBe('  ');
	});

	it('lets the editor handle browsers without local draft storage', async () => {
		vi.stubGlobal('indexedDB', undefined);
		try {
			await expect(listDrafts()).rejects.toThrow('Local draft storage is unavailable');
		} finally {
			vi.unstubAllGlobals();
		}
	});
});
