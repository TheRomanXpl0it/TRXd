<script lang="ts">
	import { Skeleton } from '$lib/components/ui/skeleton';
	import LoadingRows from '$lib/components/LoadingRows.svelte';
	import {
		getChallenges,
		deleteChallenge,
		toggleChallengesHidden,
		updateChallengeOrder,
		groupByCategory,
		moveChallenge
	} from '$lib/challenges';
	import { onMount } from 'svelte';
	import { authState } from '$lib/stores/auth';
	import { siteContent } from '$lib/site-content';
	import { uiStore } from '$lib/stores/ui.svelte';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { Button } from '$lib/components/ui/button';
	import {
		Trash2,
		Pencil,
		RefreshCw,
		UserCog,
		Eye,
		EyeOff,
		ChevronDown,
		GripVertical
	} from '@lucide/svelte';
	import { showSuccess, showError } from '$lib/utils/toast';
	import { updateConfigs } from '$lib/config';
	import type { Challenge } from '$lib/types';
	import { ChallengeReorder, getFixedChallengeOrder } from '$lib/utils/challenge-order.svelte';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Table from '$lib/components/ui/table';
	import { Checkbox } from '$lib/components/ui/checkbox/index.js';
	import { Label } from '$lib/components/ui/label';
	import { goto } from '$app/navigation';
	import AuthorTags from '$lib/components/challenges/AuthorTags.svelte';

	let challenges = $state<Challenge[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let selectedIds = $state<Set<number>>(new Set());
	let togglingHidden = $state(false);
	let isReordering = $state(false);
	let fixedOrderEnabled = $state<boolean | null>(null);
	let togglingFixedOrder = $state(false);

	const isAdmin = $derived(authState.user?.role === 'Admin' || authState.user?.role === 'Author');
	const canEditConfigs = $derived(authState.user?.role === 'Admin');
	const pending = $derived(loading && !challenges.length);
	// Management edits the custom order even when players are currently sorted by points.
	const grouped = $derived<[string, Challenge[]][]>(
		pending ? [['', []]] : groupByCategory(challenges, true)
	);
	const queryClient = useQueryClient();

	async function loadFixedOrderConfig() {
		fixedOrderEnabled = await getFixedChallengeOrder();
	}

	async function handleToggleFixedOrder(nextVal: boolean) {
		togglingFixedOrder = true;
		try {
			await updateConfigs({ key: 'chall-fixed-order', value: nextVal ? 'true' : 'false' });
			fixedOrderEnabled = nextVal;
			// A cached list may still be in the previous order on the next visit.
			queryClient.removeQueries({ queryKey: ['challenges'], type: 'inactive' });
			showSuccess(
				nextVal
					? 'Custom challenge order enabled for players.'
					: 'Automatic points order enabled for players.'
			);
			queryClient.invalidateQueries({ queryKey: ['challenges'] });
		} catch (err: any) {
			showError(err, 'Failed to update challenge order setting.');
		} finally {
			togglingFixedOrder = false;
		}
	}

	async function loadChallenges() {
		if (!isAdmin) return;
		loading = true;
		error = null;
		selectedIds = new Set();
		try {
			// Admins/Authors get all challenges, even hidden ones.
			challenges = await getChallenges();
		} catch (err: any) {
			error = err?.message ?? 'Failed to load challenges';
		} finally {
			loading = false;
		}
	}

	function refresh() {
		loadChallenges();
		loadFixedOrderConfig();
	}

	onMount(refresh);

	async function removeChallenge(challId: number) {
		if (!confirm('Are you sure you want to permanently delete this challenge?')) return;

		try {
			await deleteChallenge(challId);
			showSuccess('Challenge deleted successfully.');
			queryClient.invalidateQueries({ queryKey: ['challenges'] });
			queryClient.invalidateQueries({ queryKey: ['categories'] });
			loadChallenges();
		} catch (err: any) {
			showError(err, 'Failed to delete challenge.');
		}
	}

	async function bulkToggleHidden() {
		if (selectedIds.size === 0) return;
		togglingHidden = true;
		try {
			await toggleChallengesHidden([...selectedIds]);
			showSuccess(`Toggled hidden for ${selectedIds.size} challenge(s).`);
			queryClient.invalidateQueries({ queryKey: ['challenges'] });
			loadChallenges();
		} catch (err: any) {
			showError(err, 'Failed to toggle challenges.');
		} finally {
			togglingHidden = false;
		}
	}

	async function toggleSingleChallengeHidden(chall: any) {
		const action = chall.hidden ? 'show' : 'hide';
		if (!confirm(`Are you sure you want to ${action} "${chall.name}"?`)) return;

		togglingHidden = true;
		try {
			await toggleChallengesHidden([chall.id]);
			showSuccess(`Challenge "${chall.name}" is now ${chall.hidden ? 'visible' : 'hidden'}.`);
			queryClient.invalidateQueries({ queryKey: ['challenges'] });
			await loadChallenges();
		} catch (err: any) {
			showError(err, `Failed to ${action} challenge.`);
		} finally {
			togglingHidden = false;
		}
	}

	function toggleSelect(id: number) {
		const next = new Set(selectedIds);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		selectedIds = next;
	}

	function openEdit(chall: Challenge) {
		goto(`/admin/challenges/${chall.id}/edit`);
	}

	const reorder = new ChallengeReorder(
		() => !isReordering && !loading && !togglingFixedOrder,
		saveMove
	);

	async function saveMove(sourceId: number, targetId: number, categoryItems: Challenge[]) {
		const previous = challenges;
		const move = moveChallenge(previous, categoryItems, sourceId, targetId);
		if (!move) return;

		challenges = move.updated;
		isReordering = true;
		try {
			await updateChallengeOrder(sourceId, move.order);
			if (fixedOrderEnabled) queryClient.setQueryData(['challenges'], move.updated);
			showSuccess(
				fixedOrderEnabled === false
					? 'Custom order saved. Players still see challenges sorted by points.'
					: 'Challenge reordered.'
			);
			queryClient.invalidateQueries({ queryKey: ['challenges'] });
			loadChallenges();
		} catch (err: any) {
			challenges = previous;
			showError(err, 'Failed to reorder challenge.');
		} finally {
			isReordering = false;
		}
	}
</script>

<svelte:head>
	<title>Challenges | {$siteContent.brand.adminTitleSuffix}</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">Challenges</h1>
			<p class="mt-1 text-muted-foreground">Manage global challenges and categories</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			{#if selectedIds.size > 0}
				<Button
					variant="outline"
					size="sm"
					onclick={bulkToggleHidden}
					disabled={togglingHidden}
					class="gap-2"
				>
					{#if togglingHidden}
						<Spinner class="h-4 w-4" />
					{:else}
						<EyeOff class="h-4 w-4" />
					{/if}
					Toggle hidden ({selectedIds.size})
				</Button>
			{/if}

			<Button
				variant="outline"
				size="sm"
				onclick={refresh}
				disabled={loading || isReordering || togglingFixedOrder}
			>
				<RefreshCw class="mr-2 h-4 w-4 {loading ? 'animate-spin' : ''}" />
				Refresh
			</Button>
		</div>
	</div>

	<div
		class="flex items-center gap-2.5 rounded-lg border border-border bg-card/60 px-4 py-2.5 text-sm"
	>
		<Checkbox
			id="disable-auto-sort"
			checked={fixedOrderEnabled ?? false}
			disabled={!canEditConfigs || togglingFixedOrder || isReordering || fixedOrderEnabled === null}
			onCheckedChange={(val) => handleToggleFixedOrder(val === true)}
			aria-label="Disable automatic sorting by points"
		/>
		<Label
			for="disable-auto-sort"
			class="cursor-pointer transition-all select-none {fixedOrderEnabled
				? 'font-bold text-foreground'
				: 'text-muted-foreground'}"
		>
			Disable automatic sorting by points
		</Label>
		{#if togglingFixedOrder}
			<Spinner class="ml-1 h-3.5 w-3.5 text-muted-foreground" />
		{:else if fixedOrderEnabled !== null}
			<span class="ml-auto hidden text-xs text-muted-foreground @3xl/admin:inline">
				{fixedOrderEnabled ? 'Players see this order' : 'Players see challenges sorted by points'}
			</span>
		{/if}
	</div>

	{#if error && challenges.length === 0}
		<div class="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
			<p class="font-semibold">Error loading challenges</p>
			<p class="text-sm">{error}</p>
		</div>
	{:else if !pending && challenges.length === 0}
		<Card.Root class="p-8 text-center text-muted-foreground">No challenges found.</Card.Root>
	{:else}
		<div class="content-reveal space-y-3">
			{#each grouped as [category, items] (category)}
				{@const isCollapsed = !pending && uiStore.isAdminCategoryCollapsed(category)}
				<div>
					{#if pending}
						<div class="mb-1 flex h-5 items-center"><Skeleton class="h-3 w-24" /></div>
					{:else}
						<h2 class="mb-1">
							<button
								type="button"
								onclick={() => uiStore.toggleAdminCategory(category)}
								class="flex items-center gap-1.5 py-0.5 text-xs font-black tracking-tighter text-muted-foreground/60 uppercase transition-colors select-none hover:text-foreground"
								aria-expanded={!isCollapsed}
								aria-label={`Toggle ${category} category`}
							>
								<ChevronDown
									class="h-3.5 w-3.5 transition-transform duration-200 {isCollapsed
										? '-rotate-90'
										: ''}"
								/>
								<span>{category}</span>
								<span class="text-[11px] font-semibold opacity-60">({items.length})</span>
							</button>
						</h2>
					{/if}
					{#if !isCollapsed}
						<Card.Root class="overflow-hidden border-0 shadow-sm @max-3xl/admin:py-0">
							<Card.Content class="p-0">
								<div class="overflow-x-auto">
									<Table.Root
										class="@max-3xl/admin:block @3xl/admin:table-fixed"
										aria-busy={loading}
									>
										<Table.Header class="bg-transparent @max-3xl/admin:sr-only [&_tr]:border-b-0">
											<Table.Row class="border-none hover:bg-transparent">
												<Table.Head
													class="hidden h-8 w-10 py-1 pl-3 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase sm:table-cell"
												></Table.Head>
												<Table.Head
													class="h-8 w-9 py-1 pl-3 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase sm:pl-2"
												></Table.Head>
												<Table.Head
													class="hidden h-8 w-11 py-1 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase sm:table-cell"
													>ID</Table.Head
												>
												<Table.Head
													class="h-8 py-1 pl-2.5 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase sm:pl-2"
													>Name</Table.Head
												>
												<Table.Head
													class="hidden h-8 w-[14%] py-1 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase sm:table-cell"
													>Tags</Table.Head
												>
												<Table.Head
													class="hidden h-8 w-[15%] py-1 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase sm:table-cell"
													>Author tags</Table.Head
												>
												<Table.Head
													class="h-8 w-16 py-1 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
													>Visible</Table.Head
												>
												<Table.Head
													class="h-8 w-15 py-1 text-right text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
													>Points</Table.Head
												>
												<Table.Head
													class="h-8 w-15 py-1 text-right text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
													>Solves</Table.Head
												>
												<Table.Head
													class="h-8 w-22 py-1 pr-4 text-right text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
													>Actions</Table.Head
												>
											</Table.Row>
										</Table.Header>
										<Table.Body class="@max-3xl/admin:block @max-3xl/admin:divide-y">
											{#if pending}
												<LoadingRows
													label="Loading challenges"
													layout="challenges"
													columns={[
														'icon',
														'icon',
														'id',
														'detail',
														'badge',
														'badge',
														'icon',
														'number',
														'number',
														'actions'
													]}
													height="h-11"
												/>
											{:else}
												{#each items as chall (chall.id)}
													<Table.Row
														class="group transition-colors @max-3xl/admin:grid @max-3xl/admin:grid-cols-[2rem_1fr_1fr_auto] @max-3xl/admin:items-center @max-3xl/admin:px-2 @max-3xl/admin:py-2 @3xl/admin:border-none {selectedIds.has(
															chall.id
														)
															? 'bg-muted/30'
															: ''} {reorder.source?.id === chall.id
															? 'bg-muted/40 opacity-40'
															: ''} {reorder.targetId === chall.id
															? 'bg-primary/10 ring-1 ring-primary ring-inset'
															: ''}"
														ondragover={(e) => reorder.over(e, chall)}
														ondragleave={(e) => reorder.leave(e, chall)}
														ondrop={(e) => reorder.drop(e, chall, items)}
													>
														<Table.Cell class="w-8 py-1 pr-0 pl-3 @max-3xl/admin:hidden">
															<div
																role="button"
																tabindex="0"
																aria-label={`Drag to reorder ${chall.name}`}
																class="inline-flex cursor-grab items-center justify-center rounded p-1 text-muted-foreground/30 transition-colors select-none hover:bg-muted/50 hover:text-foreground active:cursor-grabbing"
																draggable={reorder.enabled}
																aria-disabled={!reorder.enabled}
																aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
																title="Drag or press Alt + Up or Down to reorder"
																ondragstart={(e) => reorder.start(e, chall)}
																ondragend={() => reorder.clear()}
																onkeydown={(e) => reorder.keydown(e, chall, items)}
															>
																<GripVertical class="h-4 w-4" />
															</div>
														</Table.Cell>
														<Table.Cell class="py-1 pl-2">
															<Checkbox
																checked={selectedIds.has(chall.id)}
																onCheckedChange={() => toggleSelect(chall.id)}
																aria-label={`Select ${chall.name}`}
															/>
														</Table.Cell>
														<Table.Cell
															class="py-1 font-medium text-muted-foreground @max-3xl/admin:hidden"
															>{chall.id}</Table.Cell
														>
														<Table.Cell
															class="min-w-0 py-1 font-bold wrap-anywhere whitespace-normal @max-3xl/admin:col-span-3"
														>
															<a
																href="/challenges?id={chall.id}"
																class="cursor-pointer text-inherit no-underline hover:underline"
															>
																{chall.name}
															</a>
															{#if chall.authors && chall.authors.length > 0}
																<div
																	class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
																>
																	<UserCog class="h-3 w-3" />
																	{chall.authors.join(', ')}
																</div>
															{/if}
														</Table.Cell>
														<Table.Cell class="py-1 whitespace-normal @max-3xl/admin:hidden">
															{#if chall.tags && chall.tags.length > 0}
																<div class="inline-flex flex-wrap items-center gap-1.5">
																	{#each chall.tags as tag}
																		<span
																			class="inline-flex max-w-full items-center rounded-full border border-border/60 bg-muted/75 px-2 py-0.5 text-[11px] font-medium wrap-anywhere text-muted-foreground"
																		>
																			{tag}
																		</span>
																	{/each}
																</div>
															{/if}
														</Table.Cell>
														<Table.Cell class="py-1 whitespace-normal @max-3xl/admin:hidden">
															<AuthorTags tags={chall.author_tags} />
														</Table.Cell>
														<Table.Cell class="py-1 @max-3xl/admin:px-0">
															<button
																type="button"
																class="inline-flex items-center justify-center rounded p-1 transition-colors hover:bg-muted/50 disabled:pointer-events-none disabled:opacity-50 @max-3xl/admin:size-8"
																disabled={togglingHidden}
																onclick={() => toggleSingleChallengeHidden(chall)}
																title={chall.hidden
																	? 'Hidden - click to show'
																	: 'Visible - click to hide'}
																aria-label={chall.hidden
																	? `Hidden. Click to show ${chall.name}`
																	: `Visible. Click to hide ${chall.name}`}
															>
																{#if chall.hidden}
																	<EyeOff class="h-4 w-4 text-amber-500" />
																{:else}
																	<Eye class="h-4 w-4 text-green-500" />
																{/if}
															</button>
														</Table.Cell>
														<Table.Cell
															class="py-1 text-right font-mono font-bold text-primary @max-3xl/admin:text-left @max-3xl/admin:text-xs"
														>
															{chall.points ?? chall.max_points}<span class="@3xl/admin:hidden"
																>&nbsp;pts</span
															>
														</Table.Cell>
														<Table.Cell
															class="py-1 text-right font-mono font-bold text-foreground @max-3xl/admin:text-left @max-3xl/admin:text-xs"
														>
															{chall.solves ?? 0}<span class="@3xl/admin:hidden"
																>&nbsp;{chall.solves === 1 ? 'solve' : 'solves'}</span
															>
														</Table.Cell>
														<Table.Cell
															class="space-x-1 py-1 pr-4 text-right whitespace-nowrap @max-3xl/admin:px-0"
														>
															<Button
																variant="ghost"
																size="icon"
																class="size-8 text-muted-foreground transition-colors hover:text-primary @3xl/admin:size-7"
																aria-label="Edit {chall.name}"
																onclick={() => openEdit(chall)}
															>
																<Pencil class="h-3.5 w-3.5" />
															</Button>
															<Button
																variant="ghost"
																size="icon"
																class="size-8 text-muted-foreground transition-colors hover:text-destructive @3xl/admin:size-7"
																aria-label="Delete {chall.name}"
																onclick={() => removeChallenge(chall.id)}
															>
																<Trash2 class="h-3.5 w-3.5" />
															</Button>
														</Table.Cell>
													</Table.Row>
												{/each}
											{/if}
										</Table.Body>
									</Table.Root>
								</div>
							</Card.Content>
						</Card.Root>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</div>
