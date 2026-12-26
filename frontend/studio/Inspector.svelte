<script module lang="ts">
	import {
		Flag,
		Palette,
		PanelsTopLeft,
		CalendarDays,
		GraduationCap,
		BookOpen,
		Trophy,
		Handshake,
		SlidersHorizontal,
		Check,
		RotateCcw,
		Plus,
		Trash2,
		ArrowUp,
		ArrowDown,
		Image as Picture,
		Terminal,
		Landmark,
		AlignCenter,
		ChevronRight
	} from '@lucide/svelte';
	export const sections = {
		brand: { label: 'Brand', heading: 'Branding', icon: Flag },
		theme: { label: 'Theme', heading: 'Theme', icon: Palette },
		home: { label: 'Home', heading: 'Homepage', icon: PanelsTopLeft },
		details: { label: 'Event', heading: 'Event details', icon: CalendarDays },
		rules: { label: 'Rules', heading: 'Rules', icon: BookOpen },
		prizes: { label: 'Prizes', heading: 'Prizes', icon: Trophy },
		sponsors: { label: 'Sponsors', heading: 'Sponsors', icon: Handshake },
		more: { label: 'More', heading: 'More settings', icon: SlidersHorizontal }
	};
	export type Section = keyof typeof sections;
	const templates = [
		['rome', 'Pixel Rome', Landmark],
		['minimal', 'Minimal', AlignCenter],
		['terminal', 'Terminal', Terminal],
		['banner', 'Banner', Picture]
	] as const;
</script>

<script lang="ts">
	import type { SiteContent } from '../src/lib/site-content';
	import { contrastRatio, themeVariables } from '../src/lib/branding';
	import { palettes, defaults, rename } from './model';
	import SceneEditor from './SceneEditor.svelte';
	import ImageField from './ImageField.svelte';
	let {
		content = $bindable(),
		section = $bindable(),
		notify,
		reset
	}: {
		content: SiteContent;
		section: Section;
		notify: (msg: string) => void;
		reset: () => void;
	} = $props();
	const brand = $derived(content.brand);
	const theme = $derived(content.theme);
	const home = $derived(content.home);
	const training = $derived(content.features.trainingMode);
	const heading = $derived(sections[section].heading);
	const swatches = $derived(themeVariables(theme));
	const presets = $derived(
		palettes.find((p) => p.primary === theme.primary && p.secondary === theme.secondary)
	);
	const contrast = $derived(
		Math.min(
			contrastRatio(swatches['--brand-ink-light'], '#fafafa'),
			contrastRatio(swatches['--brand-ink-dark'], '#18181b')
		)
	);
	function setColor(field: 'primary' | 'secondary', hex: string) {
		if (!/^#[a-f0-9]{6}$/i.test(hex)) {
			notify('Use a six-digit hex color such as #14b8a6.');
			return;
		}
		theme[field] = hex.toLowerCase();
		theme.preset = presets?.preset ?? 'Custom';
	}
	function shift(
		list: SiteContent['home']['sponsors'] | SiteContent['home']['prizes'],
		index: number,
		to: number
	) {
		const copy = list.slice();
		[list[index], list[to]] = [copy[to], copy[index]];
	}
</script>

{#snippet presetRow()}
	<div class="presets" role="group" aria-label="Color presets">
		{#each palettes as palette}
			<button
				title={palette.preset}
				aria-label={palette.preset + ' preset'}
				aria-pressed={palette === presets}
				style:--swatch={palette.primary}
				onclick={() => Object.assign(theme, palette)}
			>
				{#if palette === presets}<Check size={16} strokeWidth={3} />{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet listActions(kind: 'sponsors' | 'prizes', i: number)}
	{@const list = home[kind]}
	{@const title = (kind === 'prizes' ? 'Prize ' : 'Sponsor ') + (i + 1)}
	<div class="line list-actions">
		<strong>{title}</strong>
		<button
			class="icon"
			aria-label={'Move ' + title + ' up'}
			disabled={!i}
			onclick={() => shift(list, i, i - 1)}><ArrowUp size={15} /></button
		>
		<button
			class="icon"
			aria-label={'Move ' + title + ' down'}
			disabled={i === list.length - 1}
			onclick={() => shift(list, i, i + 1)}><ArrowDown size={15} /></button
		>
		<button class="icon" aria-label={'Remove ' + title} onclick={() => list.splice(i, 1)}
			><Trash2 size={15} /></button
		>
	</div>
{/snippet}

{#key section}
	<section class="inspector" aria-label={heading}>
		<div class="line inspector-head">
			<h1>{heading}</h1>
			<button class="icon" aria-label="Reset section" title="Reset section" onclick={reset}
				><RotateCcw size={16} /></button
			>
		</div>
		{#if section === 'brand'}
			<div class="group">
				<h2 id="platform-type">Platform type</h2>
				<div class="template-grid platform-type" role="group" aria-labelledby="platform-type">
					<button aria-pressed={!training} onclick={() => (content.features.trainingMode = false)}>
						<Flag size={16} /> CTF event
					</button>
					<button aria-pressed={training} onclick={() => (content.features.trainingMode = true)}>
						<GraduationCap size={17} /> Training
					</button>
				</div>
				<small
					>{training
						? 'Dates, countdown and prizes are hidden. Switch back to restore your event details.'
						: 'Choose Training for practice without a public event schedule.'}</small
				>
				<label
					>{training ? 'Platform name' : 'Event name'}<input
						type="text"
						value={brand.shortName}
						oninput={(e) => rename(content, e.currentTarget.value)}
					/></label
				>
				<label>Browser title<input type="text" bind:value={brand.browserTitle} /></label>
				<label
					>Tagline<textarea
						rows="2"
						bind:value={brand.heroSubtitle}
						placeholder="A short introduction"
					></textarea></label
				>
			</div>
			<div class="group">
				<h2>Brand assets</h2>
				<ImageField
					label={training ? 'Platform logo' : 'Event logo'}
					bind:value={brand.logo}
					fallback={defaults.brand.logo}
					{notify}
					hint="SVG or PNG"
				/>
				<ImageField
					label="Favicon"
					bind:value={brand.favicon}
					fallback={defaults.brand.favicon}
					{notify}
					max={96}
					hint="Browser tab icon"
				/>
			</div>
			<div class="group">
				<div class="line">
					<h2>Color preset</h2>
					<button class="text-btn" onclick={() => (section = 'theme')}
						>Customize <ChevronRight size={14} /></button
					>
				</div>
				{@render presetRow()}
			</div>
			<div class="group">
				<h2>Attribution</h2>
				<label>Footer text<input bind:value={brand.footerText} /></label>
				<label>Logo description<input bind:value={brand.logoAlt} /></label>
			</div>
		{:else if section === 'theme'}
			<div class="group">
				<div class="line">
					<h2>Color preset</h2>
					<span class="quiet">{presets?.preset ?? 'Custom'}</span>
				</div>
				{@render presetRow()}
				{#each ['primary', 'secondary'] as field}
					{@const key = field === 'primary' ? 'primary' : 'secondary'}
					<div>
						<label for={'pick-' + key}>{key === 'primary' ? 'Primary' : 'Secondary'} color</label>
						<div class="color-pair">
							<input
								type="color"
								id={'pick-' + key}
								value={theme[key]}
								oninput={(e) => setColor(key, e.currentTarget.value)}
							/>
							<input
								class="hex"
								aria-label={key + ' hex'}
								value={theme[key]}
								maxlength="7"
								onchange={(e) => {
									setColor(key, e.currentTarget.value);
									e.currentTarget.value = theme[key];
								}}
							/>
						</div>
					</div>
				{/each}
				<div class="color-sample">
					<span style:color={swatches['--brand-ink-light']}>Aa</span>
					<span style:color={swatches['--brand-ink-dark']}>Aa</span>
				</div>
				<p class="note">
					<Check size={14} /> Adjusted text contrast {contrast.toFixed(1)}:1 or higher on both
					sample backgrounds.
				</p>
			</div>
			<div class="group">
				<h2>Typography</h2>
				<div class="type-grid">
					{#each ['system', 'serif', 'mono'] as font}
						<button
							style:font-family={font === 'system'
								? 'system-ui'
								: font === 'serif'
									? 'Georgia,serif'
									: 'monospace'}
							aria-pressed={theme.font === font}
							onclick={() => (theme.font = font as typeof theme.font)}
							>Aa<small>{font === 'system' ? 'Sans' : font === 'serif' ? 'Serif' : 'Mono'}</small
							></button
						>
					{/each}
				</div>
			</div>
			<div class="group">
				<div class="line">
					<label for="radius">Corner radius</label><span class="quiet">{theme.radius} px</span>
				</div>
				<input id="radius" type="range" min="0" max="32" step="1" bind:value={theme.radius} />
			</div>
		{:else if section === 'home'}
			<div class="group">
				<h2>Template</h2>
				<div class="template-grid">
					{#each templates as [id, name, Icon]}
						<button aria-pressed={home.template === id} onclick={() => (home.template = id)}
							><Icon size={20} />{name}</button
						>
					{/each}
				</div>
				{#if home.template === 'rome'}
					<SceneEditor bind:value={home.sceneSvg} />
				{:else if home.template === 'banner'}<ImageField
						label="Banner image"
						bind:value={home.artwork}
						max={2048}
						{notify}
						hint="Wide artwork, up to 5 MiB"
					/>{/if}
				<label>Hero title<input bind:value={home.heroTitle} placeholder={brand.shortName} /></label>
				<label
					>Description<textarea
						rows="3"
						placeholder={brand.heroSubtitle}
						bind:value={home.heroDescription}
					></textarea></label
				>
				<small>A description replaces the tagline on the homepage.</small>
				{#if !training}
					<label class="switch"
						>Show countdown<input
							type="checkbox"
							checked={!content.features.hideCountdown}
							onchange={(e) => (content.features.hideCountdown = !e.currentTarget.checked)}
						/></label
					>
				{/if}
				<label class="switch"
					>Separate landing page<input
						type="checkbox"
						checked={!content.features.noLandingPage}
						onchange={(e) => (content.features.noLandingPage = !e.currentTarget.checked)}
					/></label
				>
			</div>
			<div class="group">
				<h2>Primary action</h2>
				<label
					>Button label<input
						value={training && home.primaryCtaLabel === 'Play' ? '' : home.primaryCtaLabel}
						placeholder={training ? 'Start practicing' : 'View challenges'}
						oninput={(e) => (home.primaryCtaLabel = e.currentTarget.value)}
					/></label
				>
				<label>Button link<input bind:value={home.primaryCtaHref} /></label>
				<small>On the homepage, /home and / open Challenges.</small>
			</div>
			<div class="group">
				<h2>Secondary action</h2>
				<label>Secondary label<input bind:value={home.secondaryCtaLabel} /></label>
				<label>Secondary link<input bind:value={home.secondaryCtaHref} /></label>
			</div>
		{:else if section === 'details'}
			<p class="intro">
				These details appear on the homepage. Competition timing is controlled by TRXd.
			</p>
			<div class="group">
				<h2>Schedule</h2>
				<label>Dates<input bind:value={home.eventTimelineValue} /></label>
				<label>Start time label<input bind:value={home.eventTimelineLabel} /></label>
			</div>
			<div class="group">
				<h2>Duration</h2>
				<label>Length<input bind:value={home.eventDurationValue} /></label>
				<label>Duration caption<input bind:value={home.eventDurationLabel} /></label>
			</div>
			<div class="group">
				<h2>Format</h2>
				<label>Competition type<input bind:value={home.eventFormatValue} /></label>
				<label>Format caption<input bind:value={home.eventFormatLabel} /></label>
			</div>
		{:else if section === 'rules'}
			<div class="group">
				<label>Section title<input placeholder="Rules" bind:value={home.rulesTitle} /></label>
				<label
					>Rules in Markdown<textarea
						rows="15"
						bind:value={home.rulesMarkdown}
						placeholder="1. Be respectful."
					></textarea></label
				>
				<small>Leave both fields empty to hide this section.</small>
			</div>
		{:else if section === 'prizes'}
			<p class="intro">List rewards in the order they appear on the homepage.</p>
			{#each home.prizes as prize, i}
				<div class="group">
					{@render listActions('prizes', i)}
					<label>Place<input bind:value={prize.label} /></label>
					<label>Amount<input bind:value={prize.amount} /></label>
					<label>Details<textarea rows="2" bind:value={prize.desc}></textarea></label>
				</div>
			{/each}
			<button
				class="wide outline"
				disabled={home.prizes.length >= 100}
				onclick={() =>
					home.prizes.push({ label: 'Place ' + (home.prizes.length + 1), amount: '', desc: '' })}
				><Plus size={16} />Add prize</button
			>
		{:else if section === 'sponsors'}
			<div class="group">
				<label>Section title<input bind:value={home.sponsorsTitle} placeholder="Sponsors" /></label>
			</div>
			{#each home.sponsors as sponsor, i}
				<div class="group">
					{@render listActions('sponsors', i)}
					<label>Name<input bind:value={sponsor.name} /></label>
					<label>Website<input type="url" bind:value={sponsor.url} placeholder="https://" /></label>
					<ImageField label="Sponsor logo" bind:value={sponsor.logo} {notify} />
					<label>Description<textarea rows="2" bind:value={sponsor.description}></textarea></label>
				</div>
			{/each}
			<button
				class="wide outline"
				disabled={home.sponsors.length >= 100}
				onclick={() =>
					home.sponsors.push({
						name: 'Sponsor ' + (home.sponsors.length + 1),
						url: '',
						logo: '',
						description: ''
					})}><Plus size={16} />Add sponsor</button
			>
		{:else}
			<div class="group">
				<h2>Contact</h2>
				<label
					>Discord invitation<input
						type="url"
						placeholder="https://"
						bind:value={brand.discordUrl}
					/></label
				>
				<label
					>Public support email<input
						type="email"
						placeholder="Optional"
						bind:value={content.auth.supportEmail}
					/></label
				>
				<small>Leave both blank to keep contact information private.</small>
			</div>
			<div class="group">
				<h2>Interface text</h2>
				<label>Flag placeholder<input bind:value={content.challenges.flagPlaceholder} /></label>
				<label
					>Sign-up description<textarea rows="3" bind:value={content.auth.signUpDescription}
					></textarea></label
				>
				<small>Shown for direct sign-up. Email verification uses its own instructions.</small>
				<label
					>Appearance description<textarea
						rows="3"
						bind:value={content.settings.appearanceDescription}
					></textarea></label
				>
				<label>Admin page title suffix<input bind:value={brand.adminTitleSuffix} /></label>
			</div>
		{/if}
	</section>
{/key}
