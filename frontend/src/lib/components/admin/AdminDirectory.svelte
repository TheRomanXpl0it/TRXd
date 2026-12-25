<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { ExternalLink, KeyRound, Search, Shield, UserRound } from '@lucide/svelte';
	import { authState } from '$lib/stores/auth';
	import { getTeamByName, getTeamByEmail, getTeams } from '$lib/team';
	import { getUserByName, getUserByEmail, getUsers, updateUserRole } from '$lib/user';
	import type { Team, User } from '$lib/types';
	import { AdminListState } from '$lib/utils/admin-list.svelte';
	import { invalidateResults } from '$lib/utils/challenge-cache';
	import { getCountryByIso3 } from '$lib/utils/countries';
	import { canViewUserProfile, isAdmin } from '$lib/utils/roles';
	import { showError, showSuccess } from '$lib/utils/toast';
	import { Button } from '$lib/components/ui/button';
	import * as Table from '$lib/components/ui/table';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import CountryFlag from '$lib/components/ui/country-flag.svelte';
	import AdminList from './AdminList.svelte';
	import DirectoryRole from './DirectoryRole.svelte';
	import DirectorySearch from './DirectorySearch.svelte';
	import PasswordReset from './PasswordReset.svelte';

	let { team = false }: { team?: boolean } = $props();
	const client = useQueryClient();
	const admin = $derived(isAdmin(authState.user?.role));
	const title = $derived(
		admin ? (team ? 'Manage teams' : 'Manage users') : team ? 'Teams' : 'Users'
	);

	type Entry = User | Team;
	const list = new AdminListState<Entry>(async (page, limit) => {
		const response = await (team ? getTeams : getUsers)(page, limit);
		return { rows: response.data ?? [], total: response.pagination?.total };
	}, 20);

	let searchForm: { search: () => Promise<void> };
	let active = $state(false);
	let pending = $state(false);
	let results = $state.raw<Entry[]>([]);
	const changingRoles = new SvelteSet<number>();
	let reset = $state<{ id: number; name: string } | null>(null);

	function targetId(entry: Entry) {
		// In solo mode the public profile is a team, but account actions require its user ID.
		const id = !team && authState.userMode ? entry.user_id : entry.id;
		return id != null && Number.isInteger(id) && id >= 0 ? id : null;
	}

	async function changeRole(entry: Entry, role: 'Player' | 'Author') {
		const id = targetId(entry);
		if (!admin || id === null || changingRoles.has(id)) return;
		changingRoles.add(id);
		try {
			await updateUserRole(id, role);
			invalidateResults(client);
			const update = (item: Entry) => (item.id === entry.id ? { ...item, role } : item);
			list.rows = list.rows.map(update);
			results = results.map(update);
			showSuccess(`Role for ${entry.name} updated to ${role}.`);
		} catch (error) {
			showError(error, 'Failed to update user role');
		} finally {
			changingRoles.delete(id);
		}
	}
</script>

<AdminList
	{list}
	rowKey={(entry) => entry.id}
	layout={team ? 'teams' : 'users'}
	{title}
	icon={team ? Shield : UserRound}
	section={team ? 'Team directory' : 'User directory'}
	sectionIcon={Search}
	columns={[
		{ label: 'ID', width: 'w-16', skeleton: 'id' },
		{ label: team ? 'Team' : 'User', skeleton: 'avatar' },
		{ label: team ? 'Country' : 'Role', width: 'w-36', skeleton: 'badge' },
		admin
			? { label: 'Actions', width: 'w-48', skeleton: 'actions' }
			: { label: 'Profile', width: 'w-32', skeleton: 'action' }
	]}
	search={active ? { pending, rows: results, refresh: () => searchForm.search() } : undefined}
>
	{#snippet controls()}
		<DirectorySearch
			bind:this={searchForm}
			entity={team ? 'team' : 'user'}
			byName={team ? getTeamByName : getUserByName}
			byEmail={team ? getTeamByEmail : getUserByEmail}
			bind:results
			bind:pending
			bind:active
		/>
		{#if admin && !team && authState.userMode && !active}
			<p class="text-sm text-muted-foreground">
				Search by name or email to change a role or reset a password.
			</p>
		{/if}
	{/snippet}
	{#snippet children(entry)}
		{@const id = targetId(entry)}

		<Table.Cell
			class="font-mono text-xs wrap-anywhere whitespace-normal text-muted-foreground @max-3xl/admin:col-start-2 @max-3xl/admin:row-start-1 @max-3xl/admin:self-start @max-3xl/admin:justify-self-end"
		>
			<span class="@3xl/admin:hidden">#</span>{entry.id}
		</Table.Cell>
		<Table.Cell
			class="min-w-0 wrap-anywhere whitespace-normal @max-3xl/admin:col-span-full @max-3xl/admin:row-start-1"
		>
			<div class="flex items-center gap-3 @max-3xl/admin:pr-20">
				<GeneratedAvatar seed={entry.name} size={36} class="size-9 shrink-0 ring-1 ring-border" />
				<div class="min-w-0">
					<p class="font-semibold">{entry.name}</p>
					{#if entry.email}
						<p class="text-xs text-muted-foreground">{entry.email}</p>
					{/if}
				</div>
			</div>
		</Table.Cell>
		<Table.Cell class="min-w-0">
			{#if team}
				{@const country = getCountryByIso3(entry.country ?? '')}
				<span
					class="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
					title={country?.label}
				>
					{#if country}
						<CountryFlag
							country={country.iso2}
							width={20}
							height={15}
							class="h-3.5 w-5 rounded-xs object-cover ring-1 ring-border"
						/>
					{/if}
					{entry.country || 'N/A'}
				</span>
			{:else if admin}
				<DirectoryRole
					name={entry.name}
					role={entry.role}
					unavailable={id === null}
					busy={id !== null && changingRoles.has(id)}
					onchange={(role) => changeRole(entry, role)}
				/>
			{:else}
				<span class="rounded-full bg-muted px-2 py-1 text-xs font-medium">
					{entry.role === 'User' ? 'Player' : (entry.role ?? 'N/A')}
				</span>
			{/if}
		</Table.Cell>
		<Table.Cell>
			<div class="flex items-center justify-end gap-1">
				{#if admin && id !== null}
					<Button
						variant="ghost"
						size="sm"
						class="rounded-lg text-xs text-muted-foreground @max-sm/admin:has-[>svg]:px-1.5"
						onclick={() => (reset = { id, name: entry.name })}
					>
						<KeyRound class="size-3.5" aria-hidden="true" />Reset
					</Button>
				{/if}
				{#if team || canViewUserProfile(authState.user, entry, authState.userMode)}
					<Button
						variant="ghost"
						size="sm"
						href={team ? `/team/${entry.id}` : `/account/${entry.id}`}
						target="_blank"
						rel="noopener noreferrer"
						class="rounded-lg text-xs text-teal-700 hover:bg-teal-500/10 hover:text-teal-800 @max-sm/admin:has-[>svg]:px-1.5 dark:text-teal-400 dark:hover:text-teal-300"
					>
						<ExternalLink class="size-3.5" aria-hidden="true" />Profile
					</Button>
				{:else}
					<span class="text-xs text-muted-foreground">Private profile</span>
				{/if}
			</div>
		</Table.Cell>
	{/snippet}
</AdminList>

{#if admin && reset}
	<PasswordReset {team} {...reset} onclose={() => (reset = null)} />
{/if}
