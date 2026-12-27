import { goto } from '$app/navigation';

export function pageFromUrl(url: URL): number {
	const value = Number(url.searchParams.get('page'));
	return Number.isSafeInteger(value) && value > 0 ? value : 1;
}

export async function goToPage(url: URL, page: number) {
	const next = new URL(url);
	if (page > 1) next.searchParams.set('page', String(page));
	else next.searchParams.delete('page');
	if (url.href === next.href) return false;

	await goto(`${next.pathname}${next.search}${next.hash}`, {
		replaceState: true,
		noScroll: true,
		keepFocus: true
	});
	return true;
}

export function scrollToTable(tableId: string, focus = false) {
	const container = document.getElementById(tableId);
	if (focus) {
		const table = container?.querySelector('table');
		table?.focus({ preventScroll: true });
		table?.scrollIntoView({ behavior: 'instant', block: 'start' });
		return;
	}
	container?.scrollIntoView({
		behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
		block: 'start'
	});
}
