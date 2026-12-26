<script module lang="ts">
	declare const __GIT_HASH__: string;
</script>

<script lang="ts">
	import { isAdmin } from '$lib/utils/roles';
	import { ArrowRight, CalendarDays, Clock, Flag, Trophy } from '@lucide/svelte';
	import { siteContent } from '$lib/site-content';
	import { homeContent } from '$lib/utils/home-content';
	import { authState } from '$lib/stores/auth';
	import CountdownTimer from '$lib/components/CountdownTimer.svelte';
	import { sceneImage, isPanorama } from '$lib/scene';
	import Rome from '$lib/components/home/Rome.svelte';

	let failedScene = $state('');
	const gitHash = __GIT_HASH__;
	const { home, facts, trainingMode } = $derived(homeContent($siteContent));
	const brand = $derived($siteContent.brand);
	const title = $derived(home.heroTitle.trim() || brand.shortName);
	// Give a trailing year its own line without assuming a particular event name.
	const year = $derived(title.match(/\s+(\d{4})$/)?.[1]);
	const name = $derived(year ? title.slice(0, -4).trimEnd() : title);
	const factIcons = {
		Schedule: CalendarDays,
		Duration: Clock,
		Format: Flag
	};
	const hasDetails = $derived(
		home.rulesTitle || home.rulesMarkdown || home.prizes.length || home.sponsors.length
	);
	const challengesLink = $derived(
		!home.primaryCtaHref || home.primaryCtaHref === '/home' || home.primaryCtaHref === '/'
	);
	const primaryLabel = $derived(
		challengesLink && (!home.primaryCtaLabel || home.primaryCtaLabel === 'Play')
			? 'View challenges'
			: home.primaryCtaLabel || 'Play'
	);
</script>

<header class="cover" data-template={home.template}>
	{#if home.template === 'banner' && home.artwork}
		{#key home.artwork}
			<img
				class="artwork"
				src={home.artwork}
				alt=""
				fetchpriority="high"
				onerror={(event) => event.currentTarget.setAttribute('hidden', '')}
			/>
		{/key}
	{/if}
	<div class="stage">
		<div class="intro">
			{#if home.template === 'terminal'}
				<div class="shell" aria-hidden="true">
					<span></span>
					<span>{trainingMode ? '~/training' : '~/ctf'}</span>
				</div>
			{/if}
			<div class="kicker">
				<span class="inline-flex items-center gap-2">
					<svg aria-hidden="true" width="18" height="18" viewBox="0 0 16 16" fill="currentColor">
						{#if home.template === 'terminal'}
							<path d="m1 3 1.5-1.5L9 8l-6.5 6.5L1 13l5-5zM9 12h6v2H9z" />
						{:else}
							<path d="M1 1h8v2h6v8H8V9H3v6H1z" />
						{/if}
					</svg>
					{trainingMode ? 'Training platform' : 'Capture the flag'}
				</span>
				{#if !trainingMode && !$siteContent.features.hideCountdown && (authState.startTime || authState.endTime)}
					<CountdownTimer startTime={authState.startTime} endTime={authState.endTime} />
				{/if}
			</div>
			<h1 class:long={name.length > 10}>
				{name}{#if year}{' '}<span>{year}</span>{/if}
			</h1>
			{#if home.heroDescription || brand.heroSubtitle}
				<p class="subtitle">{home.heroDescription || brand.heroSubtitle}</p>
			{/if}
			<div class="actions">
				<a class="primary" href={challengesLink ? '/challenges' : home.primaryCtaHref}>
					{primaryLabel}
					<ArrowRight size={19} aria-hidden="true" />
				</a>
				{#if home.secondaryCtaLabel && home.secondaryCtaHref}
					<a href={home.secondaryCtaHref}>
						{#if home.secondaryCtaHref === '/scoreboard'}<Trophy
								size={17}
								aria-hidden="true"
							/>{/if}
						{home.secondaryCtaLabel}
					</a>
				{/if}
			</div>
		</div>
		{#if home.template === 'rome'}
			<div
				class="scene"
				class:panorama={home.sceneSvg && isPanorama(home.sceneSvg) && failedScene !== home.sceneSvg}
			>
				{#if home.sceneSvg && home.sceneSvg !== failedScene}
					{#key home.sceneSvg}
						<img
							class="custom-scene"
							src={sceneImage(home.sceneSvg)}
							alt=""
							width="352"
							height="224"
							onerror={() => (failedScene = home.sceneSvg)}
						/>
					{/key}
				{:else}
					<Rome />
				{/if}
			</div>
		{/if}
	</div>
</header>

{#if facts.length}
	<dl id="details" aria-label="Event details" class="facts">
		{#each facts as fact}
			{@const Icon = factIcons[fact.title]}
			<div>
				<dt><Icon aria-hidden="true" size={18} />{fact.title}</dt>
				<dd>
					<strong>{fact.value}</strong>
					{#if fact.detail}<span>{fact.detail}</span>{/if}
				</dd>
			</div>
		{/each}
	</dl>
{/if}

{#if hasDetails}
	{#await import('$lib/components/home/EventDetails.svelte')}
		<p class="py-8 text-center" role="status">
			{trainingMode ? 'Loading details…' : 'Loading event details…'}
		</p>
	{:then { default: EventDetails }}
		<EventDetails {home} />
	{:catch}
		<p class="py-8 text-center" role="alert">
			{trainingMode ? 'Couldn’t load details.' : 'Couldn’t load event details.'}
			<a class="underline" href="/home" data-sveltekit-reload>Reload the page</a>
		</p>
	{/await}
{/if}

<footer
	class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-sm text-muted-foreground sm:px-6 lg:px-8"
>
	<span>{brand.footerText}</span>
	{#if isAdmin(authState.user?.role)}<span class="font-mono text-xs">hash: {gitHash}</span>{/if}
	{#if brand.discordUrl}
		<a
			class="font-medium underline underline-offset-4 hover:text-foreground"
			href={brand.discordUrl}>Join Discord</a
		>
	{/if}
</footer>

<style>
	.cover {
		--ink: #092c34;
		--accent: #006d61;
		--button-ink: #fff;
		--sky: #e5f7f5;
		--horizon: #fff2d6;
		--ground: #0c393d;
		position: relative;
		overflow: hidden;
		background: linear-gradient(175deg, var(--sky) 35%, var(--horizon));
		color: var(--ink);
	}

	:global(.dark) .cover {
		--ink: #f0fffa;
		--accent: #63efc4;
		--button-ink: #07322f;
		--sky: #08161e;
		--horizon: #12363e;
		--ground: #05131a;
	}

	:global([data-brand-colors]) .cover,
	.cover:not([data-template='rome']) {
		--accent: var(--brand-ink);
		--ink: var(--foreground);
		--action: var(--brand-solid);
		--button-ink: var(--brand-on-solid);
		--sky: color-mix(in srgb, var(--brand-primary) 6%, var(--background));
		--horizon: color-mix(in srgb, var(--brand-secondary) 9%, var(--background));
		--ground: color-mix(in srgb, var(--brand-primary) 16%, #070b15);
	}

	.stage {
		position: relative;
		max-width: 80rem;
		margin-inline: auto;
	}

	.intro {
		position: relative;
		z-index: 1;
		padding: 2rem 1rem 0;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.kicker,
	dt {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-family: var(--font-mono);
		font-size: 0.75rem;
		font-weight: 650;
		line-height: 1.5;
		text-transform: uppercase;
		letter-spacing: 0.12em;
	}

	.kicker {
		flex-wrap: wrap;
		justify-content: center;
		column-gap: 1rem;
		color: var(--accent);
	}

	h1 {
		margin: 1.2rem 0 1rem;
		font-size: clamp(3.35rem, 14vw, 5.25rem);
		font-weight: 950;
		line-height: 0.94;
		letter-spacing: -0.048em;
		text-wrap: balance;
	}

	h1.long {
		font-size: clamp(2.5rem, 10vw, 4rem);
	}

	h1 span {
		display: block;
		color: var(--accent);
		font-variant-numeric: lining-nums;
	}

	.subtitle {
		margin: 0 auto;
		max-width: 36ch;
		font-size: clamp(1rem, 1.36vw, 1.22rem);
		line-height: 1.55;
		text-wrap: balance;
		opacity: 0.84;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.7rem;
		margin-top: 1.6rem;
	}

	.actions a {
		display: inline-flex;
		justify-content: center;
		align-items: center;
		gap: 0.6rem;
		min-height: 3.2rem;
		padding: 0.75rem 1.3rem;
		border: 1px solid color-mix(in srgb, currentColor 32%, transparent);
		border-radius: var(--brand-radius, 0.7rem);
		font-size: 1rem;
		line-height: 1.25;
		font-weight: 680;
	}

	.actions .primary {
		background: var(--action, var(--accent));
		color: var(--button-ink);
		border-color: transparent;
	}

	.actions a:focus-visible {
		outline: 3px solid var(--ink);
		outline-offset: 4px;
	}

	.actions a:hover {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 10%, transparent);
	}

	.actions .primary:hover {
		background: color-mix(in srgb, var(--action, var(--accent)) 88%, var(--ink));
	}

	.custom-scene {
		display: block;
		width: 100%;
		aspect-ratio: 352 / 224;
		object-fit: contain;
		object-position: bottom;
	}

	.panorama {
		aspect-ratio: 352 / 224;
	}
	.panorama img {
		position: absolute;
		bottom: 0;
		left: -100%;
		width: 300%;
		height: auto;
		max-width: none;
		aspect-ratio: 1056 / 256;
	}

	.scene {
		position: relative;
		width: min(112%, 39rem);
		margin: 0 0 0 50%;
		transform: translateX(-51%);
		pointer-events: none;
	}

	.facts {
		max-width: 80rem;
		margin-inline: auto;
		padding: 0.5rem 1rem;
		border-bottom: 1px solid var(--border);
	}

	.facts div {
		padding: 1.35rem 0;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.facts div + div {
		border-top: 1px solid var(--border);
	}

	dt {
		color: #087569;
	}

	:global(.dark) dt {
		color: #5eeaca;
	}

	:global([data-brand-colors]) dt {
		color: var(--brand-ink);
	}

	dd strong {
		display: block;
		margin: 0.55rem 0 0.15rem;
		font-size: clamp(1.13rem, 1.7vw, 1.45rem);
		font-weight: 750;
		letter-spacing: -0.035em;
	}

	dd span {
		color: var(--muted-foreground);
		font-size: 0.925rem;
	}

	@media (width < 30rem) {
		.actions {
			gap: 0.5rem;
		}
		.actions a {
			padding-inline: 0.8rem;
			gap: 0.4rem;
			min-height: 2.85rem;
			font-size: 0.875rem;
		}
	}

	@media (width < 40rem) {
		.facts div {
			display: grid;
			grid-template-columns: 39% 1fr;
			align-items: center;
			padding-block: 1rem;
		}
		dd strong {
			margin-top: 0;
			font-size: 1rem;
		}
		dd span {
			font-size: 0.825rem;
		}
		dt {
			font-size: 0.675rem;
			letter-spacing: 0.065em;
			gap: 0.4rem;
		}
	}

	@media (width < 22rem) {
		.actions a {
			padding-inline: 0.65rem;
		}
		.actions a :global(svg) {
			display: none;
		}
	}

	@media (width >= 40rem) {
		.facts {
			display: grid;
			grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
			padding: 2rem 1.5rem;
		}
		.facts div {
			padding: 0 1rem;
		}
		.facts div:first-child {
			padding-left: 0;
		}
		.facts div:last-child {
			padding-right: 0;
		}
		.facts div + div {
			border-top: 0;
			border-left: 1px solid var(--border);
		}
	}

	@media (width >= 52rem) {
		.stage {
			--cover-height: clamp(30rem, min(44vw, 100svh - 14rem), 42rem);
			display: flex;
			align-items: center;
			min-height: var(--cover-height);
		}
		.intro {
			padding: 4rem 0 4.5rem 1.5rem;
			width: 48%;
			text-align: left;
		}
		.kicker,
		.actions {
			justify-content: flex-start;
		}
		h1 {
			margin: 1.55rem 0 1.45rem -0.045em;
			font-size: clamp(4rem, 7.85vw, 6.85rem);
		}
		h1.long {
			font-size: clamp(3.2rem, 5.3vw, 5rem);
		}
		.subtitle {
			margin-inline: 0;
		}
		.actions {
			margin-top: 2.1rem;
		}
		.scene {
			position: absolute;
			bottom: 0;
			left: 36%;
			margin: 0;
			width: min(69vw, 62rem, var(--cover-height) * 1.57);
			transform: none;
		}
		.facts {
			padding-block: clamp(1.5rem, 7svh - 1.8rem, 2.4rem);
		}
		.facts div {
			padding-inline: clamp(2rem, 4vw, 4rem);
		}
	}

	@media (52rem <= width < 66rem) {
		.actions a {
			padding-inline: 0.95rem;
			font-size: 0.925rem;
			gap: 0.45rem;
		}
		.scene {
			left: 40%;
			width: 65%;
		}
	}

	@media (width >= 64rem) {
		.intro,
		.facts {
			padding-inline: 2rem;
		}
	}

	@media (width >= 66rem) and (height < 53rem) {
		.intro {
			padding-block: 3rem 3.75rem;
		}
		h1 {
			font-size: min(7.85vw, 6rem);
		}
	}

	/* Centered editorial layout with the year set alongside the event name. */
	.cover[data-template='minimal'] {
		background: var(--background);
		border-bottom: 1px solid var(--border);
	}

	[data-template='minimal'] .intro {
		margin: auto;
		width: 100%;
		text-align: center;
		padding: clamp(3rem, 8vw, 7rem) 1rem;
	}

	[data-template='minimal'] .kicker,
	[data-template='minimal'] .actions {
		justify-content: center;
	}

	[data-template='minimal'] h1 {
		max-width: 18ch;
		margin-inline: auto;
		letter-spacing: -0.06em;
		line-height: 1.05;
	}

	[data-template='minimal'] h1 span {
		display: inline;
		font-weight: 400;
	}

	[data-template='minimal'] .subtitle {
		margin-inline: auto;
		max-width: 48ch;
	}

	/* A console frame that follows both the light and dark palettes. */
	.cover[data-template='terminal'] {
		--grid: color-mix(in srgb, var(--brand-ink) 9%, transparent);
		background:
			linear-gradient(var(--grid) 1px, transparent 1px) 50% 50% / 32px 32px,
			linear-gradient(90deg, var(--grid) 1px, transparent 1px) 50% 50% / 32px 32px,
			linear-gradient(135deg, var(--sky), var(--horizon));
		padding: clamp(1.75rem, 4vw, 4rem) 1rem;
		font-family: var(--font-mono);
	}

	[data-template='terminal'] .stage {
		min-height: 0;
		max-width: 65rem;
	}

	[data-template='terminal'] .intro {
		--inset: clamp(1rem, 4vw, 3.75rem);
		padding: 0 var(--inset) var(--inset);
		width: 100%;
		border: 1px solid color-mix(in srgb, var(--accent) 38%, var(--background));
		border-radius: var(--brand-radius);
		background: var(--background);
		text-align: left;
		box-shadow: 0.5rem 0.5rem 0 color-mix(in srgb, var(--brand-secondary) 20%, transparent);
	}

	.shell {
		display: flex;
		align-items: center;
		gap: 2.8rem;
		margin: 0 calc(-1 * var(--inset)) var(--inset);
		padding: 0.75rem 1rem;
		border-bottom: 1px solid var(--border);
		color: var(--muted-foreground);
		font-size: 0.8rem;
	}

	.shell span:first-child {
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: var(--accent);
		box-shadow:
			0.95rem 0 var(--brand-secondary),
			1.9rem 0 var(--border);
	}

	[data-template='terminal'] .kicker,
	[data-template='terminal'] .actions {
		justify-content: flex-start;
	}

	[data-template='terminal'] h1 {
		font-size: clamp(2.15rem, 8vw, 5rem);
		line-height: 1.1;
	}

	[data-template='terminal'] h1 span {
		display: inline;
	}

	[data-template='terminal'] h1::after {
		content: '';
		display: inline-block;
		width: 0.46em;
		height: 0.83em;
		margin-left: 0.16em;
		background: var(--accent);
		vertical-align: -0.08em;
	}

	[data-template='terminal'] .subtitle {
		margin-inline: 0;
		max-width: 58ch;
	}

	/* The opaque side of the scrim sits behind the text, even on a white photo. */
	.cover[data-template='banner'] {
		--ink: white;
		--accent: color-mix(in srgb, var(--brand-primary) 35%, white);
		background:
			repeating-radial-gradient(ellipse at 87% 90%, transparent 0 2.5rem, #ffffff2b 2.6rem 2.65rem),
			linear-gradient(130deg, #0d1327 15%, var(--brand-secondary), var(--brand-primary));
	}

	.artwork,
	[data-template='banner']::before {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	[data-template='banner']::before {
		content: '';
		z-index: 1;
		background: linear-gradient(0deg, #06101af7, #06101ad6 calc(100% - 7rem), transparent);
	}

	[data-template='banner'] .intro {
		padding-block: 8rem 2.5rem;
	}

	@media (width >= 52rem) {
		[data-template='banner']::before {
			background: linear-gradient(90deg, #06101af7, #06101ad6 50%, #06101a1a 92%);
		}

		[data-template='banner'] .intro {
			padding-block: 4rem;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.actions a,
		.primary :global(svg) {
			transition:
				transform 160ms ease,
				background 160ms ease;
		}
		.actions a:hover {
			transform: translateY(-2px);
		}
		.primary:hover :global(svg) {
			transform: translateX(3px);
		}
	}
</style>
