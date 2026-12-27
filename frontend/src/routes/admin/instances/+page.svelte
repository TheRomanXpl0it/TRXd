<script lang="ts">
	import { Boxes, Cpu, Power } from '@lucide/svelte';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { adminStopInstance } from '$lib/instances';
	import { adminInstancesKey, loadAdminInstances } from '$lib/utils/admin-instances';
	import { expiryLabel, nextExpiryTick } from '$lib/utils/instance-expiry';
	import { authState } from '$lib/stores/auth';
	import type { AdminInstance } from '$lib/types';
	import { AdminListState } from '$lib/utils/admin-list.svelte';
	import { formatConnectionString } from '$lib/utils/connection';
	import { isAdmin } from '$lib/utils/roles';
	import { showSuccess } from '$lib/utils/toast';
	import { rowActions } from '$lib/components/admin/row-actions';
	import * as Table from '$lib/components/ui/table';
	import AdminList from '$lib/components/admin/AdminList.svelte';
	import AdminDialog from '$lib/components/admin/AdminDialog.svelte';
	import RowIcon from '$lib/components/admin/RowIcon.svelte';
	import { profileLink, challengeLink } from '$lib/components/admin/ActivityLink.svelte';
	import ExpandableCode from '$lib/components/admin/ExpandableCode.svelte';

	const admin = $derived(isAdmin(authState.user?.role));
	const participant = $derived(authState.userMode ? 'Player' : 'Team');
	const client = useQueryClient();
	const list: AdminListState<AdminInstance> = new AdminListState<AdminInstance>(
		async (page, size) => {
			const refresh = list.updated !== null && page === list.page;
			const instances = await loadAdminInstances(client, refresh);
			return { rows: instances.slice((page - 1) * size, page * size), total: instances.length };
		},
		50
	);
	let selected = $state.raw<AdminInstance | null>(null);
	let now = $state(Date.now());

	const deadlines = $derived.by(() => {
		const values = new Map<string, number>();
		for (const { expires_at } of list.rows) {
			if (expires_at && !values.has(expires_at)) values.set(expires_at, Date.parse(expires_at));
		}
		return values;
	});

	$effect(() => {
		const active = deadlines;
		if (!active.size) return;
		let timer: ReturnType<typeof setTimeout> | undefined;
		function sync() {
			clearTimeout(timer);
			if (document.hidden) return;
			const current = Date.now();
			now = current;
			const seconds = nextExpiryTick(active.values(), current);
			if (Number.isFinite(seconds)) timer = setTimeout(sync, seconds * 1000);
		}
		sync();
		document.addEventListener('visibilitychange', sync);
		return () => {
			clearTimeout(timer);
			document.removeEventListener('visibilitychange', sync);
		};
	});

	async function stop(instance: AdminInstance) {
		if (!admin) return;
		await adminStopInstance(instance.team_id, instance.chall_id);
		client.removeQueries({ queryKey: adminInstancesKey });
		void client.invalidateQueries({ queryKey: ['challenges'] });
		selected = null;
		showSuccess('Instance stopped successfully.');
		void list.refreshAfterRemoval(instance);
	}
</script>

<AdminList
	{list}
	rowKey={(instance) => `${instance.team_id}-${instance.chall_id}`}
	layout="instances"
	title="Instances"
	icon={Cpu}
	section="Challenge containers"
	sectionIcon={Boxes}
	columns={[
		{ label: participant },
		{ label: 'Challenge' },
		{ label: 'Docker ID', width: 'w-1/5', skeleton: 'badge' },
		{ label: 'Connection', width: 'w-1/4' },
		{ label: 'Expires', width: 'w-24', skeleton: 'badge' },
		...(admin ? [{ label: 'Actions', width: 'w-16', skeleton: 'action' as const }] : [])
	]}
>
	{#snippet children(instance)}
		{@const deadline = instance.expires_at ? deadlines.get(instance.expires_at) : undefined}
		{@const expiry = expiryLabel(deadline, now)}
		{@const connection = formatConnectionString({
			host: instance.host,
			port: instance.port,
			connType: instance.conn_type,
			sslWithoutPort: true
		})}

		<td
			data-slot="table-cell"
			class={Table.cellClass('wrap-anywhere whitespace-normal @max-3xl/admin:col-span-full')}
		>
			{@render profileLink(participant, instance.team_id, instance.team_name, true)}
		</td>
		<td
			data-slot="table-cell"
			class={Table.cellClass(
				'wrap-anywhere whitespace-normal @max-3xl/admin:col-span-full @max-3xl/admin:row-start-1'
			)}
		>
			{@render challengeLink(instance.chall_id, instance.chall_name, true)}
		</td>
		<td data-slot="table-cell" class={Table.cellClass('min-w-0 @max-3xl/admin:col-span-full')}>
			<div class="flex items-center gap-2 @3xl/admin:block">
				<span class="shrink-0 text-xs text-muted-foreground @3xl/admin:hidden">Docker ID</span>
				{#if instance.docker_id}
					<ExpandableCode label="Docker ID" value={instance.docker_id} />
				{:else}
					<span class="text-xs text-muted-foreground">N/A</span>
				{/if}
			</div>
		</td>
		<td
			data-slot="table-cell"
			class={Table.cellClass('wrap-anywhere whitespace-normal @max-3xl/admin:col-span-full')}
		>
			<code class="cursor-text text-xs text-muted-foreground select-all">{connection || 'N/A'}</code
			>
		</td>
		<td
			data-slot="table-cell"
			class={Table.cellClass('@max-3xl/admin:last:col-span-full @3xl/admin:last:text-right')}
		>
			<span class="mr-1 text-xs text-muted-foreground @3xl/admin:hidden">Expires</span>
			<span
				title={instance.expires_at ? new Date(instance.expires_at).toLocaleString() : undefined}
				class="inline-flex items-center gap-1.5 rounded-full px-2 py-1 align-middle text-xs font-medium tabular-nums {expiry ===
				'Expired'
					? 'bg-destructive/10 text-destructive'
					: 'bg-teal-500/10 text-teal-700 dark:text-teal-400'}"
			>
				<RowIcon name="clock-3" class="size-3.5" />{expiry}
			</span>
		</td>
		{#if admin}
			<td data-slot="table-cell" class={Table.cellClass('text-right')}>
				<button
					type="button"
					data-slot="button"
					class={rowActions.remove}
					aria-label="Stop instance for {instance.team_name} - {instance.chall_name}"
					title="Stop instance"
					onclick={() => (selected = instance)}
					disabled={list.loading}
				>
					<RowIcon name="power" />
				</button>
			</td>
		{/if}
	{/snippet}
</AdminList>

{#if admin && selected}
	{@const instance = selected}
	<AdminDialog
		title="Stop instance?"
		icon={Power}
		action="Stop instance"
		destructive
		onconfirm={() => stop(instance)}
		onclose={() => (selected = null)}
	>
		{#snippet description()}
			This will stop <strong class="text-foreground">{instance.chall_name}</strong> for
			<strong class="text-foreground">{instance.team_name}</strong> and disconnect active sessions.
		{/snippet}
	</AdminDialog>
{/if}
