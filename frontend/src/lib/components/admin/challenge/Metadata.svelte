<script lang="ts">
	import { Select as SelectPrimitive } from 'bits-ui';
	import { RefreshCw } from '@lucide/svelte';
	import type { ChallengeDraft } from '$lib/utils/challenge-draft';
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
		retry,
		minPoints,
		showErrors
	}: {
		draft: ChallengeDraft;
		categories: string[] | null | undefined;
		retry: () => void;
		minPoints: number;
		showErrors: boolean;
	} = $props();

	const instanceTypes = ['Static', 'Container', 'Compose'].map((value) => ({
		value,
		label: value
	}));
	const options = $derived(categories?.map((value) => ({ value, label: value })) ?? []);
	const invalidPoints = $derived(!Number.isInteger(draft.points) || draft.points < minPoints);
</script>

<div class="grid gap-5 @xl/admin:grid-cols-2">
	<div class="min-w-0 space-y-2">
		<Label for="name" class="font-semibold">Challenge name *</Label>
		<Input
			id="name"
			required
			bind:value={draft.name}
			aria-invalid={showErrors && !draft.name.trim()}
			class={settingsInput}
			autocomplete="off"
		/>
	</div>
	<div class="min-w-0 space-y-2">
		<Label for="category" class="font-semibold">Category *</Label>
		{#if categories === undefined}
			<Skeleton class="h-11 w-full rounded-lg" />
		{:else if !options.length}
			{#if categories}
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
					aria-invalid={showErrors && !draft.category}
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
	</div>
	<div class="col-span-full min-w-0 space-y-2">
		<Label for="description" class="font-semibold">Description (optional)</Label>
		<Textarea
			id="description"
			bind:value={draft.description}
			placeholder="Markdown supported"
			class="{settingsControl} min-h-32"
		/>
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
			required
			bind:value={draft.points}
			aria-invalid={showErrors && invalidPoints}
			class={settingsInput}
		/>
	</div>
	<SettingsToggle id="dynamic" label="Dynamic scoring" bind:checked={draft.dynamicScore} />
	<SettingsToggle id="hidden" label="Hidden" bind:checked={draft.hidden} />
	<div class="col-span-full min-w-0 space-y-2">
		<Label for="authors" class="font-semibold">Authors (comma separated)</Label>
		<Input id="authors" bind:value={draft.authorsCsv} autocomplete="off" class={settingsInput} />
	</div>
	<div class="min-w-0 space-y-2">
		<Label for="challenge-tags" class="font-semibold">Tags</Label>
		<TagInput id="challenge-tags" bind:value={draft.tags} placeholder="Add a tag and press Enter" />
	</div>
	<div class="min-w-0 space-y-2">
		<Label for="author-tags" class="font-semibold">Author-only tags</Label>
		<TagInput
			id="author-tags"
			bind:value={draft.authorTags}
			placeholder="Add a tag and press Enter"
		/>
	</div>
</div>
