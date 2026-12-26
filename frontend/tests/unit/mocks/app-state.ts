import { get } from 'svelte/store';
import { page as pageStore } from '$app/stores';

// Use the same initial URL and page data as the test router.
export const page = get(pageStore);
