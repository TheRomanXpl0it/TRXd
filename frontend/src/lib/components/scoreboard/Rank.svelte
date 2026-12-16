<script lang="ts">
	let { rank }: { rank: number } = $props();

	const medals = [
		'text-amber-700 dark:text-amber-300',
		'text-slate-600 dark:text-slate-300',
		'text-orange-800 dark:text-orange-300'
	];
</script>

{#if rank <= 3}
	<span
		class="relative inline-grid h-9 w-10 place-items-center text-base font-black tabular-nums sm:w-12 sm:text-lg {medals[
			rank - 1
		]}"
	>
		<svg
			class="absolute inset-0 size-full"
			viewBox="0 0 48 36"
			fill="currentColor"
			aria-hidden="true"
		>
			{#each [false, true] as mirror}
				<g transform={mirror ? 'translate(48) scale(-1 1)' : undefined}>
					<path d="M21 32C10 29 5 19 9 10" fill="none" stroke="currentColor" stroke-width="1.25" />
					<path
						d="M8 13Q7 7 13 3Q13 10 8 13M8 19Q3 16 4 9Q9 13 8 19M10 24Q4 23 2 17Q9 19 10 24M14 29Q7 30 5 24Q12 24 14 29M21 32Q14 36 10 31Q16 29 21 32"
					/>
					<path
						d="M8 19Q8 13 13 11Q13 17 8 19M10 24Q8 19 13 16Q14 21 10 24M14 29Q11 25 14 21Q17 25 14 29M20 32Q16 30 17 26Q21 27 20 32"
						opacity=".8"
					/>
				</g>
			{/each}
		</svg>
		<span><span class="sr-only">#</span>{rank}</span>
	</span>
{:else}
	<span
		class="block font-mono text-xs font-medium wrap-anywhere whitespace-normal text-muted-foreground tabular-nums sm:text-sm"
		>#{rank}</span
	>
{/if}
