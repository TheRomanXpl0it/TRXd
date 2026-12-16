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
