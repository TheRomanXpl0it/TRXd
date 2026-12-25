function inAppDestination(target: string | null, origin: string) {
	if (!target?.startsWith('/') || target.startsWith('//') || target.includes('\\')) return null;
	try {
		const resolved = new URL(target, origin);
		if (resolved.origin !== origin || resolved.pathname.startsWith('//')) return null;
		return resolved.pathname + resolved.search + resolved.hash;
	} catch {
		return null;
	}
}

// Keep the in-app destination when switching between guest pages, including team invitations.
export function accountLinks(url: URL, fallback?: string) {
	const redirect = inAppDestination(
		url.searchParams.get('redirect') ?? fallback ?? null,
		url.origin
	);
	const query = redirect ? '?redirect=' + encodeURIComponent(redirect) : '';
	return {
		redirect,
		signIn: '/signIn' + query,
		signUp: '/signUp' + query,
		forgot: '/forgot' + query,
		verify: '/verify' + query
	};
}
