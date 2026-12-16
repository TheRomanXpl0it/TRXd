<script lang="ts">
	import LoadingRows from '$lib/components/LoadingRows.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import * as Card from '$lib/components/ui/card';
	import * as Table from '$lib/components/ui/table';
	import * as Dialog from '$lib/components/ui/dialog';
	import { showSuccess, showError } from '$lib/utils/toast';
	import { getCategories, createCategory, deleteCategory, updateCategory } from '$lib/categories';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { siteContent } from '$lib/site-content';
	import { onMount } from 'svelte';
	import { Plus, Trash2, Pencil, RefreshCw } from '@lucide/svelte';

	let categories = $state<string[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let creating = $state(false);
	let categoryName = $state('');
	let renameDialogOpen = $state(false);
	let renameOriginal = $state('');
	let renameValue = $state('');
	let renaming = $state(false);

	const queryClient = useQueryClient();

	async function loadCategories() {
		loading = true;
		error = null;
		try {
			const res = await getCategories();
			categories = [...res].sort((a, b) => a.localeCompare(b));
		} catch (err: any) {
			error = err?.message ?? 'Failed to load categories';
			showError(err, 'Failed to load categories.');
		} finally {
			loading = false;
		}
	}

	async function handleCreate(e: SubmitEvent) {
		e.preventDefault();
		const name = categoryName.trim();
		if (!name) return;

		creating = true;
		try {
			await createCategory(name);
			showSuccess(`Category "${name}" created.`);
			categoryName = '';
			queryClient.invalidateQueries({ queryKey: ['categories'] });
			queryClient.invalidateQueries({ queryKey: ['challenges'] });
			await loadCategories();
		} catch (err: any) {
			showError(err, 'Failed to create category.');
		} finally {
			creating = false;
		}
	}

	async function handleDelete(name: string) {
		if (!confirm(`Are you sure you want to delete the category "${name}"?`)) return;

		try {
			await deleteCategory(name);
			showSuccess(`Category "${name}" deleted.`);
			queryClient.invalidateQueries({ queryKey: ['categories'] });
			queryClient.invalidateQueries({ queryKey: ['challenges'] });
			await loadCategories();
		} catch (err: any) {
			showError(err, 'Failed to delete category.');
		}
	}

	function openRename(name: string) {
		renameOriginal = name;
		renameValue = name;
		renameDialogOpen = true;
	}

	async function submitRename(e: SubmitEvent) {
		e.preventDefault();
		const trimmed = renameValue.trim();
		if (!trimmed || trimmed === renameOriginal || renaming) return;

		renaming = true;
		try {
			await updateCategory(renameOriginal, trimmed);
			showSuccess(`Category renamed to "${trimmed}".`);
			renameDialogOpen = false;
			queryClient.invalidateQueries({ queryKey: ['categories'] });
			queryClient.invalidateQueries({ queryKey: ['challenges'] });
			await loadCategories();
		} catch (err: any) {
			showError(err, 'Failed to rename category.');
		} finally {
			renaming = false;
		}
	}

	onMount(loadCategories);
</script>

<svelte:head>
	<title>Categories | {$siteContent.brand.adminTitleSuffix}</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">Categories</h1>
			<p class="mt-1 text-muted-foreground">Manage challenge categories for the platform</p>
		</div>
		<Button variant="outline" size="sm" onclick={loadCategories} disabled={loading}>
			<RefreshCw class="mr-2 h-4 w-4 {loading ? 'animate-spin' : ''}" />
			Refresh
		</Button>
	</div>

	<Card.Root>
		<Card.Header>
			<Card.Title class="text-lg">Add new category</Card.Title>
			<Card.Description>Create a new category for challenges</Card.Description>
		</Card.Header>
		<Card.Content>
			<form onsubmit={handleCreate} class="flex max-w-md items-center gap-3">
				<div class="min-w-0 flex-1">
					<Label for="name" class="sr-only">Category Name</Label>
					<Input
						id="name"
						placeholder="e.g. Crypto"
						bind:value={categoryName}
						disabled={creating}
						class="h-9"
					/>
				</div>
				<Button type="submit" disabled={creating || !categoryName.trim()} class="shrink-0 gap-1.5">
					{#if creating}
						<Spinner class="h-4 w-4" />
						Adding...
					{:else}
						<Plus class="h-4 w-4" />
						Add
					{/if}
				</Button>
			</form>
		</Card.Content>
	</Card.Root>

	{#if error && categories.length === 0}
		<div class="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
			<p class="font-semibold">Error loading categories</p>
			<p class="text-sm">{error}</p>
		</div>
	{:else}
		<Card.Root class="content-reveal overflow-hidden border-0 shadow-sm">
			<Card.Content class="p-0">
				<div class="w-full overflow-x-auto">
					<Table.Root class="table-fixed" aria-busy={loading}>
						<Table.Header class="bg-transparent [&_tr]:border-b-0">
							<Table.Row class="border-none hover:bg-transparent">
								<Table.Head
									class="h-8 py-1 pl-4 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Name</Table.Head
								>
								<Table.Head
									class="h-8 w-28 py-1 pr-4 text-right text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Actions</Table.Head
								>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#if loading && !categories.length}
								<LoadingRows
									label="Loading categories"
									columns={['text', 'actions']}
									height="h-9"
									rows={4}
								/>
							{:else if !categories.length}
								<Table.Row class="hover:bg-transparent">
									<Table.Cell
										colspan={2}
										class="h-36 text-center whitespace-normal text-muted-foreground"
										>No categories found.</Table.Cell
									>
								</Table.Row>
							{:else}
								{#each categories as name (name)}
									<Table.Row class="group border-none transition-colors hover:bg-muted/30">
										<Table.Cell class="py-1 pl-4 font-bold wrap-anywhere whitespace-normal"
											>{name}</Table.Cell
										>
										<Table.Cell class="space-x-1 py-1 pr-4 text-right whitespace-nowrap">
											<Button
												variant="ghost"
												size="icon"
												class="h-7 w-7 text-muted-foreground transition-colors hover:text-primary"
												onclick={() => openRename(name)}
												aria-label={`Rename ${name}`}
											>
												<Pencil class="h-3.5 w-3.5" />
											</Button>
											<Button
												variant="ghost"
												size="icon"
												class="h-7 w-7 text-muted-foreground transition-colors hover:text-destructive"
												onclick={() => handleDelete(name)}
												aria-label={`Delete ${name}`}
											>
												<Trash2 class="h-3.5 w-3.5" />
											</Button>
										</Table.Cell>
									</Table.Row>
								{/each}
							{/if}
						</Table.Body>
					</Table.Root>
				</div>
			</Card.Content>
		</Card.Root>
	{/if}
</div>

<Dialog.Root bind:open={renameDialogOpen}>
	<Dialog.Content class="sm:max-w-[400px]">
		<form onsubmit={submitRename}>
			<Dialog.Header>
				<Dialog.Title>Rename category</Dialog.Title>
				<Dialog.Description>
					Enter a new name for category <span class="font-semibold text-foreground"
						>{renameOriginal}</span
					>.
				</Dialog.Description>
			</Dialog.Header>
			<div class="py-4">
				<Label for="rename-category-input" class="sr-only">New category name</Label>
				<Input
					id="rename-category-input"
					bind:value={renameValue}
					disabled={renaming}
					placeholder="Category name"
				/>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="ghost" onclick={() => (renameDialogOpen = false)}>
					Cancel
				</Button>
				<Button
					type="submit"
					disabled={renaming || !renameValue.trim() || renameValue.trim() === renameOriginal}
				>
					{#if renaming}
						<Spinner class="mr-2 h-4 w-4" />
					{/if}
					Rename
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
