// Apply the saved mode before the first paint, while the app is still loading.
(() => {
	let theme;
	try {
		theme = localStorage.getItem('mode-watcher-mode');
	} catch {
		// Storage may be disabled. Follow the system preference.
	}
	const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
	document.documentElement.classList.toggle(
		'dark',
		theme === 'dark' || (theme !== 'light' && systemDark)
	);
})();

// Warm only public scoreboard reads while the application modules load. Match
// getScoreboard() and api() so the browser can hand each response to fetch once.
if (location.pathname === '/scoreboard' && navigator.onLine) {
	const preload = (url) => {
		const link = document.createElement('link');
		link.rel = 'preload';
		link.as = 'fetch';
		link.crossOrigin = 'use-credentials';
		link.href = '/api/scoreboard' + url;
		document.head.append(link);
	};
	const requested = Number(new URLSearchParams(location.search).get('page'));
	const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
	const offset = page === 2 ? 0 : (page - 1) * 20;
	preload(`?offset=${offset}&limit=${page === 2 ? 40 : 20}`);
	preload('/graph');
	if (page > 2) preload('?offset=0&limit=1');
}
