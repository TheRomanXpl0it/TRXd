<script lang="ts">
	import { Skeleton } from '$lib/components/ui/skeleton';
	import * as Card from '$lib/components/ui/card';

	let {
		label,
		team = false,
		own = false
	}: { label: string; team?: boolean; own?: boolean } = $props();
</script>

<div role="status" aria-label={label} class="mx-auto max-w-5xl space-y-6 py-2 sm:py-6">
	<Card.Root class="border-0 bg-gradient-to-br from-muted/20 to-background py-0">
		<Card.Content
			class="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6"
		>
			<Skeleton class="size-20 shrink-0 rounded-full" />
			<div
				class="flex w-full min-w-0 flex-col justify-center gap-3 sm:flex-1 {own
					? 'h-36 sm:h-37'
					: 'h-21 sm:h-22'}"
			>
				{#if !team}
					<Skeleton class="h-4 w-24 rounded-full" />
				{/if}
				<Skeleton class="h-6 w-56 max-w-full sm:h-7" />
				<Skeleton class="h-3 w-24" />
				{#if own || team}<Skeleton class="h-3 w-40 max-w-full" />{/if}
				{#if own}<Skeleton class="h-3 w-28" />{/if}
			</div>
			<div
				class="mt-2 flex w-full justify-between gap-8 border-t pt-4 sm:mt-0 sm:w-auto sm:border-t-0 sm:border-l sm:pt-0 sm:pl-8"
			>
				{#each Array(2) as _}
					<div
						class="flex flex-col justify-center gap-2 sm:items-end {team
							? 'h-[51px]'
							: 'h-12 sm:h-13'}"
					>
						<Skeleton class="h-2.5 w-14" />
						<Skeleton class="h-6 w-10" />
					</div>
				{/each}
			</div>
		</Card.Content>
	</Card.Root>
	<div
		class="mx-auto flex h-10 w-fit max-w-full items-center gap-8 rounded-lg bg-muted px-6 sm:px-10"
	>
		<Skeleton class="h-3.5 w-20 bg-background/80" />
		<Skeleton class="h-3.5 w-16 bg-background/80" />
	</div>
	<div class="grid gap-4 lg:grid-cols-7">
		<Card.Root class="min-h-32 items-center justify-center border-0 lg:col-span-3">
			<Skeleton class="size-20 rounded-full" />
		</Card.Root>
		<Card.Root class="justify-center gap-4 border-0 px-6 lg:col-span-4">
			<Skeleton class="h-3.5 w-1/2" />
			<Skeleton class="h-3 w-full" />
			<Skeleton class="h-3 w-3/4" />
		</Card.Root>
	</div>
</div>
