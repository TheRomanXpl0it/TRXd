<script lang="ts">
	import { FolderTree, Layers, Pencil, Plus, Trash2 } from '@lucide/svelte';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { getCategories, createCategory, deleteCategory, updateCategory } from '$lib/categories';
	import { showSuccess, showError } from '$lib/utils/toast';
	import { AdminListState } from '$lib/utils/admin-list.svelte';
	import { invalidateResults } from '$lib/utils/challenge-cache';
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
	const maxNameLength = 32;
	const newCategory = $derived(validateName(categoryName));
	const renamedCategory = $derived(validateName(renameValue, selected?.name));

	function validateName(value: string, current?: string) {
		const name = value.trim();
		// The API counts Unicode code points. HTML maxlength counts UTF-16 code units.
		const tooLong = [...name].length > maxNameLength;
		return { name, tooLong, valid: !!name && name !== current && !tooLong };
	}

	function invalidate() {
		void client.invalidateQueries({ queryKey: ['categories'] });
		invalidateResults(client);
	}

	async function create(event: SubmitEvent) {
		event.preventDefault();
		if (!newCategory.valid || busy) return;
		const { name } = newCategory;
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
		if (!renamedCategory.valid) return;
		const next = renamedCategory.name;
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
		<form onsubmit={create} class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 sm:gap-x-3">
			<div class="min-w-0 flex-1 space-y-2">
				<Label for="name" class="font-semibold">Category name</Label>
				<Input
					id="name"
					placeholder="e.g. Crypto"
					bind:value={categoryName}
					aria-invalid={newCategory.tooLong}
					aria-describedby={newCategory.tooLong ? 'name-limit' : undefined}
					disabled={creating}
					class={settingsInput}
					autocomplete="off"
					required
				/>
			</div>
			<Button type="submit" disabled={busy || !newCategory.valid} class="h-11 rounded-lg">
				{#if creating}
					<Spinner />Adding...
				{:else}
					<Plus aria-hidden="true" />Add
				{/if}
			</Button>
			{#if newCategory.tooLong}
				<p id="name-limit" role="alert" class="col-span-full text-sm text-destructive">
					Use at most {maxNameLength} characters for the category name.
				</p>
			{/if}
		</form>
	{/snippet}
	{#snippet children(name)}
		<td
			data-slot="table-cell"
			class={Table.cellClass('font-semibold wrap-anywhere whitespace-normal')}
		>
			<div class="flex items-center gap-2.5">
				<CategoryIcon category={name} />
				<span class="min-w-0">{name}</span>
			</div>
		</td>
		<td data-slot="table-cell" class={Table.cellClass('text-right')}>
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
		</td>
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
		disabled={editing && !renamedCategory.valid}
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
					aria-invalid={renamedCategory.tooLong}
					aria-describedby={renamedCategory.tooLong ? 'rename-limit' : undefined}
					class={settingsInput}
					autocomplete="off"
				/>
				{#if renamedCategory.tooLong}
					<p id="rename-limit" role="alert" class="text-sm text-destructive">
						Use at most {maxNameLength} characters for the category name.
					</p>
				{/if}
			</div>
		{/if}
	</AdminDialog>
{/if}
