<script lang="ts">
	import { isAdmin, isAuthor } from '$lib/utils/roles';
	import { onMount } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { CirclePlus, Eye, EyeOff, Joystick, ListOrdered, Trash2, X } from '@lucide/svelte';
	import {
		getChallenges,
		deleteChallenge,
		toggleChallengesHidden,
		updateChallengeOrder,
		groupByCategory,
		moveChallenge
	} from '$lib/challenges';
	import { updateConfigs } from '$lib/config';
	import { authState } from '$lib/stores/auth';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import type { Challenge } from '$lib/types';
	import { adminInstancesKey } from '$lib/utils/admin-instances';
	import { AdminListState } from '$lib/utils/admin-list.svelte';
	import { invalidateResults } from '$lib/utils/challenge-cache';
	import { ChallengeReorder, getFixedChallengeOrder } from '$lib/utils/challenge-order.svelte';
	import { userError } from '$lib/utils/errors';
	import { showSuccess, showError } from '$lib/utils/toast';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import SettingsHeader from '$lib/components/settings/SettingsHeader.svelte';
	import SettingsPreview from '$lib/components/settings/SettingsPreview.svelte';
	import SettingsToggle from '$lib/components/settings/SettingsToggle.svelte';
	import { settingsInput, settingsSurface } from '$lib/components/settings/styles';
	import AdminDialog from '$lib/components/admin/AdminDialog.svelte';
	import { LARGE_BOARD } from '$lib/utils/viewport.svelte';
	import ChallengeGroup from '$lib/components/admin/ChallengeGroup.svelte';

	const queryClient = useQueryClient();
	const list = new AdminListState(async () => ({ rows: (await getChallenges()) ?? [] }));
	const selected = new SvelteSet<number>();
	const admin = $derived(isAdmin(authState.user?.role));
	let fixed = $state<boolean | null>(null);
	let loadingOrder = $state(false);
	let saving = $state(false);
	let dialog = $state.raw<{
		action: 'visibility' | 'delete' | 'position';
		challenge: Challenge;
	} | null>(null);
	let position = $state<number>();
	let deleteError = $state('');
	const busy = $derived(list.loading || saving);
	const pending = $derived(list.loading && !list.rows.length);
	const hidden = $derived(list.rows.filter((item) => item.hidden).length);
	// Management edits the custom order even when players are sorted by points.
	const groups = $derived<[string, Challenge[]][]>(
		pending ? [['', []]] : groupByCategory(list.rows, true)
	);
	const reorder = new ChallengeReorder(() => !busy, saveMove);

	async function refresh() {
		if (!isAuthor(authState.user?.role)) return;
		selected.clear();
		void list.load();
		if (admin) {
			loadingOrder = true;
			fixed = await getFixedChallengeOrder();
			loadingOrder = false;
		}
	}

	onMount(() => {
		void refresh();
	});

	async function changeOrderSetting(next: boolean) {
		if (!admin || busy || fixed === null || loadingOrder) return;
		saving = true;
		try {
			await updateConfigs({ key: 'chall-fixed-order', value: String(next) });
			fixed = next;
			// A cached list may still be in the previous order on the next visit.
			queryClient.removeQueries({ queryKey: ['challenges'], type: 'inactive' });
			void queryClient.invalidateQueries({ queryKey: ['challenges'] });
			showSuccess(
				next
					? 'Custom challenge order enabled for players.'
					: 'Automatic points order enabled for players.'
			);
		} catch (error) {
			showError(error, 'Failed to update challenge order setting.');
		} finally {
			saving = false;
		}
	}

	async function saveMove(sourceId: number, targetId: number, items: Challenge[]) {
		const previous = list.rows;
		const move = moveChallenge(previous, items, sourceId, targetId);
		if (!move) return;

		list.rows = move.updated;
		saving = true;
		try {
			await updateChallengeOrder(sourceId, move.order);
			dialog = null;
			if (fixed) queryClient.setQueryData(['challenges'], move.updated);
			void queryClient.invalidateQueries({ queryKey: ['challenges'] });
			showSuccess(
				fixed === false
					? 'Custom order saved. Players still see challenges sorted by points.'
					: 'Challenge reordered.'
			);
			await list.load();
		} catch (error) {
			list.rows = previous;
			showError(error, 'Failed to reorder challenge.');
		} finally {
			saving = false;
		}
	}

	function toggleSelect(id: number) {
		if (selected.has(id)) selected.delete(id);
		else selected.add(id);
	}

	async function changeVisibility(challenge?: Challenge) {
		const ids = challenge ? new Set([challenge.id]) : new Set(selected);
		if (!ids.size || busy) return;
		saving = true;
		try {
			await toggleChallengesHidden([...ids]);
			dialog = null;
			// Keep confirmed visibility changes if the next read fails.
			list.rows = list.rows.map((item) =>
				ids.has(item.id) ? { ...item, hidden: !item.hidden } : item
			);
			selected.clear();
			invalidateResults(queryClient);
			showSuccess(
				challenge
					? `Challenge "${challenge.name}" is now ${challenge.hidden ? 'visible' : 'hidden'}.`
					: `Updated visibility for ${ids.size} ${ids.size === 1 ? 'challenge' : 'challenges'}.`
			);
			await list.load();
		} catch (error) {
			showError(error, 'Failed to update challenge visibility.');
		} finally {
			saving = false;
		}
	}

	async function remove(challenge: Challenge) {
		if (busy) return;
		saving = true;
		deleteError = '';
		try {
			await deleteChallenge(challenge.id);
		} catch (error) {
			deleteError = userError(error, 'Could not delete the challenge. Please try again.');
			return;
		} finally {
			// Instance cleanup runs before the server attempts the final deletion.
			queryClient.removeQueries({ queryKey: adminInstancesKey });
			saving = false;
		}
		dialog = null;
		selected.delete(challenge.id);
		// A stale board could still expose the deleted challenge and its download links.
		queryClient.removeQueries({ queryKey: ['challenges'], type: 'inactive' });
		queryClient.removeQueries({ queryKey: ['challenge-solves', challenge.id] });
		invalidateResults(queryClient);
		void queryClient.invalidateQueries({ queryKey: ['categories'] });
		showSuccess('Challenge deleted successfully.');
		await list.refreshAfterRemoval(challenge);
	}
</script>

<PageTitle value={`Challenges | ${$siteContent.brand.adminTitleSuffix}`} />

<div class="mx-auto max-w-5xl space-y-4 sm:space-y-5">
	<SettingsHeader
		title="Challenges"
		{refresh}
		loading={list.loading || loadingOrder}
		disabled={saving}
	/>
	<SettingsPreview
		title={list.error && !list.updated
			? 'Challenges'
			: list.total.toLocaleString() + (list.total === 1 ? ' challenge' : ' challenges')}
		icon={Joystick}
		loading={pending}
	>
		{#if list.updated}
			<Eye class="size-3.5 shrink-0" aria-hidden="true" />
			<span class="truncate">{list.total - hidden} visible · {hidden} hidden</span>
		{:else}
			Counts unavailable
		{/if}
		{#snippet actions()}
			<Button href="/admin/challenges/create" class="rounded-lg"
				><CirclePlus aria-hidden="true" />New challenge</Button
			>
		{/snippet}
	</SettingsPreview>

	{#if admin}
		<SettingsToggle
			id="disable-auto-sort"
			checked={fixed ?? false}
			disabled={busy || loadingOrder || fixed === null}
			onchange={changeOrderSetting}
			labelledBy="sort-label"
			describedBy="sort-status"
			class="{settingsSurface} border-border px-4 py-3 sm:px-6 dark:bg-card"
		>
			<span
				class="flex flex-1 flex-col gap-1 @2xl/admin:flex-row @2xl/admin:items-center @2xl/admin:justify-between"
			>
				<span id="sort-label" class={fixed ? 'font-bold' : ''}
					>Disable automatic sorting by points</span
				>
				<span id="sort-status" class="text-xs font-normal text-muted-foreground">
					{#if loadingOrder}
						Loading order setting...
					{:else if fixed === null}
						Order setting unavailable. Refresh to retry.
					{:else}
						{fixed ? 'Players see this order' : 'Players see challenges sorted by points'}
					{/if}
				</span>
			</span>
		</SettingsToggle>
	{/if}

	{#if list.error}
		<ErrorMessage
			title="Error loading challenges"
			message={list.error}
			onRetry={busy || loadingOrder ? undefined : refresh}
		/>
	{/if}

	{#each groups as [category, items] (category)}
		<ChallengeGroup
			{category}
			{items}
			largeBoard={list.rows.length >= LARGE_BOARD}
			loading={list.loading}
			disabled={busy}
			{selected}
			{reorder}
			onselect={toggleSelect}
			onaction={(action, challenge) => {
				position = challenge.sort_order;
				deleteError = '';
				dialog = { action, challenge };
			}}
		/>
	{:else}
		{#if !list.error}
			<div
				class="{settingsSurface} space-y-2 p-10 text-center text-sm text-muted-foreground"
				role="status"
			>
				<Joystick class="mx-auto size-7 text-teal-700 dark:text-teal-400" aria-hidden="true" />
				<p>No challenges found.</p>
			</div>
		{/if}
	{/each}

	{#if selected.size}
		<div
			role="group"
			aria-label="Selected challenges"
			class="{settingsSurface} sticky bottom-3 z-10 mx-auto flex w-fit max-w-full items-center gap-2 p-2 shadow-lg"
		>
			<Button
				variant="ghost"
				size="sm"
				aria-label="Clear selection"
				disabled={busy}
				onclick={() => selected.clear()}
			>
				<X class="max-[380px]:hidden" aria-hidden="true" /><span
					>Clear<span class="hidden sm:inline">{' selection'}</span></span
				>
			</Button>
			<Button size="sm" disabled={busy} onclick={() => changeVisibility()}>
				<EyeOff aria-hidden="true" />Toggle hidden ({selected.size})
			</Button>
		</div>
	{/if}
</div>

{#if dialog?.action === 'position'}
	{@const challenge = dialog.challenge}
	{@const target = list.rows.find((row) => row.sort_order === position && row.id !== challenge.id)}
	<AdminDialog
		title="Set challenge position"
		icon={ListOrdered}
		action="Move challenge"
		disabled={!position || !target || busy}
		onclose={() => (dialog = null)}
		onconfirm={async () => {
			if (target) await saveMove(challenge.id, target.id, list.rows);
		}}
	>
		{#snippet description()}
			Move <strong>{challenge.name}</strong> in the custom order across all categories. It will stay
			in <strong>{challenge.category}</strong>.
		{/snippet}
		<div class="space-y-2">
			<Label for="position">Global position (1 to {list.rows.length})</Label>
			<Input
				id="position"
				class={settingsInput}
				type="number"
				min={1}
				max={list.rows.length}
				required
				bind:value={position}
			/>
			<p role="status" class="text-sm wrap-anywhere text-muted-foreground">
				{#if target && position && challenge.sort_order}
					{position < challenge.sort_order ? 'Before' : 'After'} {target.name} ({target.category})
				{:else}
					Current position: {challenge.sort_order}
				{/if}
			</p>
		</div>
	</AdminDialog>
{:else if dialog}
	{@const challenge = dialog.challenge}
	{@const deleting = dialog.action === 'delete'}
	{@const action = deleting ? 'Delete' : challenge.hidden ? 'Show' : 'Hide'}
	<AdminDialog
		title="{action} challenge"
		icon={deleting ? Trash2 : challenge.hidden ? Eye : EyeOff}
		destructive={deleting}
		{action}
		onclose={() => (dialog = null)}
		onconfirm={() => (deleting ? remove(challenge) : changeVisibility(challenge))}
	>
		{#snippet description()}
			{#if deleting}
				Permanently delete <strong>{challenge.name}</strong>? This will stop all active instances of
				this challenge and remove its attachments. This cannot be undone.
			{:else}
				{action} <strong>{challenge.name}</strong> {challenge.hidden ? 'for' : 'from'} players?
			{/if}
		{/snippet}
		{#if deleting && deleteError}
			<div role="alert" class="space-y-2 text-sm wrap-anywhere">
				<p class="text-destructive">{deleteError}</p>
				{#if /active instances|deleting instances/i.test(deleteError)}
					<a class="font-medium underline underline-offset-4" href="/admin/instances"
						>Review active instances</a
					>
				{:else if /attachments/i.test(deleteError)}
					<a
						class="font-medium underline underline-offset-4"
						href="/admin/challenges/{challenge.id}/edit#attachments">Review attachments</a
					>
				{/if}
			</div>
		{/if}
	</AdminDialog>
{/if}
