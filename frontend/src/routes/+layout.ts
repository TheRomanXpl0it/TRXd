import { loadUser, authState } from '$lib/stores/auth';
import { siteContent } from '$lib/site-content';
import { userError } from '$lib/utils/errors';
import { challengeAccess } from '$lib/utils/roles';
import { browser } from '$app/environment';
import { queryClient } from '$lib/query-client';
import { get } from 'svelte/store';
import { redirect } from '@sveltejs/kit';

export const ssr = false; // Disable SSR since TRXd relies heavily on client-side state/API
export const prerender = false;

function infoError(error: unknown) {
	return userError(error, 'Retry to load your account and the event schedule.');
}

export async function load({ url }: { url: URL }) {
	// Alias / to /home if "No Landing Page" is enabled
	if (url.pathname === '/') {
		const $sc = get(siteContent);
		if ($sc.features.noLandingPage) {
			throw redirect(302, '/home');
		}
	}

	// These pages have public content that can render while the account loads.
	// A protected navigation still awaits the same in-flight request.
	if (url.pathname === '/' || url.pathname === '/home' || url.pathname === '/scoreboard') {
		return {
			publicInfo: loadUser(false).then(() => null, infoError)
		};
	}

	const openingBoard =
		browser &&
		!authState.ready &&
		url.pathname === '/challenges' &&
		location.pathname === '/challenges';
	try {
		await loadUser(false);
	} catch (error) {
		return { infoError: infoError(error) };
	}

	// Routes that are ONLY for guests (not logged in)
	const guestOnlyRoutes = ['/signIn', '/signUp', '/forgot', '/verify'];
	const isGuestOnlyRoute = guestOnlyRoutes.some((r) => url.pathname.startsWith(r));

	// Routes that are public for EVERYONE
	const publicRoutes = ['/teams', '/users', '/404', '/join'];
	const isPublicRoute =
		publicRoutes.some((r) => url.pathname.startsWith(r)) ||
		/^\/(team|account)\/\d+/.test(url.pathname);

	// Let /admin pass through so admin/+layout.svelte can render 404 directly without crashing root load
	if (
		!authState.user &&
		!isPublicRoute &&
		!isGuestOnlyRoute &&
		!url.pathname.startsWith('/admin')
	) {
		const destination = url.pathname + url.search;
		throw redirect(
			302,
			destination === '/challenges'
				? '/signIn'
				: '/signIn?redirect=' + encodeURIComponent(destination)
		);
	}

	if (authState.user && isGuestOnlyRoute) {
		throw redirect(302, '/challenges');
	}

	// Overlap the first authorized read with loading the board's JS and CSS.
	// Later navigations use the normal query cache, including on link hover.
	if (
		openingBoard &&
		navigator.onLine &&
		challengeAccess(authState, Date.now()).canViewChallenges
	) {
		void queryClient.prefetchQuery({
			queryKey: ['challenges'],
			queryFn: async () => (await import('$lib/challenges')).getChallenges()
		});
	}

	return {};
}
