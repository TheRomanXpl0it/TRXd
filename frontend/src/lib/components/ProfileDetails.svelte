<script lang="ts">
	import { Tabs } from 'bits-ui';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { CalendarDays, LayoutGrid, List } from '@lucide/svelte';
	import { tick } from 'svelte';
	import type { Solve, Team, User } from '$lib/types';
	import { authState } from '$lib/stores/auth';
	import { siteContent } from '$lib/site-content';
	import { categoryProgress, solveHistory } from '$lib/utils/profile';
	import ErrorMessage from './ui/error-message.svelte';
	import ProfileBadges from './ProfileBadges.svelte';
	import ProfileEditor from './ProfileEditor.svelte';
	import ProfileHeader from './ProfileHeader.svelte';
	import ProfileStats from './ProfileStats.svelte';
	import CategoryBreakdown from './CategoryBreakdown.svelte';
	import ProfileActivity from './ProfileActivity.svelte';
	import SolvesTable from './SolvesTable.svelte';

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

	const tabs = [
		{ id: 'overview', label: 'Overview', icon: LayoutGrid },
		{ id: 'solves', label: 'Solves', icon: List }
	];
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

	let active = $state('overview');
	let category = $state('');
	let solver = $state('');
	let tabBar: HTMLDivElement;
	let editor = $state<ProfileEditor>();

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
		onEdit={onSave ? () => editor?.open() : undefined}
	/>
	{#if onSave && profile}
		<ProfileEditor bind:this={editor} {profile} {isTeam} {onSave} />
	{/if}

	<ProfileStats {score} {solves} {history} {categories} {loading} {emptyLink} {unavailable} />

	<Tabs.Root bind:value={active} class="min-w-0 space-y-4 sm:space-y-5">
		<div
			bind:this={tabBar}
			class="flex min-w-0 scroll-mt-24 items-center justify-between gap-2 border-b"
		>
			<Tabs.List
				aria-label={isTeam ? 'Team sections' : 'Account sections'}
				class="flex shrink-0 gap-4 sm:gap-5"
			>
				{#each tabs as tab}
					<Tabs.Trigger
						value={tab.id}
						disabled={!profile}
						class="-mb-px inline-flex h-11 items-center gap-2 border-b-2 border-transparent px-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-[state=active]:border-teal-500 data-[state=active]:text-foreground"
					>
						<tab.icon class="size-4" />
						{tab.label}
					</Tabs.Trigger>
				{/each}
			</Tabs.List>
			{#if badges.length}
				<ProfileBadges {badges} shared={!!affiliation} />
			{/if}
		</div>
		{#if teamError}
			<ErrorMessage title="Error loading team data" message={teamError} {onRetry} />
		{/if}
		{#if !unavailable}
			<Tabs.Content value="overview" class="min-w-0">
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
			</Tabs.Content>
			<Tabs.Content value="solves" class="min-w-0">
				{#if active === 'solves'}
					<div class="content-reveal overflow-clip rounded-xl border bg-card shadow-sm">
						{#if noTeam && !solves.length}
							<div class="p-8 text-center text-sm text-muted-foreground">
								This user has not joined a team yet.
							</div>
						{:else}
							<SolvesTable {solves} {members} {loading} bind:category bind:solver />
						{/if}
					</div>
				{/if}
			</Tabs.Content>
		{/if}
	</Tabs.Root>
</div>
