<script module lang="ts">
	// Reuse the same Lucide drawings across admin rows without mounting a component per SVG path.
	// See static/licenses/lucide.txt. RowIcon tests check parity with the installed icons.
	const drawings = createDrawings();

	// Top-level snippets are hoisted by Svelte. Resolve them together once per module.
	function createDrawings() {
		return {
			eye,
			'eye-off': eyeOff,
			'circle-check': circleCheck,
			'circle-x': circleX,
			droplet,
			'clock-3': clock3,
			power,
			'trash-2': trash2,
			pencil,
			'external-link': externalLink,
			'key-round': keyRound,
			'user-round': userRound,
			'shield-check': shieldCheck
		};
	}
</script>

<script lang="ts">
	let { name, class: className }: { name: keyof typeof drawings; class?: string } = $props();
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	width="24"
	height="24"
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	class="lucide-icon lucide lucide-{name}{className ? ' ' + className : ''}"
	aria-hidden="true"
>
	{@render drawings[name]()}
</svg>

{#snippet eye()}
	<path
		d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"
	/>
	<circle cx="12" cy="12" r="3" />
{/snippet}

{#snippet eyeOff()}
	<path
		d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"
	/>
	<path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
	<path
		d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"
	/>
	<path d="m2 2 20 20" />
{/snippet}

{#snippet circleCheck()}
	<circle cx="12" cy="12" r="10" />
	<path d="m9 12 2 2 4-4" />
{/snippet}

{#snippet circleX()}
	<circle cx="12" cy="12" r="10" />
	<path d="m15 9-6 6" />
	<path d="m9 9 6 6" />
{/snippet}

{#snippet droplet()}
	<path
		d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"
	/>
{/snippet}

{#snippet clock3()}
	<circle cx="12" cy="12" r="10" />
	<path d="M12 6v6h4" />
{/snippet}

{#snippet power()}
	<path d="M12 2v10" />
	<path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
{/snippet}

{#snippet trash2()}
	<path d="M10 11v6" />
	<path d="M14 11v6" />
	<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
	<path d="M3 6h18" />
	<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
{/snippet}

{#snippet pencil()}
	<path
		d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"
	/>
	<path d="m15 5 4 4" />
{/snippet}

{#snippet externalLink()}
	<path d="M15 3h6v6" />
	<path d="M10 14 21 3" />
	<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
{/snippet}

{#snippet keyRound()}
	<path
		d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"
	/>
	<circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />
{/snippet}

{#snippet userRound()}
	<circle cx="12" cy="8" r="5" />
	<path d="M20 21a8 8 0 0 0-16 0" />
{/snippet}

{#snippet shieldCheck()}
	<path
		d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"
	/>
	<path d="m9 12 2 2 4-4" />
{/snippet}
