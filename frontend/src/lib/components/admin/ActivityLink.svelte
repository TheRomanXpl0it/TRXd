<script lang="ts">
	import { authState } from '$lib/stores/auth';

	let {
		kind,
		id,
		name,
		showId = false
	}: {
		kind: 'challenge' | 'team' | 'user';
		id?: number;
		name?: string;
		showId?: boolean;
	} = $props();

	const label = $derived(kind === 'team' ? (authState.userMode ? 'Player' : 'Team') : 'User');
	const href = $derived(
		kind === 'challenge'
			? `/challenges?id=${id}`
			: kind === 'team' && !authState.userMode
				? `/team/${id}`
				: `/account/${id}`
	);
</script>

{#if kind !== 'challenge'}
	<span class="mr-1 text-xs text-muted-foreground @3xl/admin:hidden">{label}</span>
{/if}
{#if id != null && name}
	<a
		{href}
		class="rounded-sm font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-teal-600 {kind ===
		'challenge'
			? 'font-semibold text-teal-700 dark:text-teal-400'
			: 'hover:text-teal-700 dark:hover:text-teal-400'}"
	>
		{name}
	</a>
{:else}
	{name || 'N/A'}
{/if}
{#if showId && id != null}
	<span class="ml-1 font-mono text-xs text-muted-foreground">#{id}</span>
{/if}
