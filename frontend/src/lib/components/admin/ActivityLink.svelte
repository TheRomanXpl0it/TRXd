<script module lang="ts">
	export { profileLink, challengeLink };
	const link =
		'rounded-sm font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-teal-600';
</script>

{#snippet profileLink(
	label: 'Team' | 'Player' | 'User',
	id?: number,
	name?: string,
	showId?: boolean
)}
	<span class="mr-1 text-xs text-muted-foreground @3xl/admin:hidden">{label}</span>
	{#if id != null && name}
		<a
			href={label === 'Team' ? `/team/${id}` : `/account/${id}`}
			class="{link} hover:text-teal-700 dark:hover:text-teal-400"
		>
			{name}
		</a>
	{:else}
		{name || 'N/A'}
	{/if}
	{#if showId && id != null}
		<span class="ml-1 font-mono text-xs text-muted-foreground">#{id}</span>
	{/if}
{/snippet}

{#snippet challengeLink(id?: number, name?: string, showId?: boolean)}
	{#if id != null && name}
		<a href="/challenges?id={id}" class="{link} font-semibold text-teal-700 dark:text-teal-400">
			{name}
		</a>
	{:else}
		{name || 'N/A'}
	{/if}
	{#if showId && id != null}
		<span class="ml-1 font-mono text-xs text-muted-foreground">#{id}</span>
	{/if}
{/snippet}
