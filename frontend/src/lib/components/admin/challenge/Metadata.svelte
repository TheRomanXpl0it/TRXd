<script lang="ts">
	import { Select as SelectPrimitive } from 'bits-ui';
	import { RefreshCw } from '@lucide/svelte';
	import type { ChallengeDraft } from '$lib/utils/challenge-draft';
	import { MAX_INT32 } from '$lib/utils/limits';
	import CategorySelect from '$lib/components/challenges/CategorySelect.svelte';
	import TagInput from '$lib/components/challenges/TagInput.svelte';
	import SettingsToggle from '$lib/components/settings/SettingsToggle.svelte';
	import { settingsControl, settingsInput } from '$lib/components/settings/styles';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Select from '$lib/components/ui/select';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Textarea } from '$lib/components/ui/textarea';

	let {
		draft = $bindable(),
		categories,
		categoryError,
		retry,
		minPoints,
		errors
	}: {
		draft: ChallengeDraft;
		categories: string[] | undefined;
		categoryError: string;
		retry: () => void;
		minPoints: number;
		errors: Record<string, string>;
	} = $props();

	const instanceTypes = ['Static', 'Container', 'Compose'].map((value) => ({
		value,
		label: value
	}));
	const options = $derived(categories?.map((value) => ({ value, label: value })) ?? []);
</script>

{#snippet fieldError(id: string)}
	{#if errors[id]}
		<p class="text-sm text-destructive" id={id + '-error'}>{errors[id]}</p>
	{/if}
{/snippet}

<div class="grid gap-5 @xl/admin:grid-cols-2">
	<div class="min-w-0 space-y-2">
		<Label for="name" class="font-semibold">Challenge name *</Label>
		<Input
			id="name"
			required
			bind:value={draft.name}
			aria-invalid={!!errors.name}
			aria-describedby={errors.name ? 'name-error' : undefined}
			class={settingsInput}
			autocomplete="off"
		/>
		{@render fieldError('name')}
	</div>
	<div class="min-w-0 space-y-2">
		<Label for="category" class="font-semibold">Category *</Label>
		{#if categories === undefined}
			<Skeleton class="h-11 w-full rounded-lg" />
		{:else if !options.length}
			{#if categoryError}
				<p role="alert" class="text-sm wrap-anywhere text-destructive">{categoryError}</p>
			{:else}
				<p class="text-sm text-muted-foreground">
					<a
						href="/admin/categories"
						target="_blank"
						rel="noopener"
						class="text-teal-700 underline dark:text-teal-400">Create a category</a
					> to get started.
				</p>
			{/if}
			<Button
				id="category"
				aria-label="Retry loading categories"
				variant="outline"
				type="button"
				class="h-11 w-full rounded-lg"
				onclick={retry}
			>
				<RefreshCw aria-hidden="true" />Retry loading categories
			</Button>
		{:else}
			<Select.Root type="single" bind:value={draft.category} items={options}>
				<Select.Trigger
					id="category"
					aria-label="Category"
					aria-required="true"
					aria-invalid={!!errors.category}
					aria-describedby={errors.category ? 'category-error' : undefined}
					class="{settingsControl} w-full data-[size=default]:h-11"
				>
					<span class="truncate"><SelectPrimitive.Value placeholder="Select category..." /></span>
				</Select.Trigger>
				<Select.Content class="w-(--bits-select-anchor-width) rounded-lg">
					{#each options as option (option.value)}
						<Select.Item value={option.value} class="min-h-9 wrap-anywhere whitespace-normal"
							>{option.label}</Select.Item
						>
					{/each}
				</Select.Content>
			</Select.Root>
		{/if}
		{@render fieldError('category')}
	</div>
	<div class="col-span-full min-w-0 space-y-2">
		<Label for="description" class="font-semibold">Description (optional)</Label>
		<Textarea
			id="description"
			bind:value={draft.description}
			aria-invalid={!!errors.description}
			aria-describedby={errors.description ? 'description-error' : undefined}
			placeholder="Markdown supported"
			class="{settingsControl} min-h-32"
		/>
		{@render fieldError('description')}
	</div>
	<div class="min-w-0 space-y-2">
		<Label for="instance_type" class="font-semibold">Instance type</Label>
		<CategorySelect
			id="instance_type"
			widthClass="w-full"
			className={settingsInput}
			searchPlaceholder="Search instance types..."
			groupLabel="Instance types"
			items={instanceTypes}
			bind:value={draft.instanceType}
		/>
	</div>
	<div class="min-w-0 space-y-2">
		<Label for="points" class="font-semibold">Initial points *</Label>
		<Input
			id="points"
			type="number"
			min={minPoints}
			max={MAX_INT32}
			required
			bind:value={draft.points}
			aria-invalid={!!errors.points}
			aria-describedby={errors.points ? 'points-error' : undefined}
			class={settingsInput}
		/>
		{@render fieldError('points')}
	</div>
	<SettingsToggle id="dynamic" label="Dynamic scoring" bind:checked={draft.dynamicScore} />
	<SettingsToggle id="hidden" label="Hidden" bind:checked={draft.hidden} />
	<div class="col-span-full min-w-0 space-y-2">
		<Label for="authors" class="font-semibold">Authors (comma separated)</Label>
		<Input
			id="authors"
			bind:value={draft.authorsCsv}
			autocomplete="off"
			class={settingsInput}
			aria-invalid={!!errors.authors}
			aria-describedby={errors.authors ? 'authors-error' : undefined}
		/>
		{@render fieldError('authors')}
	</div>
	<div class="min-w-0 space-y-2">
		<Label for="challenge-tags" class="font-semibold">Tags</Label>
		<TagInput
			id="challenge-tags"
			bind:value={draft.tags}
			placeholder="Add a tag and press Enter"
			error={errors['challenge-tags']}
		/>
	</div>
	<div class="min-w-0 space-y-2">
		<Label for="author-tags" class="font-semibold">Author-only tags</Label>
		<TagInput
			id="author-tags"
			bind:value={draft.authorTags}
			error={errors['author-tags']}
			placeholder="Add a tag and press Enter"
		/>
	</div>
</div>
