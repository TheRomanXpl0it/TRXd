import { fromStore } from 'svelte/store';
import { page as route } from './router';

// SvelteKit exposes the same URL through both $app/state and $app/stores.
const current = fromStore(route);
export const page = {
	get url() {
		return current.current.url;
	}
};
