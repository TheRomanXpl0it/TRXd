<script lang="ts" generics="T">
	import { onDestroy } from 'svelte';
	import { Search, User, Users } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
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
		byName: (query: string) => Promise<T[]>;
		byEmail: (query: string) => Promise<T[]>;
		active?: boolean;
		pending?: boolean;
		results: T[];
	} = $props();

	const fields = ['name', 'email'] as const;
	let field = $state<(typeof fields)[number]>('name');
	let query = $state('');
	let status = $state<'idle' | 'waiting' | 'loading' | 'done' | 'error'>('idle');
	let error = $state('');
	let timer: ReturnType<typeof setTimeout>;
	let requestId = 0;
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

	async function search() {
		const term = query.trim();
		if (!term || status === 'loading') return;
		clearTimeout(timer);
		const id = ++requestId;
		pending = true;
		status = 'loading';
		try {
			const rows = await (field === 'name' ? byName : byEmail)(term);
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
			if (id === requestId) pending = false;
		}
	}
</script>

<Card.Root>
	<Card.Header>
		<Card.Title class="text-lg">Search {entity}s</Card.Title>
		<Card.Description>
			{entity === 'team'
				? 'Look up a team by its exact name or email address'
				: 'Look up a user by name or email address'}
		</Card.Description>
	</Card.Header>
	<Card.Content>
		<form
			class="flex flex-col gap-3 @2xl/admin:flex-row @2xl/admin:items-center"
			onsubmit={(event) => {
				event.preventDefault();
				void search();
			}}
		>
			<div
				class="inline-flex shrink-0 gap-1 rounded-lg bg-muted p-1 text-muted-foreground"
				role="group"
				aria-label="Search by"
			>
				{#each fields as option}
					<button
						type="button"
						aria-pressed={field === option}
						class="flex-1 rounded-md px-4 py-1.5 text-xs font-bold tracking-wider uppercase transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
						onclick={() => {
							if (field === option) return;
							field = option;
							updateQuery('');
						}}
					>
						{option === 'name' ? 'Name' : 'Email'}
					</button>
				{/each}
			</div>
			<div class="relative min-w-0 flex-1">
				{#if status === 'loading'}
					<Spinner class="absolute top-1/2 left-3 size-4 -translate-y-1/2" />
				{:else}
					<Search
						class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
					/>
				{/if}
				<Input
					type="search"
					value={query}
					oninput={(event) => updateQuery(event.currentTarget.value)}
					aria-label="Search {entity}s by {field}"
					aria-busy={pending}
					{placeholder}
					class="pl-9"
				/>
			</div>
			<Button type="submit" disabled={!active || status === 'loading'} class="shrink-0"
				>Search</Button
			>
		</form>
	</Card.Content>
</Card.Root>

{#if status === 'error'}
	<ErrorMessage title="Failed to search {entity}s" message={error} onRetry={search} />
{:else if status === 'done' && !results.length}
	<div
		role="status"
		class="content-reveal flex flex-col items-center rounded-lg border border-dashed bg-muted/20 px-4 py-12 text-center"
	>
		{#if entity === 'team'}
			<Users class="mb-2 size-10 text-muted-foreground/50" />
		{:else}
			<User class="mb-2 size-10 text-muted-foreground/50" />
		{/if}
		<p class="max-w-full text-sm wrap-anywhere text-muted-foreground">
			No {entity} found with {field}
			<span class="font-medium text-foreground">"{query.trim()}"</span>
		</p>
	</div>
{/if}
