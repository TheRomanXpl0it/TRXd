import { writable } from 'svelte/store';

const routes = {
	home: '/home',
	landing: '/',
	signIn: '/signIn',
	challenges: '/challenges',
	scoreboard: '/scoreboard'
};
export type PreviewPage = keyof typeof routes;

export function isPreviewPage(name: unknown): name is PreviewPage {
	return typeof name === 'string' && Object.hasOwn(routes, name);
}

// No SvelteKit router or player preferences are needed in the sandbox.
export const browser = false;
export const page = writable<{ name: PreviewPage; url: URL }>();

export function setPage(name: PreviewPage) {
	page.set({ name, url: new URL(routes[name], 'https://preview.invalid') });
}

export async function goto(target: URL | string) {
	const destination = typeof target === 'string' ? target.split(/[?#]/)[0] : target.pathname;
	const name = Object.keys(routes).find((key) => isPreviewPage(key) && routes[key] === destination);
	if (name) window.parent.postMessage({ type: 'trxd-studio:navigate', page: name }, '*');
}
