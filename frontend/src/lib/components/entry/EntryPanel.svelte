<script lang="ts">
	import type { Snippet } from 'svelte';
	import EntryArtwork from './EntryArtwork.svelte';

	let {
		title,
		description,
		team = false,
		dense = false,
		intro,
		children,
		footer
	}: {
		title: string;
		description?: string;
		team?: boolean;
		dense?: boolean;
		intro?: Snippet;
		children: Snippet;
		footer?: Snippet;
	} = $props();
</script>

<div class="entry-page flex items-center justify-center" class:dense>
	<section
		aria-labelledby="entry-heading"
		class="entry-panel grid w-full max-w-[28rem] overflow-hidden rounded-2xl border bg-card shadow-xl shadow-black/5 md:max-w-[56rem] md:grid-cols-[minmax(0,0.93fr)_minmax(0,1.07fr)] dark:shadow-black/25"
	>
		<div class="entry-art relative overflow-hidden bg-[#082d34]" aria-hidden="true">
			<EntryArtwork {team} />
		</div>
		<div
			class="entry-body flex min-w-0 flex-col gap-5 p-5 max-[360px]:gap-4 max-[360px]:p-4 sm:gap-6 sm:p-8 lg:px-12 lg:py-10"
		>
			<header class="space-y-2">
				<h1
					id="entry-heading"
					class="text-[1.7rem] leading-tight font-extrabold tracking-tight text-balance max-[360px]:text-2xl sm:text-[2rem]"
				>
					{title}
				</h1>
				{#if description}
					<p class="text-sm leading-relaxed text-pretty text-muted-foreground">{description}</p>
				{/if}
				{@render intro?.()}
			</header>
			{@render children()}
			{#if footer}
				<div class="text-center text-sm text-muted-foreground">
					{@render footer()}
				</div>
			{/if}
		</div>
	</section>
</div>

<style>
	.entry-page {
		min-height: calc(100dvh - var(--navbar-height) - 3rem);
	}
	/* Keep the frame independent of the number of fields and of inline errors.
	   Long messages or enlarged text can scroll without resizing the artwork. */
	.entry-body {
		block-size: 34.5rem;
		justify-content: safe center;
		overflow-y: auto;
		scrollbar-width: thin;
	}
	.entry-body > :global(*) {
		flex-shrink: 0;
	}
	.dense .entry-body {
		gap: 1rem;
		padding-block: 1rem;
	}
	.entry-art {
		aspect-ratio: 3.2;
	}

	@media (min-width: 48rem) {
		.entry-body {
			block-size: 37rem;
		}
		.entry-art {
			aspect-ratio: auto;
		}
	}
	@media (width < 48rem) and (height <= 42rem) {
		.entry-art {
			display: none;
		}
		.entry-body {
			block-size: 33rem;
			gap: 1rem;
			padding-block: 1rem;
		}
		.dense .entry-body {
			gap: 0.75rem;
			padding-block: 0.75rem;
		}
		.dense .entry-body :global(fieldset > :not(:last-child)) {
			margin-bottom: 0.5rem;
		}
	}
</style>
