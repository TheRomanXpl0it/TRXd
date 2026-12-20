<script lang="ts">
	import Markdown from '$lib/components/Markdown.svelte';
	import type { SiteContent } from '$lib/site-content';

	let { home }: { home: SiteContent['home'] } = $props();
</script>

<div class="mx-auto max-w-7xl space-y-12 px-4 py-10 wrap-anywhere sm:px-6 sm:py-14 lg:px-8">
	{#if home.rulesTitle || home.rulesMarkdown}
		<section id="rules" class="grid gap-4 md:grid-cols-3">
			<h2>{home.rulesTitle || 'Rules'}</h2>
			{#if home.rulesMarkdown}
				<Markdown content={home.rulesMarkdown} class="min-w-0 leading-7 md:col-span-2" />
			{/if}
		</section>
	{/if}

	{#if home.prizes.length}
		<section id="prizes" class="grid gap-4 md:grid-cols-3">
			<h2>Prizes</h2>
			<ul class="divide-y md:col-span-2">
				{#each home.prizes as prize}
					<li class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 first:pt-0">
						<div>
							{#if prize.label}<h3>{prize.label}</h3>{/if}
							{#if prize.desc}<p class="text-sm text-muted-foreground">{prize.desc}</p>{/if}
						</div>
						<strong class="font-mono text-lg text-teal-700 dark:text-teal-300"
							>{prize.amount}</strong
						>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if home.sponsors.length}
		<section id="sponsors" class="grid gap-4 md:grid-cols-3">
			<h2>{home.sponsorsTitle || 'Sponsors'}</h2>
			<ul class="space-y-8 md:col-span-2">
				{#each home.sponsors as sponsor}
					<li class="flex min-w-0 flex-wrap gap-5">
						{#if sponsor.logo}
							<img
								src={sponsor.logo}
								alt=""
								width="80"
								height="80"
								loading="lazy"
								class="size-20 rounded-xl border bg-white object-contain p-2"
							/>
						{/if}
						<div class="min-w-[min(100%,14rem)] flex-1">
							<h3>
								{#if sponsor.url}
									<a
										href={sponsor.url}
										target="_blank"
										rel="noopener noreferrer"
										class="underline decoration-teal-500 underline-offset-4 hover:decoration-2"
										>{sponsor.name}</a
									>
								{:else}
									{sponsor.name}
								{/if}
							</h3>
							{#if sponsor.description}
								<Markdown content={sponsor.description} class="leading-7" />
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>

<style>
	h2 {
		font-size: 1.65rem;
		font-weight: 850;
		line-height: 1.2;
		letter-spacing: -0.045em;
	}

	h3 {
		font-size: 1.125rem;
		font-weight: 700;
	}
</style>
