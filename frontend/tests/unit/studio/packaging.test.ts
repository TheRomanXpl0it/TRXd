import { describe, expect, it } from 'vitest';
import { normalizeSiteContent } from '$lib/site-content';
import { createBrandingFiles, importBranding } from '../../../studio/packaging';
import { createZip } from '../../../studio/zip';

const html =
	'<!-- app-title:start --><title>Original</title><!-- app-title:end -->' +
	'<script src="/theme.js"></script><script src="/_app/hash.js"></script>';
const logo =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const profile = normalizeSiteContent({
	brand: { browserTitle: 'A & B <$&>', logo, favicon: logo },
	home: { template: 'banner', artwork: logo, sponsors: [{ name: 'Sponsor', logo }] },
	theme: { primary: '#e24b94', radius: 0 }
});
const encode = (value: string) => new TextEncoder().encode(value);

describe('Studio deployment', () => {
	it('keeps the theme preload and blocking script on a single URL across exports', () => {
		const preload = '<link rel="preload" href="/theme.js" as="script" />';
		let source = preload + html;
		for (let i = 0; i < 2; i++) {
			source = String(createBrandingFiles(profile, source, '')['index.html']);
			const urls = source.match(/\/theme\.js\?v=[a-f0-9-]+/g);
			expect(urls).toHaveLength(2);
			expect(urls?.[0]).toBe(urls?.[1]);
		}
	});

	it('keeps training mode and hidden event settings in both parts of the branding ZIP', () => {
		const training = normalizeSiteContent({
			features: { trainingMode: true },
			training: { topics: 'Forensics', format: 'Guided labs' },
			home: { eventDurationValue: '72 hours' }
		});
		const files = createBrandingFiles(training, html, '');
		expect(files['theme.js']).toContain('"trainingMode":true');
		expect(files['theme.js']).not.toContain('Guided labs');
		expect(files['site-content.json']).not.toContain('"training":');
		expect(importBranding(createZip(files))).toEqual(training);
	});

	it('escapes the title, preserves build references and delivers colors in the existing script', () => {
		const output = createBrandingFiles(profile, html, '// saved mode');
		expect(output['index.html']).toContain('<title>A &amp; B &lt;$&amp;&gt;</title>');
		expect(output['index.html']).toContain('/_app/hash.js');
		expect(output['index.html']).toMatch(/theme\.js\?v=[a-f0-9-]+/);
		expect(output['theme.js']).toContain('// saved mode');
		expect(output['theme.js']).toContain('--brand-primary');
		expect(output['theme.js']).toContain('"--brand-radius":"0px"');
		expect(output['theme.js']).not.toContain('base64');
		expect(output['theme.js']).not.toContain('<$&>');
		expect(output['site-content.json']).not.toContain('base64');
		expect(Object.keys(output).filter((key) => key.startsWith('branding/'))).toHaveLength(4);
		expect(profile.brand.logo).toBe(logo);
	});
	it('round-trips an archive as data and replaces previous build files', () => {
		const files = createBrandingFiles(profile, html, '');
		files['theme.js'] = 'old script';
		files['index.html'] = 'old page';
		const imported = importBranding(createZip(files));
		expect(imported).toEqual(profile);
		const exported = createBrandingFiles(imported, html, '');
		expect(exported['theme.js']).not.toContain('old script');
		expect(exported['index.html']).not.toContain('old page');
		expect(importBranding(encode(JSON.stringify(profile)))).toEqual(imported);
	});

	it('preserves every byte across image chunks, including zeros and high bytes', () => {
		const octets = Array.from({ length: 256 }, (_, i) => String.fromCharCode(i)).join('');
		const binary = 'GIF89a' + octets.repeat(32);
		const image = 'data:image/gif;base64,' + btoa(binary);
		const input = normalizeSiteContent({ brand: { logo: image } });
		const files = createBrandingFiles(input, html, '');
		const name = Object.keys(files).find((key) => key.startsWith('branding/logo-'))!;
		expect(files[name]).toBeInstanceOf(Uint8Array);
		expect(String.fromCharCode(...(files[name] as Uint8Array))).toBe(binary);
		expect(importBranding(createZip(files))).toEqual(input);
		expect(input.brand.logo).toBe(image);
	});

	it('still rejects malformed profile images and ZIP entries with incorrect headers', () => {
		const invalid = { ...profile, brand: { ...profile.brand, logo: logo.slice(0, -1) + '!' } };
		const error = /Upload a supported image or use a local path for logo/;
		expect(() => importBranding(encode(JSON.stringify(invalid)))).toThrow(error);
		expect(() => createBrandingFiles(invalid, html, '')).toThrow(error);
		const files = createBrandingFiles(profile, html, '');
		const name = Object.keys(files).find((key) => key.startsWith('branding/logo-'))!;
		files[name] = encode('Invalid PNG header');
		expect(() => importBranding(createZip(files))).toThrow(error);
	});

	it('reports missing assets before generating an incomplete export', () => {
		const files = createBrandingFiles(profile, html, '');
		const json = files['site-content.json'] as string;
		expect(() => importBranding(encode(json))).toThrow(/original ZIP/);
		expect(() => importBranding(createZip({ 'site-content.json': json }))).toThrow(/missing/);
		expect(() => importBranding(createZip({ 'index.html': html }))).toThrow(/branding ZIP/);
		expect(() => createBrandingFiles(profile, '<title>Missing markers</title>', '')).toThrow(
			/markers/
		);
	});
});
