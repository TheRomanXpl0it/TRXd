import { get } from 'svelte/store';
import { siteContent, type SiteContent } from '../src/lib/site-content';
import { defaultTheme } from '../src/lib/branding';
import { imageSizeLimit } from './profiles';
import { visitImages } from './images';

const embedded = document.getElementById('embedded')!;
export const assets: Record<'indexHtml' | 'themeSource' | 'preview' | 'logo' | 'favicon', string> =
	JSON.parse(embedded.textContent!);
// The offline preview and branding exports reuse the parsed assets.
embedded.remove();
export const defaults = get(siteContent);
export const palettes = [
	{ preset: 'TRX', primary: defaultTheme.primary, secondary: defaultTheme.secondary },
	{ preset: 'Arctic', primary: '#2584ed', secondary: '#00bcd4' },
	{ preset: 'Midnight', primary: '#8854ed', secondary: '#da52d5' },
	{ preset: 'Orchid', primary: '#e24b94', secondary: '#fa8463' },
	{ preset: 'Ember', primary: '#f26634', secondary: '#f1ba2c' },
	{ preset: 'Terminal', primary: '#39b967', secondary: '#9ace3f' },
	{ preset: 'Graphite', primary: '#656877', secondary: '#949aaf' }
];

export type Page = 'home' | 'landing' | 'signIn' | 'challenges' | 'scoreboard';
export const pages: Record<Page, string> = {
	home: 'Homepage',
	landing: 'Landing page',
	signIn: 'Sign in',
	challenges: 'Challenges',
	scoreboard: 'Scoreboard'
};

export function localAsset(url: string) {
	if (url === '/trx.svg') return assets.logo;
	if (url === '/favicon.ico') return assets.favicon;
	return url.startsWith('data:image/') ? url : '';
}

// The caller passes a fresh snapshot. postMessage will clone it for the preview.
export function previewContent(config: SiteContent) {
	visitImages(config, localAsset);
	return config;
}

export function rename(event: SiteContent, name: string) {
	const previous = event.brand.shortName;
	if (previous === event.brand.browserTitle) event.brand.browserTitle = name;
	if (previous === event.home.heroTitle) event.home.heroTitle = name;
	event.brand.shortName = name;
}

export function newProfile(name: string, trainingMode: boolean) {
	const event = structuredClone(defaults);
	event.features.trainingMode = trainingMode;
	Object.assign(event.brand, {
		shortName: name,
		browserTitle: name,
		logoAlt: name + ' logo',
		heroSubtitle: '',
		footerText: name,
		discordUrl: ''
	});
	Object.assign(event.home, {
		template: 'minimal',
		artwork: '',
		sceneSvg: '',
		heroTitle: name,
		heroDescription: '',
		rulesTitle: '',
		rulesMarkdown: '',
		sponsorsTitle: '',
		prizes: [],
		sponsors: [],
		eventTimelineLabel: '',
		eventTimelineValue: '',
		eventDurationValue: '',
		eventDurationLabel: ''
	});
	event.settings.appearanceDescription = 'Choose how the platform looks for you.';
	event.auth.supportEmail = '';
	if (trainingMode) {
		event.home.eventFormatValue = '';
		event.home.eventFormatLabel = '';
		event.home.primaryCtaHref = '/challenges';
		event.home.primaryCtaLabel = 'Play';
		event.auth.signUpDescription = 'Create an account to track your progress.';
	}
	event.challenges.flagPlaceholder = 'CTF{...}';
	return event;
}

export function download(data: BlobPart, type: string, name: string) {
	const href = URL.createObjectURL(new Blob([data], { type }));
	const a = document.createElement('a');
	a.href = href;
	a.download = name;
	a.click();
	setTimeout(() => URL.revokeObjectURL(href), 30000);
}

export async function uploadImage(file: File, max: number) {
	if (file.size > imageSizeLimit) throw new Error('Choose an image smaller than 5 MiB.');
	const url = URL.createObjectURL(file);
	try {
		const img = new Image();
		img.src = url;
		await img.decode().catch(() => {
			throw new Error('Choose a supported image file.');
		});
		// Rasterize SVGs and downscale large images locally. No user markup enters the document.
		const scale = Math.min(
			max / Math.max(img.naturalWidth, img.naturalHeight),
			file.type === 'image/svg+xml' ? Infinity : 1
		);
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
		canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
		const ctx = canvas.getContext('2d');
		if (!ctx) throw new Error('Your browser could not convert this image.');
		ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
		const data = canvas.toDataURL(max > 1024 ? 'image/webp' : 'image/png', 0.92);
		if (data.length > (imageSizeLimit * 4) / 3)
			throw new Error('This image is too large after conversion. Please use a smaller one.');
		return data;
	} finally {
		URL.revokeObjectURL(url);
	}
}
