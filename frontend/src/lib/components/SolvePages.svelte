<script lang="ts" generics="T">
	import { tick, type Snippet } from 'svelte';
	import { ChevronLeft, ChevronRight } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';

	let {
		solves,
		selectedPage = $bindable(1),
		profile = false,
		failure,
		children
	}: {
		solves: T[];
		selectedPage?: number;
		profile?: boolean;
		failure?: Snippet;
		children: Snippet<[T[], number]>;
	} = $props();

	const pageSize = 20;
	let start: HTMLDivElement;
	const pageCount = $derived(Math.ceil(solves.length / pageSize));
	const page = $derived(Math.min(selectedPage, Math.max(1, pageCount)));
	const offset = $derived((page - 1) * pageSize);
	const visible = $derived(solves.slice(offset, offset + pageSize));

	async function changePage(next: number) {
		if (next < 1 || next > pageCount) return;
		selectedPage = next;
		await tick();
		start?.scrollIntoView?.({ block: 'nearest' });
	}
</script>

<div bind:this={start} class:scroll-mt-20={profile}></div>
<div
	class="sticky z-10 empty:hidden {profile
		? 'top-(--navbar-height) bg-card'
		: 'top-0 bg-background'}"
>
	{@render failure?.()}
	{#if pageCount > 1}
		<nav aria-label="Solve pages" class="flex items-center justify-center gap-2 border-b py-2">
			<Button
				variant="outline"
				size="icon"
				aria-label="Previous solves"
				aria-disabled={page === 1}
				onclick={() => changePage(page - 1)}><ChevronLeft /></Button
			>
			<select
				class="h-9 min-w-0 rounded-md border bg-background px-2 text-sm tabular-nums"
				aria-label="Solve range"
				value={page}
				onchange={(event) => changePage(Number(event.currentTarget.value))}
			>
				{#each Array(pageCount) as _, i}
					<option value={i + 1}>
						{i * pageSize + 1} to {Math.min((i + 1) * pageSize, solves.length)} of {solves.length}
					</option>
				{/each}
			</select>
			<Button
				variant="outline"
				size="icon"
				aria-label="Next solves"
				aria-disabled={page === pageCount}
				onclick={() => changePage(page + 1)}><ChevronRight /></Button
			>
			<span class="sr-only" aria-live="polite">Page {page} of {pageCount}</span>
		</nav>
	{/if}
</div>
{@render children(visible, offset)}
