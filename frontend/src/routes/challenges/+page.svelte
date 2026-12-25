<script lang="ts">
	import { challengeAccess, isAdmin } from '$lib/utils/roles';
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
	import { SvelteSet } from 'svelte/reactivity';
	import { createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { ChallengeReorder, getFixedChallengeOrder } from '$lib/utils/challenge-order.svelte';
	import { showSuccess, showError } from '$lib/utils/toast';

	import ChallengeFilters from '$lib/components/challenges/ChallengeFilters.svelte';
	import ChallengeHeader from '$lib/components/challenges/ChallengeHeader.svelte';
	import CategoryHeading from '$lib/components/challenges/CategoryHeading.svelte';
	import ChallengeBookmark from '$lib/components/challenges/ChallengeBookmark.svelte';
	import ChallengeCard from '$lib/components/challenges/ChallengeCard.svelte';
	import ChallengeModal from '$lib/components/challenges/ChallengeModal.svelte';
	import WaitingPage from '$lib/components/challenges/WaitingPage.svelte';
	import { Users, Ellipsis, Bookmark, SearchX } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import type { Challenge } from '$lib/types';

	import { uiStore } from '$lib/stores/ui.svelte';
	import {
		challengeFilter,
		searchableTags,
		type ChallengeScope
	} from '$lib/utils/challenge-filter';
	import { challengeBookmarks } from '$lib/utils/challenge-bookmarks';
	import { challengePlaces } from '$lib/utils/challenge-places';
	import { invalidateResults } from '$lib/utils/challenge-cache';
	import { siteContent } from '$lib/site-content';

	const cardGrid =
		'grid grid-cols-1 gap-3 pt-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4';

	const admin = $derived(isAdmin(authState.user?.role));
	let fixedOrderEnabled = $state(false);
	const queryClient = useQueryClient();

	$effect(() => {
		fixedOrderEnabled = false;
		if (!admin) return;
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
	let now = $state(Date.now());

	const { author, upcoming, isMissingTeam, canViewChallenges } = $derived(
		challengeAccess(authState, now)
	);
	const ended = $derived.by(() => {
		if (!authState.ready || !authState.endTime) return false;
		return new Date(authState.endTime).getTime() <= now;
	});
	const submissionsClosed = $derived(ended && !author);
	const trainingMode = $derived($siteContent.features.trainingMode);
	const teamLink = $derived(
		$page.url?.search
			? '/team?redirect=' + encodeURIComponent('/challenges' + $page.url.search)
			: '/team'
	);

	let search = $state('');
	let scope = $state<ChallengeScope>('all');
	const bookmarks = $derived(challengeBookmarks(authState.user?.id, authState.startTime));
	let filterTags = $state<string[]>([]);
	let showHidden = $state(true);
	let openModal = $state(false);

	const challengesQuery = createQuery(() => ({
		queryKey: ['challenges'],
		queryFn: getChallenges,
		enabled: canViewChallenges,
		refetchInterval: ended ? false : 60_000
	}));

	// A disabled query can still contain a previous team's challenges and an open dialog.
	const challenges: Challenge[] = $derived(canViewChallenges ? (challengesQuery.data ?? []) : []);
	const podium = $derived(
		challengePlaces(queryClient, authState.user?.team_id, authState.startTime)
	);
	$effect.pre(() => {
		if (!canViewChallenges || !challengesQuery.data) return;
		const current = podium;
		const list = challenges;
		untrack(() => current.update(list));
	});

	const selectedChallenge = $derived(
		selectedId === null ? undefined : challenges.find((c) => c.id === selectedId)
	);
	const loading = $derived(canViewChallenges && challengesQuery.isPending);
	const error = $derived(challengesQuery.error?.message);
	const countdownEnds = $derived.by(() => {
		const deadlines: Record<number, number> = {};
		for (const { id, instanceExpiresAt } of challenges) {
			if (instanceExpiresAt) deadlines[id] = instanceExpiresAt;
		}
		return deadlines;
	});

	// The clock may have been idle before the first instance was created.
	$effect(() => {
		if (Object.keys(countdownEnds).length) now = Date.now();
	});

	// Only tick once per second while a player has a running instance.
	$effect(() => {
		const deadlines = Object.values(countdownEnds).filter((time) => time > now);
		const opening = upcoming && !author && !isMissingTeam;
		const nextBoundary = Math.min(
			...[authState.startTime, authState.endTime]
				.map((date) => Date.parse(date ?? ''))
				.filter((time) => time > now)
		);
		if (!deadlines.length && !Number.isFinite(nextBoundary)) return;
		const timer = setTimeout(
			() => {
				now = Date.now();
				// Refresh account access once at opening, even without a visible countdown.
				if (opening && now >= Date.parse(authState.startTime ?? '')) {
					void loadUser(true).catch(() => {});
				}
				if (deadlines.some((time) => time <= now)) {
					void challengesQuery.refetch({ cancelRefetch: false });
				}
			},
			Math.min(Math.max(0, nextBoundary - Date.now()), deadlines.length ? 1000 : 2_147_483_647)
		);
		return () => clearTimeout(timer);
	});

	const countdowns = $derived.by(() => {
		const res: Record<string, number> = {};
		for (const [id, end] of Object.entries(countdownEnds)) {
			res[id] = Math.max(0, Math.ceil((end - now) / 1000));
		}
		return res;
	});

	// Handle errors
	let lastHandledError: unknown = null;
	$effect(() => {
		const err = challengesQuery.error;
		if (!canViewChallenges || !err || err === lastHandledError) return;
		lastHandledError = err;

		if (err.message === 'Not started yet') {
			return;
		}
		if (!authState.userMode && /^team (not found|required)$/i.test(err.message)) {
			toast.error(err.message);
			goto(teamLink);
		} else if (challenges.length) {
			toast.error('Could not refresh challenges. Showing the last available list.', {
				id: 'challenge-refresh',
				description: err.message,
				action: { label: 'Retry', onClick: () => void challengesQuery.refetch() }
			});
		}
	});

	let isReordering = $state(false);
	const filtering = $derived(!!search.trim() || filterTags.length > 0 || scope !== 'all');
	const canDragReorder = $derived(admin && fixedOrderEnabled && !filtering && showHidden);

	// Group first so filtering never promotes a later category above an earlier one.
	const categories = $derived(
		groupByCategory(challenges, admin && fixedOrderEnabled).map(([category, entries]) => {
			const items = author && !showHidden ? entries.filter((entry) => !entry.hidden) : entries;
			return { category, items, solved: items.filter((item) => item.solved).length };
		})
	);
	const total = $derived(categories.reduce((sum, group) => sum + group.items.length, 0));
	const solved = $derived(categories.reduce((sum, group) => sum + group.solved, 0));
	const allTags = $derived(
		Array.from(new Set(challenges.flatMap((c) => searchableTags(c, author)))).sort((a, b) =>
			a.localeCompare(b)
		)
	);
	// A new search opens matching categories without overwriting saved fold preferences.
	const results = $derived({
		matches: challengeFilter(search, filterTags, author, scope, bookmarks.ids),
		collapsed: new SvelteSet<string>()
	});
	// On larger boards, clearing a search should reveal existing cards without
	// rebuilding hundreds of buttons, bookmarks and icons in the same frame.
	const retainCards = $derived(total >= 48);
	const grouped = $derived(
		categories
			.map((group) => {
				const matches = filtering ? group.items.filter(results.matches) : group.items;
				return {
					...group,
					items: retainCards ? group.items : matches,
					count: matches.length,
					visible: retainCards && matches.length !== group.items.length ? new Set(matches) : null
				};
			})
			.filter(({ items }) => items.length)
	);
	const hasResults = $derived(grouped.some((group) => group.count > 0));

	function toggleCategory(category: string) {
		if (!filtering) return uiStore.toggleCategory(category);
		if (results.collapsed.has(category)) results.collapsed.delete(category);
		else results.collapsed.add(category);
	}

	let filters = $state<ReturnType<typeof ChallengeFilters>>();
	let board = $state<HTMLDivElement>();
	let removedIndex = $state<number | null>(null);

	function toggleSaved(id: number) {
		if (board && scope === 'saved' && bookmarks.ids.has(id)) {
			const cards = board.querySelectorAll<HTMLElement>('[data-challenge-card]');
			removedIndex = Array.from(cards).findIndex(
				(card) => card.dataset.challengeCard === String(id)
			);
		}
		bookmarks.toggle(id);
	}

	// A saved card can disappear while its dialog still owns keyboard focus.
	$effect(() => {
		if (openModal || !board || removedIndex === null) return;
		const buttons = board.querySelectorAll<HTMLButtonElement>(
			'[data-challenge-card] [data-bookmark]'
		);
		const next =
			buttons[removedIndex] ??
			buttons[removedIndex - 1] ??
			board.querySelector<HTMLButtonElement>('button:not([hidden] *)');
		removedIndex = null;
		next?.focus();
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

	function refreshResults() {
		invalidateResults(queryClient);
	}

	async function retryAccess() {
		try {
			await loadUser(true);
			if (isMissingTeam && authState.userMode) toast.error('Solo access is still unavailable.');
		} catch (error) {
			showError(error, 'Could not refresh account details.');
		}
	}
</script>

<svelte:head>
	<title>Challenges - {$siteContent.brand.browserTitle}</title>
</svelte:head>

{#if !isMissingTeam && (!upcoming || author)}
	<div class="mb-6 space-y-4 sm:mb-7 sm:space-y-5 sm:pt-3">
		<ChallengeHeader
			{solved}
			{total}
			{loading}
			refreshing={challengesQuery.isFetching}
			onRefresh={() => void challengesQuery.refetch()}
		/>
		<ChallengeFilters
			bind:this={filters}
			bind:scope
			bind:search
			bind:filterTags
			bind:showHidden
			canSeeHidden={author}
			{allTags}
		/>
	</div>
{/if}

{#if submissionsClosed && !isMissingTeam}
	<div
		class="mb-6 rounded-xl border border-amber-300/60 bg-amber-50/90 px-4 py-3 text-sm text-amber-950 dark:border-amber-600/40 dark:bg-amber-950/25 dark:text-amber-100"
	>
		{#if trainingMode}
			Flag submissions are closed. You can still view challenges and run instances.
		{:else}
			Flag submissions are closed. Challenges and instances remain available for post-CTF access.
		{/if}
	</div>
{/if}

{#if isMissingTeam && authState.userMode}
	<ErrorMessage
		title="Solo challenge access unavailable"
		message={trainingMode
			? 'Your account is missing its solo entry. Retry or contact an administrator if this continues.'
			: 'Your account is missing its solo entry. Retry or contact the organizers if this continues.'}
		onRetry={retryAccess}
	/>
{:else if isMissingTeam}
	<div class="content-reveal flex flex-col items-center justify-center py-20 text-center">
		<div class="mb-6 rounded-full bg-muted/50 p-6">
			<Users class="h-12 w-12 text-muted-foreground opacity-50" />
		</div>
		<h2 class="mb-3 text-3xl font-bold tracking-tight">Team Required</h2>
		<p class="mx-auto mb-8 max-w-md text-lg leading-relaxed text-muted-foreground">
			{trainingMode
				? 'Join or create a team to access the training challenges.'
				: 'You must join or create a team to participate in the CTF and view challenges.'}
		</p>
		<div class="flex gap-4">
			<Button
				href={teamLink}
				class="h-11 px-8 text-base font-semibold shadow-lg shadow-primary/20 transition-all hover:scale-105 active:scale-95"
				>Go to Team Page</Button
			>
		</div>
	</div>
{:else if upcoming && !author}
	<WaitingPage startTime={authState.startTime} {trainingMode} />
{:else if loading && !challenges.length}
	<div role="status" aria-label="Loading challenges" class="space-y-6 sm:space-y-8">
		{#each Array(2) as _}
			<div>
				<div class="flex h-7 items-center gap-2.5">
					<Skeleton class="size-6" /><Skeleton class="h-4 w-24" />
					<div class="mx-1 flex-1 border-t border-border/60"></div>
					<Skeleton class="h-3 w-16" />
				</div>
				<div class={cardGrid}>
					{#each Array(4) as _, i}
						<div
							data-loading-card
							class="flex h-32 flex-col rounded-xl border border-border/75 bg-card p-3.5 shadow-sm sm:h-34 sm:p-4 {i ===
							3
								? 'lg:max-xl:hidden'
								: ''}"
						>
							<div class="mt-0.5 flex items-center justify-between">
								<Skeleton class="h-5 {i % 2 ? 'w-2/3' : 'w-1/2'}" />
								<Skeleton class="size-4" />
							</div>
							<div class="mt-2 flex gap-1.5">
								<Skeleton class="h-5 w-14" />
								{#if i % 2 === 0}<Skeleton class="h-5 w-10" />{/if}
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
	<div bind:this={board} class="content-reveal space-y-6 pb-12 sm:space-y-8">
		{#each grouped as { category, items, solved: solvedInCategory, count, visible } (category)}
			{@const isCollapsed =
				filtering && count > 0
					? results.collapsed.has(category)
					: uiStore.isCategoryCollapsed(category)}
			<section hidden={count === 0}>
				<CategoryHeading
					{category}
					{filtering}
					{count}
					solved={solvedInCategory}
					collapsed={isCollapsed}
					onclick={() => toggleCategory(category)}
				/>
				{#if !isCollapsed}
					<div
						class={cardGrid}
						class:defer-grid={retainCards && !canDragReorder}
						style:--card-count={count}
					>
						{#each items as ch (ch.id)}
							{@const shown = !visible || visible.has(ch)}
							<div
								hidden={!shown}
								role="group"
								aria-label={`Challenge card ${ch.name}`}
								class="group relative min-w-0 transition-all duration-200 {reorder.source?.id ===
								ch.id
									? 'scale-[0.98] opacity-40'
									: ''} {reorder.targetId === ch.id
									? 'rounded-xl ring-2 ring-primary ring-offset-2'
									: ''}"
								ondragover={(e) => reorder.over(e, ch)}
								ondragleave={(e) => reorder.leave(e, ch)}
								ondrop={(e) => reorder.drop(e, ch, items)}
								data-challenge-card={shown ? ch.id : undefined}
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
									place={podium.places.get(ch.id)}
									countdown={countdowns[ch.id] ?? 0}
									onclick={() => openChallenge(ch)}
								/>
								<ChallengeBookmark
									name={ch.name}
									saved={bookmarks.ids.has(ch.id)}
									onclick={() => toggleSaved(ch.id)}
									class="absolute top-1.5 right-1.5 sm:top-2 sm:right-2"
								/>
							</div>
						{/each}
					</div>
				{/if}
			</section>
		{/each}
		{#if !hasResults}
			<div class="flex flex-col items-center gap-3 py-16 text-center">
				{#if scope === 'saved' && !bookmarks.ids.size}
					<Bookmark class="size-7 text-muted-foreground" />
					<p class="font-semibold">No saved challenges yet</p>
					<p class="text-sm text-muted-foreground">
						Use the bookmark on a card to save it in this browser.
					</p>
				{:else}
					<SearchX class="size-7 text-muted-foreground" />
					<p class="text-muted-foreground">No challenges found.</p>
				{/if}
				{#if filtering || !showHidden}
					<Button variant="outline" size="sm" onclick={() => filters?.clearFilters()}
						>Show all challenges</Button
					>
				{/if}
			</div>
		{/if}
	</div>
{/if}

{#if selectedChallenge}
	<ChallengeModal
		challenge={selectedChallenge}
		bind:open={openModal}
		canEdit={author}
		saved={bookmarks.ids.has(selectedChallenge.id)}
		onbookmark={() => selectedChallenge && toggleSaved(selectedChallenge.id)}
		onSolved={refreshResults}
		onSolves={podium.onSolves}
		onRepeated={refreshResults}
		countdown={countdowns[selectedChallenge.id] ?? 0}
		{submissionsClosed}
	/>
{/if}

<style>
	/* Skip offscreen categories as a unit. Reserve the same row heights and
	   gaps as the visible grid, leaving room for shadows and keyboard focus. */
	@supports (height: round(up, 1px, 1px)) and (overflow-clip-margin: 1rem) {
		.defer-grid {
			--columns: 1;
			--gap: 0.75rem;
			--card-height: 8rem;
			--rows: round(up, var(--card-count) / var(--columns), 1);
			content-visibility: auto;
			overflow-clip-margin: 1rem;
			contain-intrinsic-block-size: calc(
				var(--rows) * (var(--card-height) + var(--gap)) - var(--gap)
			);
		}

		@media (min-width: 40rem) {
			.defer-grid {
				--columns: 2;
				--gap: 1rem;
				--card-height: 8.5rem;
			}
		}

		@media (min-width: 64rem) {
			.defer-grid {
				--columns: 3;
			}
		}

		@media (min-width: 80rem) {
			.defer-grid {
				--columns: 4;
			}
		}
	}
</style>
