<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import {
		getChallenges,
		groupByCategory,
		moveChallenge,
		updateChallengeOrder
	} from '$lib/challenges';
	import { authState, loadUser } from '$lib/stores/auth';
	import { untrack } from 'svelte';
	import { createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { ChallengeReorder, getFixedChallengeOrder } from '$lib/utils/challenge-order.svelte';
	import { showSuccess, showError } from '$lib/utils/toast';

	import ChallengeFilters from '$lib/components/challenges/ChallengeFilters.svelte';
	import ChallengeCard from '$lib/components/challenges/ChallengeCard.svelte';
	import ChallengeModal from '$lib/components/challenges/ChallengeModal.svelte';
	import WaitingPage from '$lib/components/challenges/WaitingPage.svelte';
	import { Users, ChevronDown, Ellipsis } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import type { Challenge } from '$lib/types';

	import { uiStore } from '$lib/stores/ui.svelte';
	import { challengeFilter, searchableTags } from '$lib/utils/challenge-filter';
	import { siteContent } from '$lib/site-content';

	const cardGrid = 'grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

	// 1. Basic Auth Deriveds
	const isAdmin = $derived(authState.user?.role === 'Admin' || authState.user?.role === 'Author');
	const isFullAdmin = $derived(authState.user?.role === 'Admin');
	let fixedOrderEnabled = $state(false);
	const queryClient = useQueryClient();

	$effect(() => {
		fixedOrderEnabled = false;
		if (!isFullAdmin) return;
		let current = true;
		void getFixedChallengeOrder().then((enabled) => {
			// A missing setting still leaves a correctly ordered API list.
			if (current) fixedOrderEnabled = enabled ?? false;
		});
		return () => {
			current = false;
		};
	});
	let selectedId = $state<number | null>(null);
	let countdownEnds: Record<string, number> = $state({});
	let now = $state(Date.now());
	const lastSyncedTimeouts: Record<string, number> = {};

	const upcoming = $derived.by(() => {
		if (!authState.ready || !authState.startTime) return false;
		return new Date(authState.startTime).getTime() > now;
	});
	const ended = $derived.by(() => {
		if (!authState.ready || !authState.endTime) return false;
		return new Date(authState.endTime).getTime() < now;
	});
	const submissionsClosed = $derived(ended && !isAdmin);
	const isMissingTeam = $derived(
		authState.ready && authState.user && !authState.userMode && !authState.user?.team_id && !isAdmin
	);

	let search = $state('');
	let filterTags = $state<string[]>([]);
	let showHidden = $state(true);
	let openModal = $state(false);

	// 3. Data Fetching
	const challengesQuery = createQuery(() => ({
		queryKey: ['challenges'],
		queryFn: getChallenges,
		enabled: authState.ready && !!authState.user && !isMissingTeam && (!upcoming || isAdmin),
		refetchInterval: 30000
	}));

	const challenges = $derived((challengesQuery.data as Challenge[]) ?? ([] as Challenge[]));
	const selectedChallenge = $derived(
		selectedId === null ? undefined : challenges.find((c) => c.id === selectedId)
	);
	const loading = $derived(challengesQuery.isLoading);
	const error = $derived(challengesQuery.error?.message);
	const allTags = $derived(
		Array.from(new Set(challenges.flatMap((c) => searchableTags(c, isAdmin)))).sort((a, b) =>
			a.localeCompare(b)
		)
	);

	$effect(() => {
		const id = setInterval(() => {
			now = Date.now();
		}, 1000);
		return () => clearInterval(id);
	});

	const countdowns = $derived.by(() => {
		const res: Record<string, number> = {};
		for (const id in countdownEnds) {
			res[id] = Math.max(0, Math.floor((countdownEnds[id] - now) / 1000));
		}
		return res;
	});

	// Update countdown ends when challenges data changes
	$effect(() => {
		const currentChallenges = challenges;
		untrack(() => {
			let changed = false;
			const nextEnds: Record<string, number> = { ...countdownEnds };
			const seenIds = new Set<string>();

			for (const c of currentChallenges) {
				const key = String(c.id);
				seenIds.add(key);
				if (typeof c?.timeout === 'number' && c.timeout > 0) {
					if (nextEnds[key] === undefined || lastSyncedTimeouts[key] !== c.timeout) {
						nextEnds[key] = Date.now() + c.timeout * 1000;
						lastSyncedTimeouts[key] = c.timeout;
						changed = true;
					}
				} else if (nextEnds[key] !== undefined) {
					delete nextEnds[key];
					delete lastSyncedTimeouts[key];
					changed = true;
				}
			}

			for (const key of Object.keys(nextEnds)) {
				if (!seenIds.has(key)) {
					delete nextEnds[key];
					delete lastSyncedTimeouts[key];
					changed = true;
				}
			}

			if (changed) countdownEnds = nextEnds;
		});
	});

	// Handle errors
	let lastHandledError: unknown = null;
	$effect(() => {
		const err = challengesQuery.error;
		if (!err || err === lastHandledError) return;
		lastHandledError = err;

		if (err.message === 'Not started yet') {
			return;
		}
		if (err.message?.toLowerCase().includes('team')) {
			toast.error(err.message);
			goto('/team');
		} else if (challenges.length) {
			toast.error('Could not refresh challenges. Showing the last available list.', {
				id: 'challenge-refresh',
				action: { label: 'Retry', onClick: () => void challengesQuery.refetch() }
			});
		}
	});

	let isReordering = $state(false);
	const canDragReorder = $derived(
		isFullAdmin && fixedOrderEnabled && !search.trim() && showHidden && filterTags.length === 0
	);

	// Group before filtering so removing a matching card cannot move its category.
	const orderedGroups = $derived(groupByCategory(challenges, isFullAdmin && fixedOrderEnabled));
	const grouped = $derived.by(() => {
		const matches = challengeFilter(search, filterTags, showHidden, isAdmin);
		return orderedGroups
			.map(([category, items]): [string, Challenge[]] => [category, items.filter(matches)])
			.filter(([, items]) => items.length);
	});

	const reorder = new ChallengeReorder(() => canDragReorder && !isReordering, saveMove);

	async function saveMove(sourceId: number, targetId: number, categoryItems: Challenge[]) {
		const previous = challenges;
		const move = moveChallenge(previous, categoryItems, sourceId, targetId);
		if (!move) return;

		isReordering = true;
		try {
			await queryClient.cancelQueries({ queryKey: ['challenges'] });
			queryClient.setQueryData(['challenges'], move.updated);
			await updateChallengeOrder(sourceId, move.order);
			showSuccess('Challenge reordered.');
			queryClient.invalidateQueries({ queryKey: ['challenges'] });
		} catch (err: any) {
			queryClient.setQueryData(['challenges'], previous);
			queryClient.invalidateQueries({ queryKey: ['challenges'] });
			showError(err, 'Failed to reorder challenge.');
		} finally {
			isReordering = false;
		}
	}

	function openChallenge(ch: Challenge) {
		selectedId = ch.id;
		openModal = true;
	}

	$effect(() => {
		if (!openModal || !selectedChallenge) {
			openModal = false;
			selectedId = null;
		}
	});

	let handledUrlParam: string | null = null;
	$effect(() => {
		const params = $page.url?.searchParams;
		const target = params?.get('id') || params?.get('challenge') || null;
		if (!target) {
			handledUrlParam = null;
			return;
		}
		if (target === handledUrlParam || !challenges.length) return;
		handledUrlParam = target;
		const found = challenges.find((c) => c.id === Number(target));
		if (found) openChallenge(found);
	});

	function updateCountdown(id: string | number, newCountdown: number) {
		const key = String(id);
		if (newCountdown <= 0) {
			delete countdownEnds[key];
			delete lastSyncedTimeouts[key];
		} else {
			countdownEnds[key] = Date.now() + newCountdown * 1000;
			lastSyncedTimeouts[key] = newCountdown;
		}
	}

	function handleChallengeSolved() {
		// Refetch challenges to get updated data
		challengesQuery.refetch();
	}

	async function handleCompetitionStart() {
		await loadUser(true).catch(() => {});
		queryClient.invalidateQueries({ queryKey: ['challenges'] });
	}
</script>

<svelte:head>
	<title>Challenges - {$siteContent.brand.browserTitle}</title>
</svelte:head>

{#if !isMissingTeam && (!upcoming || isAdmin)}
	<div class="mb-6 w-full md:mb-8">
		<ChallengeFilters
			bind:search
			bind:filterTags
			bind:showHidden
			canSeeHidden={isAdmin}
			{allTags}
		/>
	</div>
{/if}

{#if submissionsClosed && !isMissingTeam}
	<div
		class="mb-6 rounded-xl border border-amber-300/60 bg-amber-50/90 px-4 py-3 text-sm text-amber-950 dark:border-amber-600/40 dark:bg-amber-950/25 dark:text-amber-100"
	>
		Flag submissions are closed. Challenges and instances remain available for post-CTF access.
	</div>
{/if}

{#if isMissingTeam}
	<div class="content-reveal flex flex-col items-center justify-center py-20 text-center">
		<div class="mb-6 rounded-full bg-muted/50 p-6">
			<Users class="h-12 w-12 text-muted-foreground opacity-50" />
		</div>
		<h2 class="mb-3 text-3xl font-bold tracking-tight">Team Required</h2>
		<p class="mx-auto mb-8 max-w-md text-lg leading-relaxed text-muted-foreground">
			You must join or create a team to participate in the CTF and view challenges.
		</p>
		<div class="flex gap-4">
			<Button
				href="/team"
				class="h-11 px-8 text-base font-semibold shadow-lg shadow-primary/20 transition-all hover:scale-105 active:scale-95"
				>Go to Team Page</Button
			>
		</div>
	</div>
{:else if upcoming && !isAdmin}
	<WaitingPage startTime={authState.startTime} onStart={handleCompetitionStart} />
{:else if loading && !challenges.length}
	<div role="status" aria-label="Loading challenges" class="space-y-8 md:space-y-10">
		{#each Array(2) as _}
			<div>
				<div class="mb-3 flex h-5 items-center"><Skeleton class="h-3 w-24" /></div>
				<div class={cardGrid}>
					{#each Array(4) as _, i}
						<div
							data-loading-card
							class="flex h-34 flex-col rounded-[10px] border border-border/65 bg-zinc-50 p-4 shadow-sm dark:bg-zinc-900 {i ===
							3
								? 'lg:max-xl:hidden'
								: ''}"
						>
							<Skeleton class="mt-1 h-5 {i % 2 ? 'w-2/3' : 'w-1/2'}" />
							<div class="mt-3 flex gap-2">
								<Skeleton class="h-5 w-14 rounded-full" />
								{#if i % 2 === 0}<Skeleton class="h-5 w-10 rounded-full" />{/if}
							</div>
							<div class="mt-auto flex justify-between py-1">
								<Skeleton class="h-3 w-12" />
								<Skeleton class="h-3 w-16" />
							</div>
						</div>
					{/each}
				</div>
			</div>
		{/each}
	</div>
{:else if error && !challenges.length}
	<ErrorMessage
		title="Error loading challenges"
		message={error}
		onRetry={() => challengesQuery.refetch()}
	/>
{:else}
	<div class="content-reveal space-y-8 pb-12 md:space-y-10">
		{#each grouped as [category, items] (category)}
			{@const isCollapsed = uiStore.isCategoryCollapsed(category)}
			<div>
				<h2 class="mb-3">
					<button
						type="button"
						onclick={() => uiStore.toggleCategory(category)}
						class="flex items-center gap-1.5 text-sm font-black tracking-tighter text-foreground/80 uppercase transition-colors select-none hover:text-foreground dark:text-zinc-300 dark:hover:text-white"
						aria-expanded={!isCollapsed}
						aria-label={`Toggle ${category} category`}
					>
						<ChevronDown
							class="h-4 w-4 transition-transform duration-200 {isCollapsed ? '-rotate-90' : ''}"
						/>
						<span>{category}</span>
						<span class="text-xs font-semibold opacity-60">({items.length})</span>
					</button>
				</h2>
				{#if !isCollapsed}
					<div class={cardGrid}>
						{#each items as ch (ch.id)}
							<div
								role="group"
								aria-label={`Challenge card ${ch.name}`}
								class="group relative min-w-0 transition-all duration-200 {reorder.source?.id ===
								ch.id
									? 'scale-[0.98] opacity-40'
									: ''} {reorder.targetId === ch.id
									? 'rounded-[10px] ring-2 ring-primary ring-offset-2'
									: ''}"
								ondragover={(e) => reorder.over(e, ch)}
								ondragleave={(e) => reorder.leave(e, ch)}
								ondrop={(e) => reorder.drop(e, ch, items)}
								data-challenge-card
							>
								{#if canDragReorder}
									<div
										role="button"
										tabindex="0"
										draggable={reorder.enabled}
										aria-disabled={!reorder.enabled}
										aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
										title="Drag or press Alt + Up or Down to reorder"
										aria-label={`Drag to reorder ${ch.name}`}
										class="absolute -top-2.5 left-1/2 z-20 hidden -translate-x-1/2 cursor-grab items-center justify-center rounded-full border border-border bg-background px-2 py-0.5 text-muted-foreground/60 opacity-0 shadow-sm transition-opacity select-none group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100 active:cursor-grabbing sm:flex"
										ondragstart={(e) => reorder.start(e, ch)}
										ondragend={() => reorder.clear()}
										onclick={(e) => e.stopPropagation()}
										onkeydown={(e) => reorder.keydown(e, ch, items)}
									>
										<Ellipsis class="h-3.5 w-3.5" />
									</div>
								{/if}
								<ChallengeCard
									challenge={ch}
									countdown={countdowns[ch.id] ?? 0}
									onclick={() => openChallenge(ch)}
								/>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		{/each}
		{#if grouped.length === 0}
			<div class="flex flex-col items-center justify-center py-20 text-center">
				<p class="text-muted-foreground">No challenges found.</p>
			</div>
		{/if}
	</div>
{/if}

{#if selectedChallenge}
	<ChallengeModal
		challenge={selectedChallenge}
		bind:open={openModal}
		canEdit={isAdmin}
		onSolved={handleChallengeSolved}
		onCountdownUpdate={updateCountdown}
		countdown={countdowns[selectedChallenge.id] ?? 0}
		{submissionsClosed}
	/>
{/if}
