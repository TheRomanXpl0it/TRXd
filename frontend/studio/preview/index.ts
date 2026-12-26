import '../../src/App.css';
import { mount } from 'svelte';
import { applyTheme } from '$lib/branding';
import { siteContent, type SiteContent } from '$lib/site-content';
import { authState } from '$lib/stores/auth';
import { hour } from '$lib/utils/score-history';
import Preview from './Preview.svelte';
import { started } from './api';
import { goto, isPreviewPage, setPage, type PreviewPage } from './router';
import type { Section } from '../Inspector.svelte';
import { previewImages } from '../images';

type RenderMessage = {
	type: 'trxd-studio:render';
	content: SiteContent;
	mode: 'light' | 'dark';
	page: PreviewPage;
	section: Section;
};

authState.ready = true;
authState.userMode = false;
authState.startTime = new Date(started).toISOString();
authState.endTime = new Date(started + 48 * hour).toISOString();

let active: PreviewPage | undefined;
let appliedTheme: SiteContent['theme'] | undefined;
const receiveImages = previewImages('receive');
let focused: Section | undefined;
// Wait for the first item in an optional section before scrolling to it.
// Subsequent typing should preserve the editor's scroll position.
function showSection(section: Section) {
	if (focused === section) return;
	if (section === 'brand' || section === 'home') window.scrollTo(0, 0);
	if (['rules', 'details', 'prizes', 'sponsors'].includes(section)) {
		const target = document.getElementById(section);
		if (!target) return;
		// Keep the hero in view when the details already fit below it.
		target.scrollIntoView({ block: section === 'details' ? 'nearest' : 'center' });
	}
	focused = section;
}
window.addEventListener('message', (event: MessageEvent<RenderMessage>) => {
	if (event.source !== window.parent || event.data?.type !== 'trxd-studio:render') return;
	const { content, mode, page, section } = event.data;
	if (!content || !isPreviewPage(page)) return;
	const root = document.documentElement;
	root.classList.toggle('dark', mode === 'dark');
	if (root.style.colorScheme !== mode) root.style.colorScheme = mode;
	// Each message clones the theme. Text edits can leave inherited CSS variables untouched.
	const { theme } = content;
	if (
		!appliedTheme ||
		theme.primary !== appliedTheme.primary ||
		theme.secondary !== appliedTheme.secondary ||
		theme.font !== appliedTheme.font ||
		theme.radius !== appliedTheme.radius
	) {
		applyTheme(theme, root);
		appliedTheme = theme;
	}
	siteContent.set(receiveImages(content));

	if (active !== page) {
		focused = undefined;
		authState.user =
			page === 'challenges' ? { id: 1, name: 'Luna', role: 'Player', team_id: 3 } : null;
		setPage(page);
		if (!active) mount(Preview, { target: document.getElementById('preview')! });
		active = page;
		window.scrollTo(0, 0);
	}
	if (page === 'home' && focused !== section) requestAnimationFrame(() => showSection(section));
});

window.addEventListener('keydown', (event) => {
	if (event.key === 'Escape' && !event.defaultPrevented)
		window.parent.postMessage({ type: 'trxd-studio:escape' }, '*');
});

// Restrict navigation to the page selector, including clicks on nested SVGs.
function intercept(event: Event) {
	const target = event.target;
	if (!(target instanceof Element)) return;
	const link = target.closest('a');
	if (link) {
		event.preventDefault();
		if (event.type === 'click') void goto(link.getAttribute('href') ?? '');
	} else if (event.type === 'submit' || target.closest('[aria-label="Copy challenge link"]')) {
		event.preventDefault();
		event.stopImmediatePropagation();
	}
}

for (const type of ['click', 'auxclick', 'submit'])
	document.addEventListener(type, intercept, true);
window.parent.postMessage({ type: 'trxd-studio:ready' }, '*');
