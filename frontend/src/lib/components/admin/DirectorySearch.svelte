<script lang="ts" generics="T">
	import { onDestroy } from 'svelte';
	import { Mail, Search, SearchX, UserRound, Users, X } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import SettingsTab from '$lib/components/settings/SettingsTab.svelte';
	import { Input } from '$lib/components/ui/input';
	import { Spinner } from '$lib/components/ui/spinner';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';

	let {
		entity,
		byName,
		byEmail,
		active = $bindable(false),
		pending = $bindable(false),
		results = $bindable([])
	}: {
		entity: 'team' | 'user';
		byName: (query: string, signal: AbortSignal) => Promise<T[]>;
		byEmail: (query: string, signal: AbortSignal) => Promise<T[]>;
		active?: boolean;
		pending?: boolean;
		results: T[];
	} = $props();

	const fields = ['name', 'email'] as const;
	let field = $state<(typeof fields)[number]>('name');
	let query = $state('');
	let input = $state<HTMLInputElement | null>(null);
	let status = $state<'idle' | 'waiting' | 'loading' | 'done' | 'error'>('idle');
	let error = $state('');
	let timer: ReturnType<typeof setTimeout>;
	let requestId = 0;
	let controller: AbortController | undefined;
	const placeholder = $derived(
		entity === 'team'
			? field === 'name'
				? 'Exact team name'
				: 'Team email'
			: field === 'name'
				? 'Name'
				: 'Email'
	);

	function cancelSearch() {
		clearTimeout(timer);
		requestId++;
		controller?.abort();
		controller = undefined;
	}

	onDestroy(cancelSearch);

	function updateQuery(text: string) {
		// Invalidate older responses as soon as the text changes, even while typing.
		cancelSearch();
		query = text;
		active = !!text.trim();
		pending = active;
		results = [];
		status = active ? 'waiting' : 'idle';
		if (active) timer = setTimeout(search, 400);
	}

	export async function search() {
		const term = query.trim();
		if (!term || status === 'loading') return;
		clearTimeout(timer);
		const id = ++requestId;
		controller = new AbortController();
		pending = true;
		status = 'loading';
		try {
			const rows = await (field === 'name' ? byName : byEmail)(term, controller.signal);
			if (id !== requestId) return;
			results = rows;
			status = 'done';
		} catch (cause) {
			if (id !== requestId) return;
			error = cause instanceof Error ? cause.message : 'Please try again.';
			if (/not found|invalid|404/i.test(error)) {
				results = [];
				status = 'done';
			} else {
				status = 'error';
			}
		} finally {
			if (id === requestId) {
				controller = undefined;
				pending = false;
			}
		}
	}
</script>

<form
	class="flex flex-col gap-3 @xl/admin:flex-row @xl/admin:items-center @xl/admin:gap-5"
	onsubmit={(event) => {
		event.preventDefault();
		void search();
	}}
>
	<div class="flex shrink-0 gap-x-4 border-b" role="group" aria-label="Search by">
		{#each fields as option}
			<SettingsTab
				icon={option === 'email' ? Mail : entity === 'team' ? Users : UserRound}
				active={field === option}
				onclick={() => {
					if (field !== option) {
						field = option;
						updateQuery('');
					}
					input?.focus();
				}}
			>
				{option === 'name' ? 'Name' : 'Email'}
			</SettingsTab>
		{/each}
	</div>
	<div class="flex min-w-0 flex-1 items-center gap-2">
		<div class="group relative min-w-0 flex-1">
			<div
				class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted-foreground group-focus-within:text-teal-700 @max-xs/admin:hidden dark:group-focus-within:text-teal-300"
			>
				{#if status === 'loading'}
					<Spinner />
				{:else}
					<Search class="size-4" aria-hidden="true" />
				{/if}
			</div>
			<Input
				bind:ref={input}
				type="search"
				value={query}
				oninput={(event) => updateQuery(event.currentTarget.value)}
				onkeydown={(event) => {
					if (event.key === 'Escape') updateQuery('');
				}}
				aria-label="Search {entity}s by {field}"
				aria-busy={pending}
				autocomplete="off"
				spellcheck={false}
				{placeholder}
				class="h-11 rounded-lg bg-background/70 pr-9 pl-10 placeholder-shown:pr-3 focus-visible:border-teal-600 focus-visible:ring-teal-600/20 @max-xs/admin:pl-3 dark:bg-black/25 dark:focus-visible:border-teal-400 dark:focus-visible:ring-teal-400/15 [&::-webkit-search-cancel-button]:hidden"
			/>
			{#if query}
				<button
					type="button"
					aria-label="Clear search"
					class="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-teal-600"
					onclick={() => {
						updateQuery('');
						input?.focus();
					}}
				>
					<X class="size-4" aria-hidden="true" />
				</button>
			{/if}
		</div>
		<Button
			type="submit"
			disabled={!active || status === 'loading'}
			class="h-11 rounded-lg px-3 sm:px-5">Search</Button
		>
	</div>
</form>

{#if status === 'error'}
	<ErrorMessage title="Failed to search {entity}s" message={error} onRetry={search} />
{:else if status === 'done' && !results.length}
	<div
		role="status"
		class="content-reveal flex flex-col items-center gap-2 rounded-lg border border-dashed bg-muted/20 px-4 py-12 text-center"
	>
		<SearchX class="size-7 text-teal-700 dark:text-teal-400" aria-hidden="true" />
		<p class="max-w-full text-sm wrap-anywhere text-muted-foreground">
			No {entity} found with {field}
			<span class="font-medium text-foreground">"{query.trim()}"</span>
		</p>
	</div>
{/if}
