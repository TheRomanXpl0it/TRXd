<script lang="ts">
	import { createViewport } from '$lib/utils/viewport.svelte';

	let { rows = [1, 2] }: { rows?: number[] } = $props();
	const createItem = createViewport();
</script>

<button>Before</button>
{#each rows as id (id)}
	{@const item = createItem()}
	<div {@attach item.observe} data-testid="row-{id}">
		{#if item.near}
			<button disabled>Disabled {id}</button>
			<button>First {id}</button>
			<a href="/challenges?id={id}">Last {id}</a>
			<button hidden>Hidden {id}</button>
		{:else}
			<button onfocus={item.reveal}>Preview {id}</button>
		{/if}
	</div>
{/each}
<button>After</button>
