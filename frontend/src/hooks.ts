import type { Reroute } from '@sveltejs/kit';
import { get } from 'svelte/store';
import { siteContent } from '$lib/site-content';

// Resolve the right page before SvelteKit preloads its JS and CSS. The layout
// still handles the redirect to the canonical /home URL after loading the event.
export const reroute: Reroute = ({ url }) => {
	if (url.pathname === '/' && get(siteContent).features.noLandingPage) return '/home';
};
