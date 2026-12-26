<script lang="ts">
	import { useQueryClient } from '@tanstack/svelte-query';
	import { CalendarDays, LayoutGrid, List } from '@lucide/svelte';
	import { tick } from 'svelte';
	import type { Solve, Team, User } from '$lib/types';
	import { authState } from '$lib/stores/auth';
	import { siteContent } from '$lib/site-content';
	import { categoryProgress, solveHistory } from '$lib/utils/profile';
	import ErrorMessage from './ui/error-message.svelte';
	import ProfileBadges from './ProfileBadges.svelte';
	import type ProfileEditor from './ProfileEditor.svelte';
	import { showError } from '$lib/utils/toast';
	import LoadingSection from './LoadingSection.svelte';
	import ProfileHeader from './ProfileHeader.svelte';
	import ProfileStats from './ProfileStats.svelte';
	import CategoryBreakdown from './CategoryBreakdown.svelte';
	import ProfileActivity from './ProfileActivity.svelte';

	let {
		profile,
		solves,
		members,
		affiliation,
		loadingTeam = false,
		teamError,
		onRetry,
		onSave,
		noTeam = false
	}: {
		profile: Team | User | null;
		solves: Solve[];
		members?: User[];
		affiliation?: Team | null;
		loadingTeam?: boolean;
		teamError?: string;
		onRetry?: () => void;
		onSave?: (name: string, country: string) => Promise<unknown>;
		noTeam?: boolean;
	} = $props();

	const uid = $props.id();
	const tabs = [
		{ id: 'overview', label: 'Overview', icon: LayoutGrid },
		{ id: 'solves', label: 'Solves', icon: List }
	] as const;
	const isTeam = $derived(members !== undefined);
	const badges = $derived(affiliation?.badges ?? profile?.badges ?? []);
	const unavailable = $derived(!!teamError && !solves.length);
	const loading = $derived(!profile || (loadingTeam && !solves.length));
	const client = useQueryClient();
	let now = $state(Date.now());
	const start = $derived(Date.parse(authState.startTime ?? ''));
	const upcoming = $derived(start > now);
	// A tab opened before the event may have cached an empty challenge list.
	$effect(() => {
		if (!upcoming || !profile) return;
		const timer = setTimeout(
			() => {
				now = Date.now();
				if (now < start) return;
				void client.invalidateQueries({ queryKey: ['team'] });
				if (!isTeam) void client.invalidateQueries({ queryKey: ['user'] });
			},
			Math.min(start - now, 2_147_483_647)
		);
		return () => clearTimeout(timer);
	});
	const emptyLink = $derived(
		onSave && !solves.length && !upcoming ? (noTeam ? '/team' : '/challenges') : undefined
	);
	const totals = $derived(
		profile?.total_category_challenges?.length
			? profile.total_category_challenges
			: affiliation?.total_category_challenges
	);
	const categories = $derived(categoryProgress(solves, upcoming ? [] : totals));
	const history = $derived(solveHistory(solves));
	const score = $derived(
		profile?.score ??
			(loading || unavailable || solves.some((s) => s.points == null)
				? undefined
				: solves.reduce((sum, s) => sum + Number(s.points), 0))
	);

	let active = $state<(typeof tabs)[number]['id']>('overview');
	let category = $state('');
	let solver = $state('');
	let tabBar: HTMLDivElement;
	let Editor = $state.raw<typeof ProfileEditor>();
	let editor = $state<ProfileEditor>();
	let opening = $state(false);

	async function edit() {
		if (Editor) return editor?.open();
		if (opening) {
			opening = false;
			return;
		}
		opening = true;
		try {
			Editor = (await import('./ProfileEditor.svelte')).default;
			await tick();
			if (opening) editor?.open();
		} catch (error) {
			if (opening) showError(error, 'Could not load the profile editor.');
		} finally {
			opening = false;
		}
	}

	function moveTab(event: KeyboardEvent, index: number) {
		let next: number;
		switch (event.key) {
			case 'Home':
				next = 0;
				break;
			case 'End':
				next = tabs.length - 1;
				break;
			case 'ArrowRight':
				next = (index + 1) % tabs.length;
				break;
			case 'ArrowLeft':
				next = (index + tabs.length - 1) % tabs.length;
				break;
			default:
				return;
		}
		event.preventDefault();
		active = tabs[next].id;
		tabBar.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next].focus({ preventScroll: true });
	}

	async function showSolves(filter: { category?: string; member?: number }) {
		category = filter.category ?? '';
		solver = filter.member == null ? '' : String(filter.member);
		active = 'solves';
		await tick();
		tabBar
			.querySelector<HTMLButtonElement>('[aria-selected="true"]')
			?.focus({ preventScroll: true });
		if (tabBar.getBoundingClientRect().top < 80) tabBar.scrollIntoView?.({ block: 'start' });
	}
</script>

<div class="min-w-0 space-y-4 sm:space-y-6 sm:py-3" class:content-reveal={!!profile}>
	{#if !profile}
		<span class="sr-only" role="status" aria-label={isTeam ? 'Loading team' : 'Loading profile'}
			>Loading</span
		>
	{/if}
	<ProfileHeader
		{profile}
		{isTeam}
		{affiliation}
		{loadingTeam}
		onEdit={onSave ? edit : undefined}
		bind:opening
	/>
	{#if Editor && onSave && profile}
		<Editor bind:this={editor} {profile} {isTeam} {onSave} />
	{/if}

	<ProfileStats {score} {solves} {history} {categories} {loading} {emptyLink} {unavailable} />

	<div class="min-w-0 space-y-4 sm:space-y-5">
		<div
			bind:this={tabBar}
			class="flex min-w-0 scroll-mt-24 items-center justify-between gap-2 border-b"
		>
			<div
				role="tablist"
				aria-label={isTeam ? 'Team sections' : 'Account sections'}
				class="flex shrink-0 gap-4 sm:gap-5"
			>
				{#each tabs as tab, i}
					<button
						type="button"
						role="tab"
						id="{uid}-{tab.id}"
						aria-selected={active === tab.id}
						aria-controls="{uid}-{tab.id}-panel"
						tabindex={active === tab.id ? 0 : -1}
						disabled={!profile}
						onclick={() => (active = tab.id)}
						onkeydown={(event) => moveTab(event, i)}
						class="-mb-px inline-flex h-11 items-center gap-2 border-b-2 border-transparent px-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-selected:border-teal-500 aria-selected:text-foreground"
					>
						<tab.icon class="size-4" />
						{tab.label}
					</button>
				{/each}
			</div>
			{#if badges.length}
				<ProfileBadges {badges} shared={!!affiliation} />
			{/if}
		</div>
		{#if teamError}
			<ErrorMessage title="Error loading team data" message={teamError} {onRetry} />
		{/if}
		{#if !unavailable}
			<div
				role="tabpanel"
				id="{uid}-overview-panel"
				aria-labelledby="{uid}-overview"
				hidden={active !== 'overview'}
				tabindex="0"
				class="min-w-0"
			>
				{#if active === 'overview'}
					<div
						class="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)] lg:gap-5 lg:has-[[aria-expanded=true]]:items-start"
					>
						{#if upcoming}
							<div
								class="flex min-h-44 items-center justify-center gap-2 rounded-xl border bg-card p-5 text-sm text-muted-foreground"
								class:col-span-full={!members}
							>
								<CalendarDays class="size-4 shrink-0" />
								{$siteContent.features.trainingMode
									? 'Category stats will appear when challenges open.'
									: 'Category stats will appear when the competition starts.'}
							</div>
						{:else}
							<CategoryBreakdown
								{categories}
								{loading}
								onSelect={(category) => showSolves({ category })}
							/>
						{/if}
						{#if !upcoming || members}
							<ProfileActivity
								{members}
								{solves}
								{history}
								{loading}
								onSelect={(member) => showSolves({ member })}
							/>
						{/if}
					</div>
				{/if}
			</div>
			<div
				role="tabpanel"
				id="{uid}-solves-panel"
				aria-labelledby="{uid}-solves"
				hidden={active !== 'solves'}
				tabindex="0"
				class="min-w-0"
			>
				{#if active === 'solves'}
					<div class="content-reveal overflow-clip rounded-xl border bg-card shadow-sm">
						{#if noTeam && !solves.length}
							<div class="p-8 text-center text-sm text-muted-foreground">
								This user has not joined a team yet.
							</div>
						{:else}
							{#await import('./SolvesTable.svelte')}
								<LoadingSection label="Loading solve history" />
							{:then module}
								<module.default {solves} {history} {members} {loading} bind:category bind:solver />
							{:catch error}
								<ErrorMessage
									title="Could not load solve history"
									message={error.message}
									onRetry={() => location.reload()}
								/>
							{/await}
						{/if}
					</div>
				{/if}
			</div>
		{/if}
	</div>
</div>
