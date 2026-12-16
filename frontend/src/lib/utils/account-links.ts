// Keep the in-app destination when switching between guest pages, including team invitations.
export function accountLinks(url: URL) {
	const target = url.searchParams.get('redirect');
	const redirect =
		target?.startsWith('/') && !target.startsWith('//') && !target.startsWith('/\\')
			? target
			: null;
	const query = redirect ? '?redirect=' + encodeURIComponent(redirect) : '';
	return {
		redirect,
		signIn: '/signIn' + query,
		signUp: '/signUp' + query,
		forgot: '/forgot' + query,
		verify: '/verify' + query
	};
}
