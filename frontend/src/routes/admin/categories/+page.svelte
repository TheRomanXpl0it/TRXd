<script lang="ts">
	import { FolderTree, Layers, Pencil, Plus, Trash2 } from '@lucide/svelte';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { getCategories, createCategory, deleteCategory, updateCategory } from '$lib/categories';
	import { showSuccess, showError } from '$lib/utils/toast';
	import { AdminListState } from '$lib/utils/admin-list.svelte';
	import AdminList from '$lib/components/admin/AdminList.svelte';
	import AdminDialog from '$lib/components/admin/AdminDialog.svelte';
	import CategoryIcon from '$lib/components/challenges/CategoryIcon.svelte';
	import { settingsInput } from '$lib/components/settings/styles';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Spinner } from '$lib/components/ui/spinner';
	import * as Table from '$lib/components/ui/table';

	const client = useQueryClient();
	const compareNames = (a: string, b: string) => a.localeCompare(b);
	const list = new AdminListState(async () => ({
		rows: [...(await getCategories())].sort(compareNames)
	}));

	let creating = $state(false);
	let categoryName = $state('');
	let renameValue = $state('');
	let selected = $state<{ action: 'rename' | 'delete'; name: string } | null>(null);
	const busy = $derived(creating || list.loading);

	function invalidate() {
		void client.invalidateQueries({ queryKey: ['categories'] });
		void client.invalidateQueries({ queryKey: ['challenges'] });
	}

	async function create(event: SubmitEvent) {
		event.preventDefault();
		const name = categoryName.trim();
		if (!name || busy) return;
		creating = true;
		try {
			await createCategory(name);
			categoryName = '';
			list.rows = [...list.rows, name].sort(compareNames);
			list.total = list.rows.length;
			showSuccess(`Category "${name}" created.`);
			invalidate();
			await list.load();
		} catch (error) {
			showError(error, 'Failed to create category.');
		} finally {
			creating = false;
		}
	}

	async function rename(name: string) {
		const next = renameValue.trim();
		await updateCategory(name, next);
		selected = null;
		list.rows = list.rows.map((item) => (item === name ? next : item)).sort(compareNames);
		showSuccess(`Category renamed to "${next}".`);
		invalidate();
		void list.load();
	}

	async function remove(name: string) {
		await deleteCategory(name);
		selected = null;
		showSuccess(`Category "${name}" deleted.`);
		invalidate();
		void list.refreshAfterRemoval(name);
	}
</script>

<AdminList
	{list}
	layout="categories"
	rowKey={(name) => name}
	title="Categories"
	icon={FolderTree}
	section="Challenge categories"
	sectionIcon={Layers}
	disabled={creating}
	columns={[{ label: 'Name' }, { label: 'Actions', width: 'w-24', skeleton: 'actions' }]}
>
	{#snippet controls()}
		<form onsubmit={create} class="flex items-end gap-2 sm:gap-3">
			<div class="min-w-0 flex-1 space-y-2">
				<Label for="name" class="font-semibold">Category name</Label>
				<Input
					id="name"
					placeholder="e.g. Crypto"
					bind:value={categoryName}
					disabled={creating}
					class={settingsInput}
					autocomplete="off"
					required
				/>
			</div>
			<Button type="submit" disabled={busy || !categoryName.trim()} class="h-11 rounded-lg">
				{#if creating}
					<Spinner />Adding...
				{:else}
					<Plus aria-hidden="true" />Add
				{/if}
			</Button>
		</form>
	{/snippet}
	{#snippet children(name)}
		<Table.Cell class="font-semibold wrap-anywhere whitespace-normal">
			<div class="flex items-center gap-2.5">
				<CategoryIcon category={name} />
				<span class="min-w-0">{name}</span>
			</div>
		</Table.Cell>
		<Table.Cell class="text-right">
			<div class="flex justify-end gap-1">
				<Button
					variant="ghost"
					size="icon"
					class="rounded-lg text-muted-foreground hover:bg-teal-500/10 hover:text-teal-700 dark:hover:text-teal-400"
					disabled={busy}
					onclick={() => {
						renameValue = name;
						selected = { action: 'rename', name };
					}}
					aria-label="Rename {name}"
				>
					<Pencil aria-hidden="true" />
				</Button>
				<Button
					variant="ghost"
					size="icon"
					class="rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
					disabled={busy}
					onclick={() => (selected = { action: 'delete', name })}
					aria-label="Delete {name}"
				>
					<Trash2 aria-hidden="true" />
				</Button>
			</div>
		</Table.Cell>
	{/snippet}
</AdminList>

{#if selected}
	{@const name = selected.name}
	{@const editing = selected.action === 'rename'}
	<AdminDialog
		title={editing ? 'Rename category' : 'Delete category?'}
		icon={editing ? Pencil : Trash2}
		action={editing ? 'Rename' : 'Delete category'}
		destructive={!editing}
		disabled={editing && (!renameValue.trim() || renameValue.trim() === name)}
		onconfirm={() => (editing ? rename(name) : remove(name))}
		onclose={() => (selected = null)}
	>
		{#snippet description()}
			{#if editing}
				Enter a new name for <strong class="text-foreground">{name}</strong>.
			{:else}
				This will permanently delete the category <strong class="text-foreground">{name}</strong>.
			{/if}
		{/snippet}
		{#if editing}
			<div class="space-y-2">
				<Label for="rename-category-input" class="font-semibold">New category name</Label>
				<Input
					id="rename-category-input"
					bind:value={renameValue}
					class={settingsInput}
					autocomplete="off"
				/>
			</div>
		{/if}
	</AdminDialog>
{/if}
