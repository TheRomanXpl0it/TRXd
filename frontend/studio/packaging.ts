import type { SiteContent } from '../src/lib/site-content';
import { defaultTheme, themeVariables } from '../src/lib/branding';
import { readProfile, validateProfile } from './profiles';
import { readZip } from './zip';
import { visitImages } from './images';

export const mimeTypes: Record<string, string> = {
	png: 'image/png',
	jpg: 'image/jpeg',
	webp: 'image/webp',
	gif: 'image/gif',
	ico: 'image/x-icon'
};

function encode(bytes: Uint8Array) {
	let s = '';
	for (let i = 0; i < bytes.length; i += 8192)
		s += String.fromCharCode(...bytes.subarray(i, i + 8192));
	return btoa(s);
}

function decodeImage(base64: string) {
	// Writing into a sized buffer avoids collecting a character list for every upload.
	const binary = atob(base64);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

// Import data only. Never reuse JavaScript or HTML from another deployment.
export function importBranding(bytes: Uint8Array): SiteContent {
	const decode = new TextDecoder('utf-8', { fatal: true });
	if (bytes[0] !== 80 || bytes[1] !== 75) {
		const profile = readProfile(decode.decode(bytes));
		visitImages(profile, (url) => {
			if (url.startsWith('/branding/'))
				throw new Error(
					'This file needs its branding images. Import the original ZIP or a portable profile JSON.'
				);
			return url;
		});
		return profile;
	}
	const files = readZip(bytes);
	if (!files['site-content.json'])
		throw new Error('Choose a branding ZIP exported by TRXd Studio.');
	const profile = readProfile(decode.decode(files['site-content.json']));
	visitImages(profile, (url) => {
		if (!url.startsWith('/branding/')) return url;
		const file = files[url.slice(1)];
		const mime = mimeTypes[url.split('.').pop() || ''];
		if (!file || !mime)
			throw new Error('The branding archive is missing a supported image: ' + url);
		return 'data:' + mime + ';base64,' + encode(file);
	});
	return readProfile(profile);
}

export function createBrandingFiles(
	content: SiteContent,
	indexHtml: string,
	themeSource: string
): Record<string, string | Uint8Array> {
	const errors = validateProfile(content);
	if (errors.length) throw new Error(errors[0]);
	const result: Record<string, string | Uint8Array> = {};
	const config = structuredClone(content);
	const version = crypto.randomUUID().slice(0, 12);
	visitImages(config, (url, key) => {
		if (!url.startsWith('data:')) return url;
		const mime = url.slice(5, url.indexOf(';')).replace('image/vnd.microsoft.icon', 'image/x-icon');
		const ext = Object.keys(mimeTypes).find((e) => mimeTypes[e] === mime);
		if (!ext) throw new Error('Unsupported image for ' + key);
		const name = 'branding/' + key + '-' + version + '.' + ext;
		result[name] = decodeImage(url.slice(url.indexOf(',') + 1));
		return '/' + name;
	});

	const title = config.brand.browserTitle
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;');
	const titleBlock = /<!-- app-title:start -->[\s\S]*?<!-- app-title:end -->/;
	const themeTag = /<script src="\/theme\.js(?:\?[^"]*)?"><\/script>/;
	const themePreload = /<link rel="preload" href="\/theme\.js(?:\?[^"]*)?"/;
	const themeUrl = '/theme.js?v=' + version;
	if (!titleBlock.test(indexHtml) || !themeTag.test(indexHtml))
		throw new Error('The TRXd build needs its original title and theme markers.');
	result['index.html'] = indexHtml
		.replace(
			titleBlock,
			() => '<!-- app-title:start -->\n\t\t<title>' + title + '</title>\n\t\t<!-- app-title:end -->'
		)
		.replace(themePreload, '<link rel="preload" href="' + themeUrl + '"')
		.replace(themeTag, '<script src="' + themeUrl + '"></script>');
	result['site-content.json'] = JSON.stringify(config, null, 2) + '\n';
	const custom =
		config.theme.primary !== defaultTheme.primary ||
		config.theme.secondary !== defaultTheme.secondary;
	// Set design variables in the existing blocking script before the first paint.
	result['theme.js'] =
		themeSource +
		'\n;window.__TRXD_CONFIG__=' +
		JSON.stringify(config).replaceAll('<', '\\u003c') +
		';\n' +
		'document.title=window.__TRXD_CONFIG__.brand.browserTitle;\n' +
		'document.documentElement.toggleAttribute("data-brand-colors",' +
		custom +
		');\n' +
		'for (const [name,value] of Object.entries(' +
		JSON.stringify(themeVariables(config.theme)) +
		')) document.documentElement.style.setProperty(name,value);\n';
	return result;
}
