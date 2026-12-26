<script lang="ts">
	import Skeleton from '$lib/components/ui/skeleton/decoration.svelte';

	type Cell =
		| 'id'
		| 'icon'
		| 'text'
		| 'detail'
		| 'avatar'
		| 'badge'
		| 'number'
		| 'action'
		| 'actions';
	type Layout =
		| 'plain'
		| 'directory'
		| 'users'
		| 'teams'
		| 'instances'
		| 'submissions'
		| 'challenges'
		| 'solves'
		| 'challenge-solves';
	let {
		label,
		columns,
		layout = 'plain',
		rows = 3,
		height = 'h-12'
	}: {
		label: string;
		columns: Cell[];
		layout?: Layout;
		rows?: number;
		height?: string;
	} = $props();

	const directory = $derived(layout === 'directory' || layout === 'solves');
	const compact = $derived(layout === 'challenge-solves');
	const admin = $derived(layout !== 'plain' && !directory && !compact);
	// Include row dividers in the space reserved for the mobile empty state.
	const adminHeight = $derived(
		layout === 'submissions'
			? '@max-3xl/admin:h-32'
			: layout === 'instances'
				? '@max-3xl/admin:h-30'
				: '@max-3xl/admin:h-23'
	);
	const cellVisibility = $derived(
		admin
			? '@max-3xl/admin:hidden'
			: directory
				? 'max-md:hidden'
				: compact
					? '@max-md/solves:hidden'
					: ''
	);
</script>

{#snippet status()}
	<span class="sr-only" role="status" aria-label={label}>{label}</span>
{/snippet}

{#snippet nameLines(index: number, detail: boolean)}
	<div class="min-w-0 flex-1 space-y-1.5">
		<Skeleton class="h-3 max-w-full {index % 2 ? 'w-24' : 'w-32'}" />
		{#if detail}
			<Skeleton class="h-2.5 w-16 max-w-full" />
		{/if}
	</div>
{/snippet}

{#each Array(rows) as _, i}
	<tr
		data-loading-row
		class={admin
			? i > 1
				? '@max-3xl/admin:hidden'
				: `@max-3xl/admin:block ${adminHeight}`
			: directory
				? 'max-md:block max-md:h-16'
				: compact
					? '@max-md/solves:block'
					: ''}
	>
		{#each columns as cell, j}
			<td class="px-2 align-middle {height} {cellVisibility}">
				{#if i === 0 && j === 0}{@render status()}{/if}
				{#if cell === 'avatar'}
					<div class="flex items-center gap-3">
						<Skeleton class="size-8 shrink-0 rounded-full" />
						{@render nameLines(i, false)}
					</div>
				{:else if cell === 'text' || cell === 'detail'}
					{@render nameLines(i, cell === 'detail')}
				{:else if cell === 'action' || cell === 'actions'}
					<div class="flex justify-end gap-3">
						{#if cell === 'actions'}<Skeleton class="size-4" />{/if}
						<Skeleton class="size-4" />
					</div>
				{:else if cell === 'badge'}
					<Skeleton class="h-5 w-14 max-w-full rounded-full" />
				{:else if cell === 'number'}
					<Skeleton class="ml-auto h-3 w-12 max-w-full" />
				{:else}
					<Skeleton class={cell === 'icon' ? 'size-4' : 'h-3 w-6 max-w-full'} />
				{/if}
			</td>
		{/each}
		{#if directory || compact}
			<td
				colspan={columns.length}
				class="flex h-16 items-center gap-3 px-2 {compact ? '@md/solves:hidden' : 'md:hidden'}"
			>
				{#if !i}{@render status()}{/if}
				{#if layout === 'directory'}<Skeleton class="size-8 shrink-0 rounded-full" />{/if}
				{#if compact}<Skeleton class="size-4" />{/if}
				{@render nameLines(i, true)}
				{#if !compact}<Skeleton class="h-3 w-14" />{/if}
			</td>
		{:else if admin}
			<td
				colspan={columns.length}
				class="block space-y-3 py-4 @3xl/admin:hidden {layout === 'challenges' ? 'px-4' : ''}"
			>
				{#if !i}{@render status()}{/if}
				<div class="flex items-center gap-3">
					{#if layout === 'challenges'}<Skeleton class="size-4" />{/if}
					{@render nameLines(i, true)}
					{#if layout === 'users' || layout === 'teams'}<Skeleton class="h-3 w-6" />{/if}
				</div>
				{#if layout === 'submissions'}
					<Skeleton class="h-6 w-full" />
				{:else if layout === 'instances'}
					<Skeleton class="h-4 w-2/3" />
				{/if}
				<div class="flex items-center gap-4">
					<Skeleton class="h-4 w-16 rounded-full" />
					<Skeleton class="ml-auto h-3 w-14" />
					<Skeleton class="size-5" />
				</div>
			</td>
		{/if}
	</tr>
{/each}
