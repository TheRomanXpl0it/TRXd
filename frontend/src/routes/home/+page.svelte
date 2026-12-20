<script module lang="ts">
	declare const __GIT_HASH__: string;
</script>

<script lang="ts">
	import { ArrowRight, CalendarDays, Clock, Flag, Trophy } from '@lucide/svelte';
	import { siteContent } from '$lib/site-content';
	import { authState } from '$lib/stores/auth';
	import CountdownTimer from '$lib/components/CountdownTimer.svelte';
	import Rome from '$lib/components/home/Rome.svelte';

	const gitHash = __GIT_HASH__;
	const home = $derived($siteContent.home);
	const brand = $derived($siteContent.brand);
	const title = $derived(home.heroTitle.trim() || brand.shortName);
	// Give a trailing year its own line without assuming a particular event name.
	const year = $derived(title.match(/\s+(\d{4})$/)?.[1]);
	const name = $derived(year ? title.slice(0, -4).trimEnd() : title);
	const facts = $derived(
		[
			{
				icon: CalendarDays,
				title: 'Schedule',
				value: home.eventTimelineValue,
				detail: home.eventTimelineLabel
			},
			{
				icon: Clock,
				title: 'Duration',
				value: home.eventDurationValue,
				detail: home.eventDurationLabel
			},
			{ icon: Flag, title: 'Format', value: home.eventFormatValue, detail: home.eventFormatLabel }
		].filter((fact) => fact.value)
	);
	const hasDetails = $derived(
		home.rulesTitle || home.rulesMarkdown || home.prizes.length || home.sponsors.length
	);
	const challengesLink = $derived(
		!home.primaryCtaHref || home.primaryCtaHref === '/home' || home.primaryCtaHref === '/'
	);
</script>

<header class="cover">
	<div class="stage">
		<div class="intro">
			<div class="kicker">
				<span class="inline-flex items-center gap-2">
					<svg aria-hidden="true" width="18" height="18" viewBox="0 0 16 16" fill="currentColor">
						<path d="M1 1h8v2h6v8H8V9H3v6H1z" />
					</svg>
					Capture the flag
				</span>
				{#if !$siteContent.features.hideCountdown && (authState.startTime || authState.endTime)}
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
					{challengesLink ? 'View challenges' : home.primaryCtaLabel || 'Play'}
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
		<div class="scene"><Rome /></div>
	</div>
</header>

{#if facts.length}
	<dl aria-label="Event details" class="facts">
		{#each facts as fact}
			<div>
				<dt><fact.icon aria-hidden="true" size={18} />{fact.title}</dt>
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
		<p class="py-8 text-center" role="status">Loading event details…</p>
	{:then { default: EventDetails }}
		<EventDetails {home} />
	{:catch}
		<p class="py-8 text-center" role="alert">
			Couldn’t load event details. <a class="underline" href="/home" data-sveltekit-reload
				>Reload the page</a
			>
		</p>
	{/await}
{/if}

<footer
	class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-sm text-muted-foreground sm:px-6 lg:px-8"
>
	<span>{brand.footerText}</span>
	{#if authState.user?.role === 'Admin'}<span class="font-mono text-xs">hash: {gitHash}</span>{/if}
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
		border-radius: 0.7rem;
		font-size: 1rem;
		line-height: 1.25;
		font-weight: 680;
	}

	.actions .primary {
		background: var(--accent);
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
		background: color-mix(in srgb, var(--accent) 88%, var(--ink));
	}

	.scene {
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
