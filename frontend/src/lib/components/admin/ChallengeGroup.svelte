<script lang="ts">
	import { goto } from '$app/navigation';
	import { createViewport } from '$lib/utils/viewport.svelte';
	import { tick } from 'svelte';
	import { Eye, EyeOff, GripVertical, Joystick, Pencil, Trash2, UserRound } from '@lucide/svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Challenge } from '$lib/types';
	import type { ChallengeReorder } from '$lib/utils/challenge-order.svelte';
	import { uiStore } from '$lib/stores/ui.svelte';
	import { cn } from '$lib/utils.js';
	import AuthorTags from '$lib/components/challenges/AuthorTags.svelte';
	import CategoryHeading from '$lib/components/challenges/CategoryHeading.svelte';
	import { settingsSurface } from '$lib/components/settings/styles';
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Cell } from '$lib/components/ui/table';
	import AdminTable, { type AdminColumn } from './AdminTable.svelte';

	let {
		category,
		items,
		largeBoard,
		loading,
		disabled,
		selected,
		reorder,
		onselect,
		onaction
	}: {
		category: string;
		items: Challenge[];
		largeBoard: boolean;
		loading: boolean;
		disabled: boolean;
		selected: ReadonlySet<number>;
		reorder: ChallengeReorder;
		onselect: (id: number) => void;
		onaction: (action: 'visibility' | 'delete' | 'position', challenge: Challenge) => void;
	} = $props();

	const createItem = createViewport();
	const columns: AdminColumn[] = [
		{ label: 'Order', hideLabel: true, width: 'w-10', skeleton: 'icon' },
		{ label: 'Select', hideLabel: true, width: 'w-8', skeleton: 'icon' },
		{ label: 'ID', width: 'w-11', skeleton: 'id' },
		{ label: 'Name', skeleton: 'detail' },
		{ label: 'Tags', width: 'w-[13%]', skeleton: 'badge' },
		{ label: 'Author tags', width: 'w-[15%]', skeleton: 'badge' },
		{ label: 'Visible', width: 'w-16 text-center', skeleton: 'icon' },
		{ label: 'Points', width: 'w-16 text-right', skeleton: 'number' },
		{ label: 'Solves', width: 'w-16 text-right', skeleton: 'number' },
		{ label: 'Actions', width: 'w-21', skeleton: 'actions' }
	];

	const pending = $derived(loading && !items.length);
	const collapsed = $derived(!pending && uiStore.isAdminCategoryCollapsed(category));

	async function select(id: number) {
		onselect(id);
		if (!selected.has(id)) return;
		// Leave room for the sticky bulk actions without moving rows already in view.
		await tick();
		document.getElementById('challenge-row-' + id)?.scrollIntoView?.({ block: 'nearest' });
	}

	function rowProps(challenge: Challenge): HTMLAttributes<HTMLTableRowElement> {
		return {
			id: 'challenge-row-' + challenge.id,
			class: cn(
				'scroll-mb-20',
				selected.has(challenge.id) && 'bg-teal-500/10 hover:bg-teal-500/15',
				reorder.source?.id === challenge.id && 'opacity-40',
				reorder.targetId === challenge.id && 'bg-teal-500/10 ring-1 ring-teal-500 ring-inset'
			),
			ondragover: (event) => reorder.over(event, challenge),
			ondragleave: (event) => reorder.leave(event, challenge),
			ondrop: (event) => reorder.drop(event, challenge, items)
		};
	}
</script>

<section class="{settingsSurface} space-y-3 p-4 sm:p-6">
	{#if pending}
		<div class="flex h-7 items-center gap-2.5">
			<Skeleton class="size-5 rounded-full" /><Skeleton class="h-5 w-28" />
		</div>
	{:else}
		<CategoryHeading
			{category}
			count={items.length}
			{collapsed}
			onclick={() => uiStore.toggleAdminCategory(category)}
		/>
	{/if}
	{#if !collapsed}
		<AdminTable
			layout="challenges"
			label={pending ? 'Challenges' : category + ' challenges'}
			icon={Joystick}
			{columns}
			rows={items}
			rowKey={(item) => item.id}
			{rowProps}
			createItem={largeBoard ? createItem : undefined}
			{loading}
		>
			{#snippet children(challenge, item)}
				{#if item && !item.near && reorder.source?.id !== challenge.id}
					<td colspan={columns.length} class="min-w-0 px-2 @max-3xl/admin:col-span-full">
						<a
							href="/challenges?id={challenge.id}"
							class="flex h-[calc(var(--item-height,4rem)-1.5rem-1px)] items-center overflow-hidden font-semibold text-teal-700 @max-3xl/admin:h-[calc(var(--item-height,9rem)-1.5rem-1px)] dark:text-teal-400"
							onfocus={item.reveal}>{challenge.name}</a
						>
					</td>
				{:else}
					<Cell
						class="@max-3xl/admin:col-start-4 @max-3xl/admin:row-start-1 @max-3xl/admin:text-right @3xl/admin:pr-0"
					>
						<button
							type="button"
							aria-label="Drag to reorder {challenge.name}"
							class="inline-flex size-8 cursor-grab items-center justify-center rounded-lg text-muted-foreground select-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-teal-600 active:cursor-grabbing aria-disabled:cursor-default aria-disabled:opacity-50"
							draggable={reorder.enabled}
							aria-disabled={!reorder.enabled}
							aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
							title="Click to set the global position, drag or press Alt + Up or Down to reorder"
							aria-haspopup="dialog"
							onclick={() => {
								if (reorder.enabled) onaction('position', challenge);
							}}
							ondragstart={(event) => reorder.start(event, challenge)}
							ondragend={() => reorder.clear()}
							onkeydown={(event) => reorder.keydown(event, challenge, items)}
						>
							<GripVertical class="size-4" aria-hidden="true" />
						</button>
					</Cell>
					<Cell class="@max-3xl/admin:col-start-1 @max-3xl/admin:row-start-1">
						<Checkbox
							class="focus-visible:ring-teal-600/20 data-[state=checked]:border-teal-700 data-[state=checked]:bg-teal-700 @max-3xl/admin:mx-auto dark:data-[state=checked]:border-teal-400 dark:data-[state=checked]:bg-teal-400"
							checked={selected.has(challenge.id)}
							onCheckedChange={() => select(challenge.id)}
							aria-label="Select {challenge.name}"
							{disabled}
						/>
					</Cell>
					<Cell
						class="text-sm wrap-anywhere whitespace-normal text-muted-foreground tabular-nums @max-3xl/admin:hidden"
						>{challenge.id}</Cell
					>
					<Cell
						class="min-w-0 wrap-anywhere whitespace-normal @max-3xl/admin:col-span-2 @max-3xl/admin:col-start-2 @max-3xl/admin:row-start-1"
					>
						<a
							href="/challenges?id={challenge.id}"
							class="font-semibold text-teal-700 no-underline hover:underline dark:text-teal-400"
							>{challenge.name}</a
						>
						{#if challenge.authors?.length}
							<div class="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
								<UserRound class="size-3 shrink-0" aria-hidden="true" />
								{challenge.authors.join(', ')}
							</div>
						{/if}
					</Cell>
					<Cell
						class="whitespace-normal @max-3xl/admin:col-span-2 @max-3xl/admin:empty:hidden @max-3xl/admin:has-[+td:empty]:col-span-full"
					>
						{#if challenge.tags?.length}
							<div class="flex flex-wrap gap-1.5">
								{#each challenge.tags as tag}
									<span
										class="max-w-full rounded-full border border-border/60 bg-muted/75 px-2 py-0.5 text-[11px] font-medium wrap-anywhere text-muted-foreground"
										>{tag}</span
									>
								{/each}
							</div>
						{/if}
					</Cell>
					<Cell class="whitespace-normal @max-3xl/admin:col-span-2 @max-3xl/admin:empty:hidden">
						<AuthorTags tags={challenge.author_tags ?? []} />
					</Cell>
					<Cell class="text-center @max-3xl/admin:col-start-1 @max-3xl/admin:row-start-2">
						<Button
							variant="ghost"
							size="icon"
							class="size-8"
							{disabled}
							onclick={() => onaction('visibility', challenge)}
							title={challenge.hidden ? 'Hidden - click to show' : 'Visible - click to hide'}
							aria-label="{challenge.hidden
								? 'Hidden. Click to show'
								: 'Visible. Click to hide'} {challenge.name}"
						>
							{#if challenge.hidden}
								<EyeOff class="text-amber-700 dark:text-amber-400" aria-hidden="true" />
							{:else}
								<Eye class="text-teal-700 dark:text-teal-400" aria-hidden="true" />
							{/if}
						</Button>
					</Cell>
					<Cell
						class="text-right font-semibold wrap-anywhere whitespace-normal tabular-nums @max-3xl/admin:col-start-2 @max-3xl/admin:row-start-2 @max-3xl/admin:text-left @max-3xl/admin:text-xs"
					>
						{challenge.points ?? challenge.max_points}<span class="@3xl/admin:hidden">{' pts'}</span
						>
					</Cell>
					<Cell
						class="text-right wrap-anywhere whitespace-normal text-muted-foreground tabular-nums @max-3xl/admin:col-start-3 @max-3xl/admin:row-start-2 @max-3xl/admin:text-left @max-3xl/admin:text-xs"
					>
						{challenge.solves ?? 0}<span class="@3xl/admin:hidden"
							>{challenge.solves === 1 ? ' solve' : ' solves'}</span
						>
					</Cell>
					<Cell class="text-right @max-3xl/admin:col-start-4 @max-3xl/admin:row-start-2">
						<div class="flex justify-end gap-1">
							<Button
								variant="ghost"
								size="icon"
								class="size-8 text-muted-foreground hover:text-teal-700 dark:hover:text-teal-400"
								aria-label="Edit {challenge.name}"
								{disabled}
								onclick={() => goto('/admin/challenges/' + challenge.id + '/edit')}
							>
								<Pencil aria-hidden="true" />
							</Button>
							<Button
								variant="ghost"
								size="icon"
								class="size-8 text-muted-foreground hover:text-destructive"
								aria-label="Delete {challenge.name}"
								{disabled}
								onclick={() => onaction('delete', challenge)}
							>
								<Trash2 aria-hidden="true" />
							</Button>
						</div>
					</Cell>
				{/if}
			{/snippet}
		</AdminTable>
	{/if}
</section>
