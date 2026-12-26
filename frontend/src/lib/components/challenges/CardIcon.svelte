<script lang="ts">
	// Fixed Lucide shapes keep the grid from mounting a dynamic component for each path.
	// See static/licenses/lucide.txt. The card tests compare these with the installed icons.
	let {
		name,
		class: className,
		fill = 'none'
	}: {
		name: 'bookmark' | 'flag' | 'circle-check' | 'users-round' | 'droplet';
		class: string;
		fill?: 'none' | 'currentColor';
	} = $props();
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	width="24"
	height="24"
	viewBox="0 0 24 24"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	{fill}
	class="lucide-icon lucide lucide-{name} {className}"
	aria-hidden="true"
>
	{#if name === 'flag'}
		<path
			d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"
		/>
	{:else if name === 'users-round'}
		<path d="M18 21a8 8 0 0 0-16 0" />
		<circle cx="10" cy="8" r="5" />
		<path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3" />
	{:else if name === 'bookmark'}
		<path
			d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"
		/>
	{:else if name === 'circle-check'}
		<circle cx="12" cy="12" r="10" />
		<path d="m9 12 2 2 4-4" />
	{:else}
		<path
			d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"
		/>
	{/if}
</svg>
