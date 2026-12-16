<script lang="ts">
	import { page } from '$app/stores';
	import { authState, loadUser } from '$lib/stores/auth';
	import Spinner from '$lib/components/ui/spinner/spinner.svelte';
	import { getTeam } from '$lib/team';
	import { getUserData, updateUser } from '$lib/user';
	import Solvelist from '$lib/components/account/AccountScoreboard.svelte';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Mail, Users, Pencil, Medal, Calendar } from '@lucide/svelte';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import { createQuery, useQueryClient } from '@tanstack/svelte-query';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import CountrySelect from '$lib/components/ui/country-select.svelte';
	import ProfileSkeleton from '$lib/components/ProfileSkeleton.svelte';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import ProfileDetails from '$lib/components/ProfileDetails.svelte';
	import CountryFlag from '$lib/components/ui/country-flag.svelte';
	import { getCountryByIso3 } from '$lib/utils/countries';
	import { showSuccess, showError } from '$lib/utils/toast';
	import { formatDateTime24h } from '$lib/utils/formatting';
	import { siteContent } from '$lib/site-content';

	// Derive currentUserId from params/user
	const currentUserId = $derived.by(() => {
		if (!authState.ready) return null;

		const routeKey = normalizeKey($page.params.id);
		if (routeKey) return validateId(routeKey);

		// Fallback to own profile
		if (!authState.user) return null;
		const fallbackKey = authState.userMode ? authState.user.team_id : authState.user.id;

		return fallbackKey ? validateId(String(fallbackKey)) : null;
	});

	function normalizeKey(x: unknown): string | null {
		const s = String(x ?? '').trim();
		return s ? s : null;
	}

	function validateId(key: string): number | null {
		if (/^\d+$/.test(key)) {
			const num = Number(key);
			return num > 0 ? num : null;
		}
		return null;
	}

	const userQuery = createQuery(() => ({
		queryKey: ['user', currentUserId, authState.userMode],
		queryFn: () => getUserData(currentUserId!, authState.userMode),
		enabled: currentUserId !== null,
		staleTime: 10_000
	}));

	const userVerboseData = $derived(userQuery.data ?? null);

	// Derive currentTeamId from user data
	const currentTeamId = $derived.by(() => {
		if (authState.userMode || !userVerboseData) return null;
		return userVerboseData?.team_id ?? null;
	});

	const teamQuery = createQuery(() => ({
		queryKey: ['team', currentTeamId],
		queryFn: () => getTeam(currentTeamId!),
		enabled: currentTeamId !== null && !authState.userMode,
		staleTime: 10_000
	}));

	const team = $derived(teamQuery.data ?? null);

	// A slower team lookup should only block the information that depends on it.
	const loading = $derived(currentUserId !== null && userQuery.isLoading && !userVerboseData);
	const teamLoading = $derived(currentTeamId !== null && teamQuery.isLoading && !team);
	const teamError = $derived(teamQuery.error?.message);

	const isOwnProfile = $derived.by(() => {
		if (!authState.user || !userVerboseData) return false;
		if (authState.userMode) {
			return String(authState.user.team_id) === String(userVerboseData.id);
		}
		return String(authState.user.id) === String(userVerboseData.id);
	});

	const solves = $derived(
		authState.userMode
			? (userVerboseData?.solves ?? [])
			: (team?.solves?.filter((solve) => String(solve.user_id) === String(userVerboseData?.id)) ??
					[])
	);

	const displayBadges = $derived.by(() => {
		if (authState.userMode && userVerboseData?.badges && userVerboseData.badges.length > 0)
			return userVerboseData.badges;
		if (!authState.userMode && team?.badges && team.badges.length > 0) return team.badges;
		return [];
	});

	const queryClient = useQueryClient();

	let editProfileOpen = $state(false);
	let editName = $state('');
	let editCountryCode = $state('');
	let savingProfile = $state(false);

	function openEditProfile() {
		editName = userVerboseData?.name ?? '';
		editCountryCode = userVerboseData?.country?.toUpperCase?.() ?? '';
		editProfileOpen = true;
	}

	async function handleSaveProfile() {
		if (!authState.user || !editName.trim()) return;
		savingProfile = true;
		try {
			await updateUser(authState.user.id, editName.trim(), editCountryCode.trim());
			await loadUser(true);
			await queryClient.invalidateQueries({ queryKey: ['user'] });
			queryClient.invalidateQueries({ queryKey: ['scoreboard'] });
			queryClient.invalidateQueries({ queryKey: ['users'] });
			queryClient.invalidateQueries({ queryKey: ['team'] });
			showSuccess('Profile updated successfully.');
			editProfileOpen = false;
		} catch (err: any) {
			showError(err, 'Failed to update profile.');
		} finally {
			savingProfile = false;
		}
	}
</script>

<svelte:head>
	<title
		>{userVerboseData?.name ? `${userVerboseData.name} - ` : 'Account - '}{$siteContent.brand
			.browserTitle}</title
	>
</svelte:head>

{#if !authState.ready || loading}
	<ProfileSkeleton
		label="Loading profile"
		own={currentUserId === (authState.userMode ? authState.user?.team_id : authState.user?.id)}
	/>
{:else if !currentUserId && !authState.user}
	<div class="mx-auto max-w-5xl py-2 sm:py-6">
		<Card.Root>
			<Card.Content class="py-10 text-center">
				<p>You're not signed in.</p>
			</Card.Content>
		</Card.Root>
	</div>
{:else if userQuery.error && !userVerboseData}
	<div class="mx-auto max-w-5xl py-2 sm:py-6">
		<ErrorMessage
			title="Error loading profile"
			message={userQuery.error.message}
			onRetry={() => userQuery.refetch()}
		/>
	</div>
{:else if !userVerboseData}
	<div class="mx-auto max-w-5xl py-2 sm:py-6">
		<Card.Root>
			<Card.Content class="py-10 text-center">
				<p>Profile not found.</p>
			</Card.Content>
		</Card.Root>
	</div>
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
							<GeneratedAvatar seed={userVerboseData?.name ?? 'user'} class="h-full w-full" />
						</div>
						{#if userVerboseData?.country}
							{@const country = getCountryByIso3(userVerboseData.country)}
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

					<div
						class="w-full min-w-0 flex-1 space-y-1.5 wrap-anywhere {isOwnProfile
							? 'min-h-36 sm:min-h-37'
							: 'min-h-21 sm:min-h-22'}"
					>
						<!-- Keep the role and name in place while the team loads. -->
						<div class="flex min-w-0 items-center gap-2">
							{#if userVerboseData?.role}
								<span
									class="inline-flex shrink-0 items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tracking-wider text-primary uppercase"
								>
									{userVerboseData.role}
								</span>
							{/if}
							{#if teamLoading}
								<Skeleton class="h-5 w-24 rounded-full bg-muted" label="Loading team" />
							{:else if !authState.userMode && team}
								<a
									href="/team/{team.id}"
									title={team.name}
									class="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tracking-wider text-primary uppercase transition-colors hover:bg-primary/15"
								>
									<Users class="size-3 shrink-0" />
									<span class="truncate">{team.name}</span>
								</a>
							{/if}
						</div>

						<!-- Player Name + Pencil Button -->
						<div class="flex items-center gap-2">
							<h1 class="min-w-0 text-2xl font-bold sm:text-3xl">
								{userVerboseData?.name ?? 'Unknown User'}
							</h1>
							{#if isOwnProfile}
								<Button
									variant="ghost"
									size="icon"
									class="h-7 w-7 shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
									onclick={openEditProfile}
									aria-label="Edit profile"
								>
									<Pencil class="h-3.5 w-3.5" />
								</Button>
							{/if}
						</div>

						<!-- Country (normal row below player name) -->
						{#if userVerboseData?.country}
							{@const country = getCountryByIso3(userVerboseData.country)}
							<div class="flex items-center gap-1.5 text-sm text-muted-foreground">
								{#if country?.iso2}
									<CountryFlag
										country={country.iso2}
										width={16}
										height={16}
										class="rounded-sm object-cover"
									/>
								{/if}
								<span>{country?.label ?? userVerboseData.country}</span>
							</div>
						{/if}

						<!-- Email -->
						{#if userVerboseData?.email}
							<div class="flex items-center gap-1.5 text-sm text-muted-foreground">
								<Mail class="h-3.5 w-3.5 shrink-0" />
								<span>{userVerboseData.email}</span>
							</div>
						{/if}

						<!-- Joined below email with icon and day -->
						{#if userVerboseData?.joined_at}
							<div class="flex items-center gap-1.5 text-sm text-muted-foreground">
								<Calendar class="h-3.5 w-3.5 shrink-0" />
								<span>{formatDateTime24h(userVerboseData.joined_at)}</span>
							</div>
						{/if}

						<!-- Change password link -->
						{#if isOwnProfile}
							<div class="pt-1">
								<a
									href="/settings/profile"
									class="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
								>
									Change password
								</a>
							</div>
						{/if}
					</div>

					<!-- Key Stats (Right Side on Desktop) -->
					<div
						class="mt-2 flex w-full justify-between gap-4 border-t border-border pt-4 sm:mt-0 sm:w-auto sm:gap-8 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-8"
					>
						<div class="text-center sm:text-right">
							<p class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
								Points
							</p>
							<p class="font-mono text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
								{userVerboseData?.score?.toLocaleString() ?? 0}
							</p>
						</div>
						<div class="text-center sm:text-right">
							<p class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
								Solves
							</p>
							{#if teamLoading}
								<Skeleton class="h-8 w-12 bg-muted sm:h-9" />
							{:else}
								<p class="font-mono text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
									{teamError && !team ? 'N/A' : solves.length}
								</p>
							{/if}
						</div>
					</div>
				</div>

				{#if displayBadges.length > 0}
					<div class="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-4">
						<span class="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
							>Badges</span
						>
						<div class="flex flex-wrap gap-2">
							{#each displayBadges as badge}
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

		<ProfileDetails profile={userVerboseData} label="Account sections">
			{#if teamError && !team}
				<ErrorMessage
					title="Error loading team data"
					message={teamError}
					onRetry={() => teamQuery.refetch()}
				/>
			{:else if !authState.userMode && !team && !teamLoading}
				<div class="p-8 text-center text-muted-foreground">
					This user has not joined a team yet.
				</div>
			{:else}
				<Solvelist {solves} loading={teamLoading} />
			{/if}
		</ProfileDetails>
	</div>

	{#if isOwnProfile}
		<Dialog.Root bind:open={editProfileOpen}>
			<Dialog.Content class="sm:max-w-[425px]">
				<Dialog.Header>
					<Dialog.Title>Edit profile</Dialog.Title>
					<Dialog.Description>Update your public display name and nationality.</Dialog.Description>
				</Dialog.Header>
				<div class="space-y-4 py-4">
					<div class="space-y-2">
						<Label for="edit-name">Display name</Label>
						<Input id="edit-name" bind:value={editName} placeholder="Enter your display name" />
					</div>
					<div class="space-y-2">
						<Label for="edit-country">Nationality</Label>
						<CountrySelect id="edit-country" bind:value={editCountryCode} />
					</div>
				</div>
				<Dialog.Footer>
					<Button variant="ghost" onclick={() => (editProfileOpen = false)}>Cancel</Button>
					<Button onclick={handleSaveProfile} disabled={savingProfile || !editName.trim()}>
						{#if savingProfile}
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
