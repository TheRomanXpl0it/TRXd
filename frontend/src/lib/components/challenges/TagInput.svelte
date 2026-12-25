<script lang="ts">
	import { X } from '@lucide/svelte';
	import { uniqueEntries } from '$lib/utils/challenge-draft';

	let {
		placeholder = 'Add tags...',
		value = $bindable<string[]>([]),
		id,
		error
	}: {
		placeholder?: string;
		value?: string[];
		id?: string;
		error?: string;
	} = $props();

	let inputVal = $state('');
	let inputEl: HTMLInputElement | null = null;

	const tags = $derived(Array.isArray(value) ? value : []);

	function remove(tag: string) {
		value = tags.filter((t) => t !== tag);
	}

	function addTag() {
		const raw = inputVal.trim();
		if (!raw) return;
		value = uniqueEntries([...tags, ...raw.split(',')]);
		inputVal = '';
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' || e.key === ',') {
			e.preventDefault();
			addTag();
			return;
		}
		if (e.key === 'Backspace' && !inputVal && tags.length > 0) {
			remove(tags[tags.length - 1]);
		}
	}

	function onBlur() {
		if (inputVal.trim()) {
			addTag();
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<div
	class="flex min-h-11 w-full min-w-0 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-background/70 px-3 py-1.5 text-sm shadow-xs transition-[color,box-shadow] focus-within:border-teal-600 focus-within:ring-3 focus-within:ring-teal-600/20 dark:bg-black/25 dark:focus-within:border-teal-400 dark:focus-within:ring-teal-400/15"
	onclick={() => inputEl?.focus()}
	role="presentation"
>
	{#each tags as tag (tag)}
		<span
			class="inline-flex max-w-full items-center gap-1 rounded-full bg-teal-500/10 px-2.5 py-1 text-xs font-semibold wrap-anywhere text-teal-800 dark:text-teal-300"
		>
			{tag}
			<button
				type="button"
				class="shrink-0 cursor-pointer rounded-full transition-colors hover:text-destructive"
				onclick={(e) => {
					e.stopPropagation();
					remove(tag);
				}}
				aria-label={`Remove ${tag}`}
				title={`Remove ${tag}`}
			>
				<X class="h-3 w-3" />
			</button>
		</span>
	{/each}

	<input
		{id}
		bind:this={inputEl}
		bind:value={inputVal}
		aria-invalid={!!error}
		aria-describedby={error ? id + '-error' : undefined}
		placeholder={tags.length === 0 ? placeholder : ''}
		autocomplete="off"
		onkeydown={onKeydown}
		onblur={onBlur}
		class="min-w-[120px] flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
	/>
</div>
{#if error}
	<p id={id + '-error'} class="text-sm text-destructive">{error}</p>
{/if}
