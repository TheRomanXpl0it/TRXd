import {
	normalizeSiteContent,
	siteContentDefaults,
	type SiteContent
} from '../src/lib/site-content';

export type Draft = {
	id: string;
	name: string;
	content: SiteContent;
	updated: number;
};

export const sceneLimit = 262144;
export const imageSizeLimit = 5 * 1024 * 1024;
const combinedImageLimit = 24 * 1024 * 1024;
const itemDefaults = {
	sponsors: { name: '', url: '', logo: '', description: '' },
	prizes: { amount: '', label: '', desc: '' }
};

function localUrl(value: string) {
	return /^\/(?!\/)/.test(value) && !/[\s\\]/.test(value);
}

function webUrl(value: string) {
	if (!/^https?:\/\//i.test(value) || /[\s\\]/.test(value)) return false;
	try {
		const url = new URL(value);
		return !url.username && !url.password;
	} catch {
		return false;
	}
}

// Verify the image header without decoding a full upload on every edit.
function imageBytes(value: string): number | null {
	if (localUrl(value) && value.length <= 2048) return 0;
	const prefix = /^data:image\/([\w.-]+);base64,/.exec(value);
	if (!prefix) return null;
	const body = value.slice(prefix[0].length);
	const bytes = (body.length / 4) * 3 - (body.endsWith('==') ? 2 : body.endsWith('=') ? 1 : 0);
	if (bytes > imageSizeLimit) return bytes;
	if (body.length % 4 || !/^[a-zA-Z0-9+/]+={0,2}$/.test(body)) return null;
	const header = atob(body.slice(0, 16));
	switch (prefix[1]) {
		case 'png':
			return header.startsWith('\x89PNG\r\n\x1a\n') ? bytes : null;
		case 'jpeg':
			return header.startsWith('\xff\xd8\xff') ? bytes : null;
		case 'webp':
			return header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP' ? bytes : null;
		case 'gif':
			return /^GIF8[79]a/.test(header) ? bytes : null;
		case 'x-icon':
		case 'vnd.microsoft.icon':
			return header.startsWith('\x00\x00\x01\x00') ? bytes : null;
		default:
			return null;
	}
}

function fieldError(
	key: string,
	value: string,
	label: string,
	training: boolean
): string | undefined {
	if (key === 'sceneSvg') {
		if (value.length > sceneLimit) return 'Limit the scene SVG to 262,144 characters.';
		if (value && (!/<svg[\s>]/.test(value) || /<!DOCTYPE|<!ENTITY/i.test(value)))
			return 'Use a standalone SVG for the homepage scene.';
		return;
	}
	if (key === 'rulesMarkdown') {
		if (value.length > 131072) return 'Limit the rules to 131,072 characters.';
		return;
	}
	if (value.length > 4096) return `Limit ${label} to 4,096 characters.`;
	if (key === 'shortName' && !value.trim())
		return training ? 'Enter a platform name.' : 'Enter an event name.';
	if (key === 'browserTitle' && !value.trim()) return 'Enter a browser title.';
	if (key === 'font' && !['system', 'mono', 'serif'].includes(value)) return 'Choose a font.';
	if (key === 'template' && !['rome', 'minimal', 'terminal', 'banner'].includes(value))
		return 'Choose a supported homepage template.';
	if ((key === 'primary' || key === 'secondary') && !/^#[\da-f]{6}$/i.test(value))
		return `Use a six-digit hex value for the ${key} color.`;
	if (!value) return;
	if (key === 'supportEmail' && !/^[^\s@?#&%]+@[^\s@?#&%]+\.[^\s@?#&%]+$/.test(value))
		return 'Enter a valid support email or leave it empty.';
	if (key === 'discordUrl' && (!value.startsWith('https://') || !webUrl(value)))
		return 'Use an HTTPS link for Discord.';
	if (key === 'url' || key === 'discordUrl' || key.endsWith('Href')) {
		if (value.length > 2048) return `Limit ${label} to 2,048 characters.`;
		if (!localUrl(value) && !webUrl(value))
			return `For ${label}, use a path starting with / or a full HTTP or HTTPS link.`;
	}
}

// Validate the original values before normalization can silently replace typos
// or invalid types with defaults. Missing fields are valid for older profiles.
function inspectProfile(input: unknown): string[] {
	const errors: string[] = [];
	const training = (input as Partial<SiteContent> | null)?.features?.trainingMode === true;
	let imageTotal = 0;
	function inspect(data: unknown, defaults: object, section: string) {
		if (!data || typeof data !== 'object' || Array.isArray(data)) {
			errors.push(`Expected an object for ${section || 'the event profile'}.`);
			return;
		}
		for (const [key, value] of Object.entries(data)) {
			const field = section ? `${section}.${key}` : key;
			const legacy = section === 'home' && /^prize[1-3](Amount|Label|Desc)$/.test(key);
			if (!legacy && !Object.hasOwn(defaults, key)) {
				errors.push(`Unknown profile field "${field}".`);
				continue;
			}
			const fallback = legacy ? '' : (defaults as Record<string, unknown>)[key];
			if (Array.isArray(fallback)) {
				if (!Array.isArray(value) || value.length > 100) {
					errors.push(`Use a list of up to 100 ${key}.`);
					continue;
				}
				const item = key === 'sponsors' ? itemDefaults.sponsors : itemDefaults.prizes;
				value.forEach((row, i) => inspect(row, item, `${key.slice(0, -1)} ${i + 1}`));
			} else if (fallback && typeof fallback === 'object') {
				inspect(value, fallback, field);
			} else if (typeof value !== typeof fallback) {
				errors.push(`Expected a ${typeof fallback} for ${field}.`);
			} else if (typeof value === 'number') {
				if (!Number.isFinite(value) || value < 0 || value > 32)
					errors.push('Choose a corner radius from 0 to 32 pixels.');
			} else if (typeof value === 'string') {
				const name = key
					.replace('CtaHref', 'ButtonLink')
					.replace(/([A-Z])/g, ' $1')
					.toLowerCase();
				const label = section.includes(' ') ? `${section} ${name}` : name;
				if (key === 'logo' || key === 'favicon' || key === 'artwork') {
					if (!value) continue;
					const size = imageBytes(value);
					if (size === null)
						errors.push(`Upload a supported image or use a local path for ${label}.`);
					else if (size > imageSizeLimit) errors.push(`Use an image up to 5 MiB for ${label}.`);
					else imageTotal += size;
				} else {
					const message = fieldError(key, value, label, training);
					if (message) errors.push(message);
				}
			}
		}
	}
	// Older training profiles can still be imported. Normalization discards the retired fields.
	inspect(input, { ...siteContentDefaults, training: { topics: '', level: '', format: '' } }, '');
	if (imageTotal > combinedImageLimit)
		errors.push('Keep all uploaded images under 24 MiB combined.');
	return errors;
}

export function readProfile(input: unknown): SiteContent {
	if (typeof input === 'string') {
		try {
			input = JSON.parse(input);
		} catch {
			throw new Error('Choose a valid event profile JSON file.');
		}
	}
	const [error] = inspectProfile(input);
	if (error) throw new Error(error);
	if (!input || !Object.keys(input).length) throw new Error('The event profile is empty.');
	return normalizeSiteContent(input);
}

export function validateProfile(content: SiteContent): string[] {
	return inspectProfile(content);
}

// Save unmodified drafts, including incomplete edits. A successful request can
// still roll back if storage is full, so resolve only once the transaction commits.
async function drafts<T>(
	mode: IDBTransactionMode,
	action: (store: IDBObjectStore) => IDBRequest<T>
) {
	if (typeof indexedDB === 'undefined') throw new Error('Local draft storage is unavailable.');
	const db = await new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open('trxd-studio', 1);
		request.onupgradeneeded = () => request.result.createObjectStore('drafts', { keyPath: 'id' });
		request.onerror = () => reject(request.error);
		request.onsuccess = () => resolve(request.result);
	});
	try {
		return await new Promise<T>((resolve, reject) => {
			const tx = db.transaction('drafts', mode);
			const request = action(tx.objectStore('drafts'));
			tx.oncomplete = () => resolve(request.result);
			tx.onabort = () => reject(tx.error ?? new Error('Local draft storage is unavailable.'));
		});
	} finally {
		db.close();
	}
}

export async function listDrafts(): Promise<Draft[]> {
	const saved: Draft[] = await drafts('readonly', (store) => store.getAll());
	// Fill the fields missing in pre-training drafts without normalizing away
	// partial edits such as a prize or sponsor that someone just added.
	for (const { content } of saved) {
		content.features.trainingMode ??= false;
		content.home.sceneSvg ??= '';
		if ('training' in content) delete content.training;
	}
	return saved.sort((a, b) => b.updated - a.updated);
}

export async function saveDraft(draft: Draft): Promise<void> {
	await drafts('readwrite', (store) => store.put(draft));
}

export async function deleteDraft(id: string): Promise<void> {
	await drafts('readwrite', (store) => store.delete(id));
}
