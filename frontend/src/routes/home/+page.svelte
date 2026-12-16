<script module lang="ts">
	declare const __GIT_HASH__: string;
</script>

<script lang="ts">
	import Markdown from '$lib/components/Markdown.svelte';
	import { siteContent } from '$lib/site-content';
	import { authState } from '$lib/stores/auth';
	import CountdownTimer from '$lib/components/CountdownTimer.svelte';

	const gitHash = __GIT_HASH__;
	const isAdmin = $derived(authState.user?.role === 'Admin');
	const hasRules = $derived(
		Boolean($siteContent.home.rulesTitle || $siteContent.home.rulesMarkdown)
	);
	const hasSponsors = $derived($siteContent.home.sponsors.length > 0);
	const hasSecondaryContent = $derived(hasRules || hasSponsors);
</script>

<svelte:head>
	<link rel="preload" as="image" href="/trx.svg" />
</svelte:head>

<div class="flex flex-col items-center justify-center py-8">
	<!-- Hero Section -->
	<div class="mb-8 text-center">
		<img
			src="/trx.svg"
			alt={$siteContent.brand.logoAlt}
			width="256"
			height="256"
			loading="eager"
			fetchpriority="high"
			class="mx-auto mb-8 h-auto w-48 sm:w-64"
		/>

		<h1 class="mb-4 text-4xl font-black tracking-tighter text-gray-900 sm:text-6xl dark:text-white">
			{$siteContent.home.heroTitle}
		</h1>

		{#if $siteContent.home.heroDescription}
			<p class="mx-auto mb-6 max-w-2xl text-xl text-gray-600 dark:text-gray-300">
				{$siteContent.home.heroDescription}
			</p>
		{/if}

		<div
			class="mx-auto mt-6 flex w-fit flex-wrap justify-center gap-3 max-[360px]:flex-col sm:gap-4"
		>
			<a
				href="/challenges"
				class="rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
			>
				View challenges
			</a>
			<a
				href={$siteContent.home.secondaryCtaHref}
				class="rounded-lg bg-secondary px-6 py-3 font-semibold text-secondary-foreground transition-colors hover:bg-secondary/80"
			>
				{$siteContent.home.secondaryCtaLabel}
			</a>
		</div>

		{#if authState.endTime && !$siteContent.features.hideCountdown}
			<div class="mt-8 flex justify-center">
				<CountdownTimer endTime={authState.endTime} label="Ends in" />
			</div>
		{/if}
	</div>

	{#if hasSecondaryContent}
		<div class="mt-12 flex w-full flex-col items-center gap-8 sm:mt-14 lg:mt-16">
			{#if hasRules}
				<section
					class="w-full max-w-4xl rounded-2xl border border-gray-200/70 bg-white/60 p-6 shadow-sm dark:border-gray-800 dark:bg-white/5"
				>
					{#if $siteContent.home.rulesTitle}
						<h2
							class="mb-4 text-2xl font-black tracking-tighter text-gray-900 uppercase dark:text-white"
						>
							{$siteContent.home.rulesTitle}
						</h2>
					{/if}

					{#if $siteContent.home.rulesMarkdown}
						<Markdown
							content={$siteContent.home.rulesMarkdown}
							class="max-w-none text-gray-600 dark:text-gray-300"
						/>
					{/if}
				</section>
			{/if}

			{#if hasSponsors}
				<section class="w-full max-w-4xl">
					{#if $siteContent.home.sponsorsTitle}
						<h2
							class="mb-6 text-center text-3xl font-black tracking-tighter text-gray-900 uppercase sm:text-4xl dark:text-white"
						>
							{$siteContent.home.sponsorsTitle}
						</h2>
					{/if}

					<div class="flex flex-col gap-6">
						{#each $siteContent.home.sponsors as sponsor}
							<div
								class="w-full rounded-3xl border border-gray-200/70 bg-white/60 p-6 text-left shadow-sm transition-colors hover:border-gray-300 sm:p-7 dark:border-gray-800 dark:bg-white/5 dark:hover:border-gray-700"
							>
								<div class="flex items-center gap-5">
									{#if sponsor.logo}
										<div
											class="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-gray-200/80 bg-white/80 dark:border-gray-700 dark:bg-white/10"
										>
											<img
												src={sponsor.logo}
												alt={sponsor.name}
												class="h-14 w-14 rounded-xl object-contain sm:h-16 sm:w-16"
											/>
										</div>
									{/if}
									<div class="min-w-0 flex-1">
										{#if sponsor.url}
											<a
												href={sponsor.url}
												target="_blank"
												rel="noopener noreferrer"
												class="inline-block text-xl font-black tracking-tighter text-gray-900 uppercase transition-colors hover:text-blue-700 sm:text-2xl dark:text-white dark:hover:text-blue-300"
											>
												{sponsor.name}
											</a>
										{:else}
											<h3
												class="text-xl font-black tracking-tighter text-gray-900 uppercase sm:text-2xl dark:text-white"
											>
												{sponsor.name}
											</h3>
										{/if}
										{#if sponsor.description}
											<Markdown
												content={sponsor.description}
												class="mt-2 text-base leading-relaxed text-gray-600 dark:text-gray-300"
											/>
										{/if}
									</div>
								</div>
							</div>
						{/each}
					</div>
				</section>
			{/if}
		</div>
	{/if}

	{#if isAdmin}
		<div class="mt-8 text-center text-xs text-gray-400 dark:text-gray-600">
			<span title={gitHash}>hash: {gitHash}</span>
		</div>
	{/if}
</div>
