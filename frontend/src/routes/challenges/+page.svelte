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
	import { createViewport, LARGE_BOARD } from '$lib/utils/viewport.svelte';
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
	import CardIcon from '$lib/components/challenges/CardIcon.svelte';
	import { Users, Ellipsis, SearchX } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button/index.js';
	import Skeleton from '$lib/components/ui/skeleton/decoration.svelte';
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
	import PageTitle from '$lib/components/PageTitle.svelte';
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
	const startsAt = $derived(Date.parse(authState.startTime ?? ''));
	const endsAt = $derived(Date.parse(authState.endTime ?? ''));
	const ended = $derived(authState.ready && endsAt <= now);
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
		// If the preload already failed, show its error and let the player retry.
		retryOnMount: !$page.data?.prefetchedChallenges,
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
		const deadlines: number[] = [];
		for (const { instanceExpiresAt } of challenges) {
			if (instanceExpiresAt) deadlines.push(instanceExpiresAt);
		}
		return deadlines;
	});

	// The clock may have been idle before the first instance was created.
	$effect(() => {
		if (countdownEnds.length) now = Date.now();
	});

	// Only tick once per second while a player has a running instance.
	$effect(() => {
		let nextExpiry = Infinity;
		for (const end of countdownEnds) {
			if (end > now && end < nextExpiry) nextExpiry = end;
		}
		const opening = upcoming && !author && !isMissingTeam;
		const nextBoundary = Math.min(
			startsAt > now ? startsAt : Infinity,
			endsAt > now ? endsAt : Infinity
		);
		const ticking = Number.isFinite(nextExpiry);
		if (!ticking && !Number.isFinite(nextBoundary)) return;
		const timer = setTimeout(
			() => {
				now = Date.now();
				// Refresh account access once at opening, even without a visible countdown.
				if (opening && now >= startsAt) {
					void loadUser(true).catch(() => {});
				}
				if (now >= nextExpiry) {
					void challengesQuery.refetch({ cancelRefetch: false });
				}
			},
			Math.min(Math.max(0, nextBoundary - Date.now()), ticking ? 1000 : 2_147_483_647)
		);
		return () => clearTimeout(timer);
	});

	// Only cards with a deadline need to subscribe to the one-second clock.
	function countdown(end?: number) {
		return end ? Math.max(0, Math.ceil((end - now) / 1000)) : 0;
	}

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
		groupByCategory(challenges, admin && fixedOrderEnabled)
			.map(([category, entries]) => {
				const items = author && !showHidden ? entries.filter((entry) => !entry.hidden) : entries;
				const solved = items.filter((item) => item.solved).length;
				return { category, items, solved, count: items.length, visible: null };
			})
			.filter(({ count }) => count > 0)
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
	// Stable shells preserve ordering and scroll geometry across searches.
	const createItem = createViewport();
	const largeBoard = $derived(total >= LARGE_BOARD);
	const noMatches: ReadonlySet<Challenge> = new Set();
	const grouped = $derived.by(() => {
		if (!filtering) return categories;
		const { matches } = results;
		return categories
			.map((group) => {
				const found = group.items.filter(matches);
				// Reuse the full category and the empty visibility set across keystrokes.
				if (found.length === group.count) return group;
				const visible = largeBoard ? (found.length ? new Set(found) : noMatches) : null;
				return { ...group, items: largeBoard ? group.items : found, count: found.length, visible };
			})
			.filter(({ items }) => items.length);
	});
	const matchCount = $derived(grouped.reduce((sum, group) => sum + group.count, 0));
	// A single result can be interactive immediately, before the next viewport callback.
	const singleMatch = $derived(matchCount === 1);

	function toggleCategory(category: string) {
		if (!filtering) return uiStore.toggleCategory(category);
		if (results.collapsed.has(category)) results.collapsed.delete(category);
		else results.collapsed.add(category);
	}

	let filters = $state<ReturnType<typeof ChallengeFilters>>();
	let board = $state<HTMLDivElement>();
	let removedCard = $state<{ index: number; bookmark: boolean } | null>(null);

	function rememberCard(id: number, bookmark: boolean) {
		const cards = board?.querySelectorAll<HTMLElement>('[data-challenge-card]');
		if (!cards) return;
		const index = Array.from(cards).findIndex((card) => card.dataset.challengeCard === String(id));
		if (index >= 0) removedCard = { index, bookmark };
	}

	function toggleSaved(id: number) {
		if (scope === 'saved' && bookmarks.ids.has(id)) rememberCard(id, true);
		bookmarks.toggle(id);
	}

	// The refreshed list can arrive on either side of dialog dismissal. Only
	// follow the disappearing card if the dialog or that card still owns focus.
	$effect.pre(() => {
		if (scope !== 'unsolved') return;
		const list = challenges;
		untrack(() => {
			const focused = document.activeElement?.closest<HTMLElement>('[data-challenge-card]');
			const id = selectedId ?? Number(focused?.dataset.challengeCard);
			if (id && list.some((card) => card.id === id && card.solved)) rememberCard(id, false);
		});
	});

	$effect(() => {
		if (selectedId !== null || !board || !removedCard) return;
		const { index, bookmark } = removedCard;
		const cards = board.querySelectorAll<HTMLElement>('[data-challenge-card]');
		const nextCard = cards[Math.min(index, cards.length - 1)];
		const next =
			nextCard?.querySelector<HTMLButtonElement>(
				bookmark ? '[data-bookmark], [data-preview]' : 'button:not([data-bookmark])'
			) ?? board.querySelector<HTMLButtonElement>('button:not([hidden] *)');
		removedCard = null;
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
		// Start fetching the renderer before mounting the dialog. Markdown
		// still handles loading and falls back to plain text on failure.
		if (ch.description) void import('$lib/utils/markdown').catch(() => {});
		selectedId = ch.id;
		openModal = true;
	}

	$effect(() => {
		if (!selectedChallenge) {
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

<PageTitle value={`Challenges - ${$siteContent.brand.browserTitle}`} />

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
					<div class={cardGrid} {...reorder.targets(items)}>
						{#each items as ch (ch.id)}
							{@const shown = !visible || visible.has(ch)}
							{@const item = largeBoard ? createItem() : undefined}
							<div
								{@attach item?.observe}
								hidden={!shown}
								role="group"
								aria-label={`Challenge card ${ch.name}`}
								class="group relative min-w-0 transition-all duration-200 {reorder.source?.id ===
								ch.id
									? 'scale-[0.98] opacity-40'
									: ''} {reorder.targetId === ch.id
									? 'rounded-xl ring-2 ring-primary ring-offset-2'
									: ''}"
								data-challenge-card={shown ? ch.id : undefined}
							>
								{#if shown && item && !singleMatch && !item.near && reorder.source?.id !== ch.id && selectedId !== ch.id}
									<button
										type="button"
										data-preview
										class="block h-[var(--item-height,8rem)] w-full truncate rounded-xl border bg-card px-4 text-left font-semibold sm:h-[var(--item-height,8.5rem)]"
										onfocusin={item.reveal}
										onclick={() => openChallenge(ch)}>{ch.name}</button
									>
								{:else if shown}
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
										countdown={countdown(ch.instanceExpiresAt)}
										onclick={() => openChallenge(ch)}
									/>
									<ChallengeBookmark
										name={ch.name}
										saved={bookmarks.ids.has(ch.id)}
										onclick={() => toggleSaved(ch.id)}
										class="absolute top-1.5 right-1.5 sm:top-2 sm:right-2"
									/>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</section>
		{/each}
		{#if !matchCount}
			<div class="flex flex-col items-center gap-3 py-16 text-center">
				{#if scope === 'saved' && !bookmarks.ids.size}
					<CardIcon name="bookmark" class="size-7 text-muted-foreground" />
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
		onClosed={() => {
			if (!openModal) selectedId = null;
		}}
		canEdit={author}
		saved={bookmarks.ids.has(selectedChallenge.id)}
		onbookmark={() => selectedChallenge && toggleSaved(selectedChallenge.id)}
		onSolved={refreshResults}
		onSolves={podium.onSolves}
		onRepeated={refreshResults}
		countdown={countdown(selectedChallenge.instanceExpiresAt)}
		{submissionsClosed}
	/>
{/if}
