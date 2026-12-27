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

// Studio assigns its configuration at the end of this script.
queueMicrotask(() => {
	const hints = document.querySelector('meta[name="trxd-hints-v2"]');
	if (!hints) return;
	hints.remove();
	let files;
	try {
		files = JSON.parse(hints.content);
	} catch {
		return;
	}
	const home = window.__TRXD_CONFIG__?.features?.noLandingPage ?? files.noLandingPage;
	const route =
		location.pathname === '/' && home
			? '/home'
			: location.pathname.replace(/^\/(account|team)\/\d+$/, '/$1');
	for (const index of files.routes[route] ?? []) {
		const file = files.assets[index];
		const link = document.createElement('link');
		const css = file.endsWith('.css');
		link.rel = css ? 'preload' : 'modulepreload';
		link.as = css ? 'style' : 'script';
		link.crossOrigin = '';
		link.href = '/' + file;
		document.head.append(link);
	}
});
