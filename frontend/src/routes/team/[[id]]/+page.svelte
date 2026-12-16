<script lang="ts">
	import { page } from '$app/stores';
	import Spinner from '$lib/components/ui/spinner/spinner.svelte';
	import { Users, Pencil, Mail, Medal, Calendar } from '@lucide/svelte';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';

	import SolveListTable from '$lib/components/team/TeamScoreboard.svelte';
	import TeamJoinCreate from '$lib/components/team/TeamJoinCreate.svelte';
	import { getTeam, updateTeam } from '$lib/team';
	import { Button } from '$lib/components/ui/button/index.js';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import CountrySelect from '$lib/components/ui/country-select.svelte';
	import ProfileSkeleton from '$lib/components/ProfileSkeleton.svelte';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import ProfileDetails from '$lib/components/ProfileDetails.svelte';
	import CountryFlag from '$lib/components/ui/country-flag.svelte';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import NotFound from '$lib/components/NotFound.svelte';
	import { getCountryByIso3 } from '$lib/utils/countries';
	import { showSuccess, showError } from '$lib/utils/toast';
	import { formatDateTime24h } from '$lib/utils/formatting';
	import { createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { authState, loadUser } from '$lib/stores/auth';
	import { siteContent } from '$lib/site-content';

	const currentTeamId = $derived.by(() => {
		if (!authState.ready) return null;
		const routeKey = normalizeKey($page.params.id);
		const fallbackKey = normalizeKey(authState.user?.team_id);
		const effectiveKey = routeKey ?? fallbackKey;
		return effectiveKey ? validateId(effectiveKey) : null;
	});

	const teamQuery = createQuery(() => ({
		queryKey: ['team', currentTeamId],
		queryFn: () => getTeam(currentTeamId!),
		enabled: currentTeamId !== null && !authState.userMode,
		staleTime: 10_000
	}));

	const team = $derived(teamQuery.data ?? null);
	const loading = $derived(teamQuery.isLoading && currentTeamId !== null);
	const teamError = $derived(teamQuery.error?.message ?? null);

	const isOwnTeam = $derived(
		authState.user && team && String(authState.user.team_id) === String(team.id)
	);

	function normalizeKey(x: unknown): string | null {
		const s = String(x ?? '').trim();
		return s ? s : null;
	}

	function validateId(key: string): number | null {
		// Only allow positive integers
		if (/^\d+$/.test(key)) {
			const num = Number(key);
			return num > 0 ? num : null;
		}
		return null;
	}

	const queryClient = useQueryClient();

	let editTeamOpen = $state(false);
	let editTeamName = $state('');
	let editTeamCountry = $state('');
	let savingTeam = $state(false);

	function openEditTeam() {
		editTeamName = team?.name ?? '';
		editTeamCountry = team?.country?.toUpperCase() ?? '';
		editTeamOpen = true;
	}

	async function handleSaveTeam() {
		if (!team || !editTeamName.trim()) return;
		savingTeam = true;
		try {
			await updateTeam(team.id, editTeamName.trim(), editTeamCountry.trim());
			await loadUser(true);
			await queryClient.invalidateQueries({ queryKey: ['team'] });
			queryClient.invalidateQueries({ queryKey: ['teams'] });
			queryClient.invalidateQueries({ queryKey: ['scoreboard'] });
			showSuccess('Team updated successfully.');
			editTeamOpen = false;
		} catch (err: any) {
			showError(err, 'Failed to update team.');
		} finally {
			savingTeam = false;
		}
	}
</script>

<svelte:head>
	{#if authState.userMode}
		<title>404 Not Found</title>
	{:else}
		<title>{team?.name ? `${team.name} - ` : 'Team - '}{$siteContent.brand.browserTitle}</title>
	{/if}
</svelte:head>

{#if authState.userMode}
	<NotFound status={404} />
{:else if !authState.ready || loading}
	<ProfileSkeleton label="Loading team" team />
{:else if teamError && !team}
	<div class="mx-auto max-w-5xl py-2 sm:py-6">
		<ErrorMessage
			title="Error loading team"
			message={teamError}
			onRetry={() => teamQuery.refetch()}
		/>
	</div>
{:else if !team}
	<TeamJoinCreate />
{:else}
	<div class="content-reveal mx-auto max-w-5xl space-y-6 py-2 sm:py-6">
		<!-- Hero Card -->
		<Card.Root
			class="overflow-hidden border-0 bg-gradient-to-br from-muted/20 to-background py-0 shadow-sm"
		>
			<Card.Content class="p-5 sm:p-6">
				<div class="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
					<!-- Avatar with Country Badge -->
					<div class="relative h-20 w-20 shrink-0">
						<div
							class="h-full w-full overflow-hidden rounded-full border-4 border-background bg-background shadow-md"
						>
							<GeneratedAvatar seed={team.name} class="h-full w-full" />
						</div>
						{#if team.country}
							{@const country = getCountryByIso3(team.country)}
							{#if country?.iso2}
								<div
									class="absolute -right-1 -bottom-1 h-7 w-7 overflow-hidden rounded-full border-2 border-white shadow-md dark:border-gray-800"
								>
									<CountryFlag
										country={country.iso2}
										width={28}
										height={28}
										class="h-full w-full object-cover"
									/>
								</div>
							{/if}
						{/if}
					</div>

					<div class="min-h-21 max-w-full min-w-0 flex-1 space-y-1.5 wrap-anywhere sm:min-h-22">
						<!-- Role Tag above name -->
						{#if team.role && team.role !== 'User'}
							<div>
								<span
									class="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tracking-wider text-primary uppercase"
								>
									{team.role}
								</span>
							</div>
						{/if}

						<!-- Team Name + Pencil Button -->
						<div class="flex items-center gap-2">
							<h1 class="min-w-0 text-2xl font-bold tracking-tight sm:text-3xl">{team.name}</h1>
							{#if isOwnTeam}
								<Button
									variant="ghost"
									size="icon"
									class="h-7 w-7 shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
									onclick={openEditTeam}
									aria-label="Edit team profile"
								>
									<Pencil class="h-3.5 w-3.5" />
								</Button>
							{/if}
						</div>

						<!-- Country (normal row below team name) -->
						{#if team.country}
							{@const country = getCountryByIso3(team.country)}
							<div class="flex items-center gap-1.5 text-sm text-muted-foreground">
								{#if country?.iso2}
									<CountryFlag
										country={country.iso2}
										width={16}
										height={16}
										class="rounded-sm object-cover"
									/>
								{/if}
								<span>{country?.label ?? team.country}</span>
							</div>
						{/if}

						<!-- Email -->
						{#if team.email}
							<div class="flex items-center gap-1.5 text-sm text-muted-foreground">
								<Mail class="h-3.5 w-3.5 shrink-0" />
								<span>{team.email}</span>
							</div>
						{/if}

						<!-- Members Count -->
						<div class="flex items-center gap-1.5 text-sm text-muted-foreground">
							<Users class="h-3.5 w-3.5 shrink-0" />
							<span
								>{team.members?.length ?? 0}
								{team.members?.length === 1 ? 'member' : 'members'}</span
							>
						</div>

						<!-- Joined / Created Date with icon and day -->
						{#if team.joined_at || team.created_at}
							{@const teamDate = team.joined_at ?? team.created_at ?? ''}
							<div class="flex items-center gap-1.5 text-sm text-muted-foreground">
								<Calendar class="h-3.5 w-3.5 shrink-0" />
								<span>{formatDateTime24h(teamDate)}</span>
							</div>
						{/if}

						<!-- Settings link -->
						{#if isOwnTeam}
							<div class="pt-1">
								<a
									href="/settings/team"
									class="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
								>
									Settings
								</a>
							</div>
						{/if}
					</div>

					<!-- Key Stats -->
					<div
						class="mt-2 flex w-full justify-between gap-8 border-t border-border pt-4 sm:mt-0 sm:w-auto sm:justify-end sm:border-t-0 sm:border-l sm:pt-0 sm:pl-8"
					>
						<div class="text-center sm:text-right">
							<p class="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
								Total Score
							</p>
							<p class="font-mono text-3xl font-bold tracking-tight tabular-nums">
								{team.score?.toLocaleString() ?? 0}
							</p>
						</div>
						<div class="text-center sm:text-right">
							<p class="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
								Solves
							</p>
							<p class="font-mono text-3xl font-bold tracking-tight tabular-nums">
								{team.solves?.length ?? 0}
							</p>
						</div>
					</div>
				</div>

				{#if Array.isArray(team.badges) && team.badges.length > 0}
					<div class="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-4">
						<span class="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
							>Badges</span
						>
						<div class="flex flex-wrap gap-2">
							{#each team.badges as badge}
								<Tooltip.Root>
									<Tooltip.Trigger
										class="inline-flex cursor-help items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
									>
										<Medal class="mr-1 h-3 w-3" />
										{badge.name}
									</Tooltip.Trigger>
									<Tooltip.Content>
										<p>{badge.description}</p>
									</Tooltip.Content>
								</Tooltip.Root>
							{/each}
						</div>
					</div>
				{/if}
			</Card.Content>
		</Card.Root>

		<ProfileDetails profile={team} label="Team sections">
			{#snippet members()}
				<Card.Root class="border-0 bg-card shadow-sm lg:col-span-7">
					<Card.Header class="pb-2">
						<Card.Title class="text-sm font-medium tracking-wider text-muted-foreground uppercase"
							>Team Members</Card.Title
						>
					</Card.Header>
					<Card.Content>
						{#if team.members && team.members.length > 0}
							<div class="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
								{#each team.members as member}
									<a
										href={`/account/${member.id}`}
										class="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-muted/50"
									>
										<GeneratedAvatar seed={member.name} size={40} />
										<div class="min-w-0">
											<div class="truncate text-sm font-medium">{member.name}</div>
											<div class="text-xs text-muted-foreground">{member.role}</div>
										</div>
									</a>
								{/each}
							</div>
						{:else}
							<p class="text-sm text-muted-foreground">No members found.</p>
						{/if}
					</Card.Content>
				</Card.Root>
			{/snippet}
			<SolveListTable {team} />
		</ProfileDetails>
	</div>

	{#if isOwnTeam}
		<Dialog.Root bind:open={editTeamOpen}>
			<Dialog.Content class="sm:max-w-[425px]">
				<Dialog.Header>
					<Dialog.Title>Edit team profile</Dialog.Title>
					<Dialog.Description>Update your team's display name and nationality.</Dialog.Description>
				</Dialog.Header>
				<div class="space-y-4 py-4">
					<div class="space-y-2">
						<Label for="edit-team-name">Team name</Label>
						<Input id="edit-team-name" bind:value={editTeamName} placeholder="Enter team name" />
					</div>
					<div class="space-y-2">
						<Label for="edit-team-country">Nationality</Label>
						<CountrySelect id="edit-team-country" bind:value={editTeamCountry} />
					</div>
				</div>
				<Dialog.Footer>
					<Button variant="ghost" onclick={() => (editTeamOpen = false)}>Cancel</Button>
					<Button onclick={handleSaveTeam} disabled={savingTeam || !editTeamName.trim()}>
						{#if savingTeam}
							<Spinner class="mr-2 h-4 w-4" />
							Saving...
						{:else}
							Save changes
						{/if}
					</Button>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	{/if}
{/if}
