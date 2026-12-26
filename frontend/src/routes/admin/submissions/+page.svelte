<script lang="ts">
	import { CircleCheck, CircleX, Droplet, Flag, ListChecks, Trash2 } from '@lucide/svelte';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { getSubmissions, deleteSubmission } from '$lib/challenges';
	import { authState } from '$lib/stores/auth';
	import type { Submission } from '$lib/types';
	import { AdminListState } from '$lib/utils/admin-list.svelte';
	import { invalidateResults } from '$lib/utils/challenge-cache';
	import { isAdmin } from '$lib/utils/roles';
	import { formatTimeAgo } from '$lib/utils/time';
	import { showSuccess } from '$lib/utils/toast';
	import { Button } from '$lib/components/ui/button';
	import * as Table from '$lib/components/ui/table';
	import AdminList from '$lib/components/admin/AdminList.svelte';
	import AdminDialog from '$lib/components/admin/AdminDialog.svelte';
	import ActivityLink from '$lib/components/admin/ActivityLink.svelte';
	import ExpandableCode from '$lib/components/admin/ExpandableCode.svelte';

	const admin = $derived(isAdmin(authState.user?.role));
	const queryClient = useQueryClient();
	const list = new AdminListState(async (page, limit) => {
		const { total, submissions } = await getSubmissions(page, limit);
		return { rows: submissions ?? [], total };
	}, 50);
	let selected = $state.raw<Submission | null>(null);

	async function remove(submission: Submission) {
		if (!admin) return;
		await deleteSubmission(submission.id);
		if (submission.status === 'Correct') invalidateResults(queryClient);
		selected = null;
		showSuccess('Submission deleted successfully.');
		void list.refreshAfterRemoval(submission);
	}
</script>

<AdminList
	{list}
	rowKey={(submission) => submission.id}
	layout="submissions"
	title="Submissions"
	icon={Flag}
	section="Flag attempts"
	sectionIcon={ListChecks}
	columns={[
		{ label: 'ID', width: 'w-13', skeleton: 'id' },
		...(authState.userMode ? [] : [{ label: 'User' }]),
		{ label: authState.userMode ? 'Player' : 'Team' },
		{ label: 'Challenge' },
		{ label: 'Flag', width: 'w-1/5', skeleton: 'badge' },
		{ label: 'Status', width: 'w-30', skeleton: 'badge' },
		{ label: 'Time', width: 'w-26' },
		...(admin ? [{ label: 'Actions', width: 'w-16', skeleton: 'action' as const }] : [])
	]}
>
	{#snippet children(submission)}
		{@const date = new Date(submission.timestamp)}

		<td
			data-slot="table-cell"
			class={Table.cellClass(
				'font-mono text-xs wrap-anywhere whitespace-normal text-muted-foreground @max-3xl/admin:col-start-3 @max-3xl/admin:row-start-1 @max-3xl/admin:self-start @max-3xl/admin:text-right'
			)}
		>
			<span class="@3xl/admin:hidden">#</span>{submission.id}
		</td>
		{#if !authState.userMode}
			<td
				data-slot="table-cell"
				class={Table.cellClass('wrap-anywhere whitespace-normal @max-3xl/admin:col-span-full')}
			>
				<ActivityLink kind="user" id={submission.user_id} name={submission.user_name} />
			</td>
		{/if}
		<td
			data-slot="table-cell"
			class={Table.cellClass('wrap-anywhere whitespace-normal @max-3xl/admin:col-span-full')}
		>
			<ActivityLink kind="team" id={submission.team_id} name={submission.team_name} />
		</td>
		<td
			data-slot="table-cell"
			class={Table.cellClass(
				'wrap-anywhere whitespace-normal @max-3xl/admin:col-span-2 @max-3xl/admin:row-start-1'
			)}
		>
			<ActivityLink kind="challenge" id={submission.chall_id} name={submission.chall_name} />
		</td>
		<td data-slot="table-cell" class={Table.cellClass('min-w-0 @max-3xl/admin:col-span-full')}>
			<ExpandableCode label="flag" value={submission.flag} />
		</td>
		<td data-slot="table-cell" class={Table.cellClass()}>
			<div class="flex flex-wrap items-center gap-1">
				{#if submission.status === 'Correct'}
					<span
						class="inline-flex items-center gap-1 rounded-full bg-teal-500/10 px-2 py-1 text-xs font-medium text-teal-700 dark:text-teal-400"
					>
						<CircleCheck class="size-3.5" aria-hidden="true" />Correct
					</span>
				{:else}
					<span
						class="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive"
					>
						<CircleX class="size-3.5" aria-hidden="true" />Incorrect
					</span>
				{/if}
				{#if submission.first_blood}
					<span title="First blood">
						<Droplet class="size-3.5 fill-current text-red-500" aria-hidden="true" />
						<span class="sr-only">First blood</span>
					</span>
				{/if}
			</div>
		</td>
		<td
			data-slot="table-cell"
			class={Table.cellClass(
				'text-xs wrap-anywhere whitespace-normal text-muted-foreground tabular-nums last:text-right @max-3xl/admin:last:col-span-2'
			)}
		>
			<time datetime={submission.timestamp} title={date.toLocaleString()}>
				<span class="sm:hidden">{formatTimeAgo(submission.timestamp)}</span>
				<span class="hidden sm:block">{date.toLocaleDateString()}</span>
				<span class="hidden sm:block">{date.toLocaleTimeString()}</span>
			</time>
		</td>
		{#if admin}
			<td data-slot="table-cell" class={Table.cellClass('text-right')}>
				<Button
					variant="ghost"
					size="icon"
					class="rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
					aria-label="Delete submission {submission.id}"
					title="Delete submission"
					onclick={() => (selected = submission)}
					disabled={list.loading}
				>
					<Trash2 aria-hidden="true" />
				</Button>
			</td>
		{/if}
	{/snippet}
</AdminList>

{#if admin && selected}
	{@const submission = selected}
	<AdminDialog
		title="Delete submission?"
		icon={Trash2}
		action="Delete submission"
		destructive
		onconfirm={() => remove(submission)}
		onclose={() => (selected = null)}
	>
		{#snippet description()}
			This will permanently delete submission #{submission.id} from
			<strong class="text-foreground">{submission.team_name}</strong> for
			<strong class="text-foreground">{submission.chall_name}</strong>.
		{/snippet}
	</AdminDialog>
{/if}
