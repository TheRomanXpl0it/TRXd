<script lang="ts">
	import DirectorySearch from '$lib/components/admin/DirectorySearch.svelte';
	import LoadingRows from '$lib/components/LoadingRows.svelte';
	import {
		getUsers,
		resetUserPassword,
		getUserByEmail,
		getUserByName,
		updateUserRole
	} from '$lib/user';
	import { Button } from '$lib/components/ui/button';
	import { authState } from '$lib/stores/auth';
	import { siteContent } from '$lib/site-content';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import * as Table from '$lib/components/ui/table';
	import * as Select from '$lib/components/ui/select';
	import TablePagination from '$lib/components/TablePagination.svelte';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import { Select as SelectPrimitive } from 'bits-ui';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import { KeyRound, User as UserIcon, ExternalLink, ShieldAlert } from '@lucide/svelte';
	import { showSuccess, showError } from '$lib/utils/toast';
	import * as Dialog from '$lib/components/ui/dialog';

	const perPage = 20;

	let results = $state<any[]>([]);
	let searchPending = $state(false);

	let browseUsers = $state<any[]>([]);
	let browseTotal = $state(0);
	let browsePage = $state(1);
	let browseLoading = $state(true);
	let browseError = $state<string | null>(null);
	let fetchedInitial = $state(false);

	let selectedUser = $state<any>(null);
	let newPassword = $state('');
	let showResetDialog = $state(false);
	let resetting = $state(false);
	let changingRoleIds = $state<Set<number>>(new Set());
	let browseRequestId = 0;

	const userMode = $derived(authState.userMode);
	const isAdmin = $derived(authState.user?.role === 'Admin');
	let isSearching = $state(false);
	const displayedUsers = $derived(isSearching ? results : browseUsers);
	const pending = $derived(isSearching ? searchPending : browseLoading);
	const resetTargetId = $derived(
		selectedUser ? (userMode ? (selectedUser.user_id ?? null) : selectedUser.id) : null
	);

	function getRoleTargetId(user: any): number | null {
		const id = Number(userMode ? user.user_id : user.id);
		return Number.isInteger(id) && id >= 0 ? id : null;
	}

	function getEditableRole(user: any): 'Player' | 'Author' | 'Admin' {
		if (user?.role === 'Author' || user?.role === 'Admin') return user.role;
		return 'Player';
	}

	async function loadUsers(page = 1) {
		if (!isAdmin) return;
		const reqId = ++browseRequestId;
		browseLoading = true;
		browseError = null;
		try {
			const res = await getUsers(page, perPage);
			if (reqId !== browseRequestId) return;
			browseUsers = Array.isArray(res?.data) ? res.data : [];
			browseTotal = res?.pagination?.total ?? browseUsers.length;
			browsePage = page;
		} catch (err: any) {
			if (reqId !== browseRequestId) return;
			browseError = err?.message ?? 'Failed to load users';
			if (browseUsers.length) showError(err, 'Could not refresh users.');
		} finally {
			if (reqId === browseRequestId) browseLoading = false;
		}
	}

	$effect(() => {
		if (!authState.ready || !isAdmin || fetchedInitial) return;
		fetchedInitial = true;
		loadUsers(1);
	});

	function openReset(user: any) {
		selectedUser = user;
		newPassword = '';
		showResetDialog = true;
	}

	async function handleReset() {
		if (!selectedUser || !newPassword.trim() || resetTargetId === null) return;
		if (newPassword.trim().length < 8) {
			showError(null, 'Password must be at least 8 characters long.');
			return;
		}

		resetting = true;
		try {
			await resetUserPassword(resetTargetId, newPassword);
			showSuccess(`Password for ${selectedUser.name} updated.`);
			showResetDialog = false;
		} catch (err: any) {
			showError(err, 'Failed to reset password');
		} finally {
			resetting = false;
		}
	}

	async function handleRoleChange(user: any, newRole: string) {
		const userId = getRoleTargetId(user);
		const previousRole = getEditableRole(user);
		if (userId === null || newRole === previousRole || !['Player', 'Author'].includes(newRole)) {
			return;
		}

		changingRoleIds = new Set(changingRoleIds).add(userId);
		try {
			await updateUserRole(userId, newRole);
			results = results.map((result) =>
				getRoleTargetId(result) === userId ? { ...result, role: newRole } : result
			);
			browseUsers = browseUsers.map((entry) =>
				getRoleTargetId(entry) === userId ? { ...entry, role: newRole } : entry
			);
			showSuccess(`Role for ${user.name} updated to ${newRole}.`);
		} catch (err: any) {
			showError(err, 'Failed to update user role');
		} finally {
			const next = new Set(changingRoleIds);
			next.delete(userId);
			changingRoleIds = next;
		}
	}
</script>

<svelte:head>
	<title>Manage users | {$siteContent.brand.adminTitleSuffix}</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<h1 class="text-3xl font-bold tracking-tight">Manage users</h1>
		<p class="mt-1 text-muted-foreground">Manage users, roles, and account security</p>
	</div>

	<DirectorySearch
		entity="user"
		byName={getUserByName}
		byEmail={getUserByEmail}
		bind:results
		bind:pending={searchPending}
		bind:active={isSearching}
	/>

	{#if !isSearching && browseError && browseUsers.length === 0}
		<ErrorMessage
			title="Error loading users"
			message={browseError}
			onRetry={() => loadUsers(browsePage)}
		/>
	{:else if !isSearching || pending || displayedUsers.length > 0}
		<Card.Root id="admin-users" class="content-reveal overflow-hidden border-0 shadow-sm">
			<Card.Content class="p-0">
				<div class="relative mx-4 overflow-auto sm:mx-6">
					<Table.Root class="@max-3xl/admin:block @3xl/admin:table-fixed" aria-busy={pending}>
						<Table.Header class="bg-transparent @max-3xl/admin:sr-only [&_tr]:border-b-0">
							<Table.Row class="border-none hover:bg-transparent">
								<Table.Head
									class="w-[80px] bg-transparent text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>ID</Table.Head
								>
								<Table.Head
									class="bg-transparent text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>User</Table.Head
								>
								<Table.Head
									class="w-34 bg-transparent text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Role</Table.Head
								>
								<Table.Head
									class="w-52 bg-transparent text-right text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Actions</Table.Head
								>
							</Table.Row>
						</Table.Header>
						<Table.Body class="@max-3xl/admin:block @max-3xl/admin:divide-y">
							{#if pending && !displayedUsers.length}
								<LoadingRows
									label="Loading users"
									layout="users"
									columns={['id', 'detail', 'badge', 'actions']}
									height="h-13"
								/>
							{:else if !displayedUsers.length}
								<Table.Row class="hover:bg-transparent @max-3xl/admin:block">
									<Table.Cell
										colspan={4}
										class="h-39 text-center whitespace-normal text-muted-foreground @max-3xl/admin:flex @max-3xl/admin:h-46 @max-3xl/admin:items-center @max-3xl/admin:justify-center"
										>No users found.</Table.Cell
									>
								</Table.Row>
							{:else}
								{#each displayedUsers as user (user.id)}
									{@const roleTargetId = getRoleTargetId(user)}
									{@const editableRole = getEditableRole(user)}
									<Table.Row
										class="group transition-colors @max-3xl/admin:grid @max-3xl/admin:grid-cols-[minmax(0,1fr)_auto] @max-3xl/admin:items-center @max-3xl/admin:py-2 @3xl/admin:border-none @max-3xl/admin:[&>td]:px-0"
									>
										<Table.Cell
											class="font-mono text-xs text-muted-foreground @max-3xl/admin:col-start-2 @max-3xl/admin:row-start-1 @max-3xl/admin:self-start @max-3xl/admin:text-right"
											><span class="@3xl/admin:hidden">#</span>{user.id}</Table.Cell
										>
										<Table.Cell
											class="min-w-0 wrap-anywhere whitespace-normal @max-3xl/admin:col-span-full @max-3xl/admin:row-start-1 @max-3xl/admin:pr-14!"
										>
											<div class="flex flex-col">
												<span class="text-sm font-medium">{user.name}</span>
												{#if user.email}
													<span class="text-xs text-muted-foreground">{user.email}</span>
												{/if}
											</div>
										</Table.Cell>
										<Table.Cell>
											<Select.Root
												type="single"
												value={editableRole}
												disabled={roleTargetId === null || changingRoleIds.has(roleTargetId)}
												onValueChange={(newRole) => handleRoleChange(user, newRole)}
											>
												<Select.Trigger
													aria-label={`Role for ${user.name}`}
													title={userMode && roleTargetId === null
														? 'Search by name or email to edit role'
														: undefined}
													class="h-9 min-w-29 rounded-lg border-border/80 bg-card px-3 text-xs font-semibold shadow-xs transition-colors hover:bg-accent/60 focus-visible:ring-primary/30 @max-sm/admin:min-w-0 @max-sm/admin:gap-1 @max-sm/admin:px-2"
												>
													<SelectPrimitive.Value />
												</Select.Trigger>
												<Select.Content
													class="min-w-(--bits-select-anchor-width) rounded-lg border-border/80 bg-popover/98 p-1.5 shadow-xl backdrop-blur-sm"
												>
													<Select.Item
														value="Player"
														class="rounded-md px-2.5 py-2 text-xs font-semibold transition-colors data-[highlighted]:bg-primary data-[highlighted]:text-primary-foreground data-[selected]:bg-primary/10 data-[selected]:text-primary"
													>
														<div class="flex items-center gap-2">
															<UserIcon class="size-3.5" />Player
														</div>
													</Select.Item>
													<Select.Item
														value="Author"
														class="rounded-md px-2.5 py-2 text-xs font-semibold transition-colors data-[highlighted]:bg-primary data-[highlighted]:text-primary-foreground data-[selected]:bg-primary/10 data-[selected]:text-primary"
													>
														<div class="flex items-center gap-2">
															<KeyRound class="size-3.5" />Author
														</div>
													</Select.Item>
													{#if editableRole === 'Admin'}
														<Select.Item
															value="Admin"
															disabled
															class="rounded-md px-2.5 py-2 text-xs font-semibold"
														>
															<div class="flex items-center gap-2">
																<ShieldAlert class="size-3.5" />Admin
															</div>
														</Select.Item>
													{/if}
												</Select.Content>
											</Select.Root>
										</Table.Cell>
										<Table.Cell class="text-right">
											<div class="flex items-center justify-end gap-1">
												{#if !userMode || user.user_id}
													<Button
														variant="ghost"
														size="sm"
														class="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground transition-colors hover:text-foreground @max-sm/admin:px-1!"
														onclick={() => openReset(user)}
													>
														<KeyRound class="h-3.5 w-3.5" />
														Reset
													</Button>
												{/if}
												<Button
													variant="ghost"
													size="sm"
													href="/account/{user.id}"
													target="_blank"
													rel="noopener noreferrer"
													class="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground transition-colors hover:text-foreground @max-sm/admin:px-1!"
												>
													<ExternalLink class="h-3.5 w-3.5" />
													Profile
												</Button>
											</div>
										</Table.Cell>
									</Table.Row>
								{/each}
							{/if}
						</Table.Body>
					</Table.Root>
				</div>
			</Card.Content>
		</Card.Root>

		{#if !isSearching}
			<TablePagination
				count={browseTotal}
				{perPage}
				currentPage={browsePage}
				tableId="admin-users"
				onPageChange={loadUsers}
			/>
		{/if}
	{/if}
</div>

<!-- Password Reset Dialog -->
<Dialog.Root bind:open={showResetDialog}>
	<Dialog.Content class="sm:max-w-[425px]">
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2">
				<ShieldAlert class="h-5 w-5 text-destructive" />
				Change password
			</Dialog.Title>
			<Dialog.Description>
				Updating password for <span class="font-bold text-foreground">{selectedUser?.name}</span>.
			</Dialog.Description>
		</Dialog.Header>
		<div class="grid gap-4 py-4">
			<div class="space-y-2">
				<Label for="new-password">New password</Label>
				<Input id="new-password" type="password" bind:value={newPassword} placeholder="••••••••" />
				<p class="text-xs text-muted-foreground">Minimum 8 characters</p>
			</div>
		</div>
		<Dialog.Footer>
			<Button variant="ghost" onclick={() => (showResetDialog = false)}>Cancel</Button>
			<Button
				variant="destructive"
				onclick={handleReset}
				disabled={resetting || newPassword.trim().length < 8 || resetTargetId === null}
			>
				{#if resetting}
					<Spinner class="mr-2 h-4 w-4" />
				{/if}
				Update password
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
