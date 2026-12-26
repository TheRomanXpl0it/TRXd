<script lang="ts">
	import { onMount, untrack, tick } from 'svelte';
	import {
		Check,
		ChevronDown,
		CircleHelp,
		Download,
		FileJson,
		Archive,
		Upload,
		Undo2,
		Redo2,
		Copy,
		Trash2,
		Plus,
		GraduationCap,
		X,
		Pencil,
		Eye,
		FolderOpen,
		ArrowLeft,
		CircleAlert
	} from '@lucide/svelte';
	import Inspector, { sections, type Section } from './Inspector.svelte';
	import Canvas from './Canvas.svelte';
	import type { SiteContent } from '../src/lib/site-content';
	import { type Draft, listDrafts, saveDraft, deleteDraft, validateProfile } from './profiles';
	import { assets, defaults, newProfile, rename, download, type Page } from './model';
	import { createBrandingFiles, importBranding } from './packaging';
	import { createZip } from './zip';

	let content = $state<SiteContent>(structuredClone(defaults));
	let active = $state('');
	let drafts = $state.raw<Draft[]>([]);
	let section = $state<Section>('brand');
	let page = $state<Page>('home');
	let expanded = $state(false);
	let mobilePreview = $state(false);
	let loaded = $state(false);
	let status = $state('Opening…');
	let toast = $state('');
	let error = $state('');
	let timer: ReturnType<typeof setTimeout>;
	let input: HTMLInputElement;
	let dialog: HTMLDialogElement;
	const training = $derived(content.features.trainingMode);
	const eventSections = ['details', 'prizes'];
	const kind = $derived(training ? 'platform' : 'event');
	const names = $derived({
		profiles: training ? 'Platform profiles' : 'Event profiles',
		new: 'New event',
		newTraining: 'New training platform',
		duplicate: 'Duplicate ' + kind,
		remove: 'Delete ' + kind + '?',
		reset: 'Reset section?',
		export: 'Export ' + kind,
		help: 'Using Studio'
	});
	let modal = $state<keyof typeof names>('profiles');
	let name = $state('');
	let before = $state.raw<SiteContent[]>([]),
		after = $state.raw<SiteContent[]>([]);
	let past: SiteContent | undefined;
	let lastEdit = 0;
	let lastField: Element | null;
	let ignore = false;
	let pending: Draft | undefined;
	let saves = Promise.resolve();
	let autosave: ReturnType<typeof setTimeout>;
	let serial = 0;
	function notify(message: string) {
		toast = message;
		clearTimeout(timer);
		timer = setTimeout(() => (toast = ''), 4800);
	}

	function flush() {
		clearTimeout(autosave);
		if (!pending) return saves;
		const draft = pending;
		pending = undefined;
		const revision = ++serial;
		saves = saves.then(async () => {
			try {
				await saveDraft(draft);
				if (revision === serial && !pending) status = 'Saved locally';
			} catch {
				status = 'Storage unavailable';
				notify('Could not save locally. Export a JSON backup to keep your changes.');
			}
		});
		return saves;
	}
	function record(current: SiteContent) {
		if (ignore) {
			ignore = false;
		} else if (past) {
			const now = Date.now();
			const field = document.activeElement;
			// Group typing and slider drags. Keep separate actions individually undoable.
			if (
				now - lastEdit > 450 ||
				!before.length ||
				field !== lastField ||
				!field?.matches('textarea, input:not([type="checkbox"])')
			)
				before = [...before.slice(-29), past];
			lastField = field;
			lastEdit = now;
			after = [];
		}
		past = current;
		pending = {
			id: active,
			name: current.brand.shortName.trim() || 'Untitled ' + kind,
			content: current,
			updated: Date.now()
		};
		drafts = [pending, ...drafts.filter((d) => d.id !== active)];
		status = 'Saving…';
		clearTimeout(autosave);
		autosave = setTimeout(flush, 250);
	}
	$effect(() => {
		if (!loaded) return;
		const current = $state.snapshot(content);
		untrack(() => record(current));
	});
	function activate(profile: SiteContent, id: string = crypto.randomUUID()) {
		void flush();
		active = id;
		before = [];
		after = [];
		past = undefined;
		ignore = false;
		lastEdit = 0;
		content = structuredClone(profile);
		section = 'brand';
		page = 'home';
		dialog?.close();
	}
	onMount(() => {
		async function restore() {
			try {
				drafts = await listDrafts();
			} catch {
				notify('Local storage is unavailable. Use JSON backups for this session.');
			}
			const recent = drafts[0];
			activate(recent?.content ?? defaults, recent?.id);
			loaded = true;
		}
		void restore();
		return () => {
			clearTimeout(timer);
			void flush();
		};
	});
	function travel(redo = false) {
		const next = redo ? after.at(-1) : before.at(-1);
		if (!next || !past) return;
		if (redo) {
			after = after.slice(0, -1);
			before = [...before, past];
		} else {
			before = before.slice(0, -1);
			after = [...after, past];
		}
		ignore = true;
		lastEdit = 0;
		content = structuredClone(next);
		if (next.features.trainingMode && eventSections.includes(section)) switchSection('brand');
	}
	function keyboard(e: KeyboardEvent) {
		if (e.key === 'Escape' && !dialog.open) expanded = false;
		if (
			dialog.open ||
			!(e.ctrlKey || e.metaKey) ||
			e.key.toLowerCase() !== 'z' ||
			(e.target instanceof Element && e.target.matches('input,textarea'))
		)
			return;
		e.preventDefault();
		travel(e.shiftKey);
	}
	async function open(key: keyof typeof names) {
		error = '';
		modal = key;
		name = key === 'duplicate' ? content.brand.shortName + ' copy' : '';
		if (key === 'export') error = validateProfile(content)[0] ?? '';
		await tick();
		if (!dialog.open) dialog.showModal();
		dialog.querySelector('input')?.focus();
	}
	function create() {
		if (!name.trim()) return;
		const source =
			modal === 'duplicate'
				? $state.snapshot(content)
				: newProfile(name.trim(), modal === 'newTraining');
		rename(source, name.trim());
		activate(source);
	}
	async function remove() {
		const target = active;
		await flush();
		try {
			await deleteDraft(target);
		} catch {
			error = 'Could not remove this profile from browser storage.';
			return;
		}
		drafts = drafts.filter((d) => d.id !== target);
		activate(drafts[0]?.content ?? defaults, drafts[0]?.id);
	}
	function reset() {
		const base = structuredClone(defaults);
		const a = content.home,
			b = base.home;
		lastEdit = 0;
		switch (section) {
			case 'brand':
				rename(content, base.brand.shortName);
				content.brand = {
					...base.brand,
					discordUrl: content.brand.discordUrl,
					adminTitleSuffix: content.brand.adminTitleSuffix
				};
				break;
			case 'theme':
				content.theme = base.theme;
				break;
			case 'home':
				for (const k of [
					'heroTitle',
					'heroDescription',
					'primaryCtaLabel',
					'primaryCtaHref',
					'secondaryCtaLabel',
					'secondaryCtaHref',
					'artwork',
					'sceneSvg'
				] as const)
					a[k] = b[k];
				a.template = b.template;
				content.features.noLandingPage = base.features.noLandingPage;
				if (!training) content.features.hideCountdown = base.features.hideCountdown;
				break;
			case 'details':
				for (const k of [
					'eventTimelineLabel',
					'eventTimelineValue',
					'eventDurationLabel',
					'eventDurationValue',
					'eventFormatValue',
					'eventFormatLabel'
				] as const)
					a[k] = b[k];
				break;
			case 'prizes':
				a.prizes = b.prizes;
				break;
			case 'sponsors':
				a.sponsors = b.sponsors;
				a.sponsorsTitle = b.sponsorsTitle;
				break;
			case 'rules':
				a.rulesTitle = b.rulesTitle;
				a.rulesMarkdown = b.rulesMarkdown;
				break;
			case 'more':
				content.auth = base.auth;
				content.settings = base.settings;
				content.challenges = base.challenges;
				content.brand.discordUrl = base.brand.discordUrl;
				content.brand.adminTitleSuffix = base.brand.adminTitleSuffix;
		}
		dialog.close();
	}
	async function upload() {
		const file = input.files?.[0];
		if (!file) return;
		input.value = '';
		try {
			if (file.size > 64 * 1024 * 1024) throw new Error('Choose a profile smaller than 64 MiB.');
			const incoming = importBranding(new Uint8Array(await file.arrayBuffer()));
			activate(incoming);
			notify('Imported as a new profile.');
		} catch (e) {
			if (dialog.open) error = (e as Error).message;
			else notify((e as Error).message);
		}
	}
	function exportFile(type: 'json' | 'zip') {
		const profile = $state.snapshot(content);
		try {
			if (type === 'json')
				download(JSON.stringify(profile, null, 2), 'application/json', 'event.json');
			else
				download(
					createZip(createBrandingFiles(profile, assets.indexHtml, assets.themeSource)),
					'application/zip',
					'branding.zip'
				);
			dialog.close();
			notify(type === 'zip' ? 'Branding ZIP exported.' : 'Profile exported.');
		} catch (e) {
			error = (e as Error).message;
		}
	}
	function switchSection(value: Section) {
		section = value;
		lastEdit = 0;
		if (
			value === 'home' ||
			value === 'details' ||
			value === 'rules' ||
			value === 'prizes' ||
			value === 'sponsors'
		)
			page = 'home';
	}
</script>

<svelte:window onpagehide={() => void flush()} onkeydown={keyboard} />

<div class="workspace" class:mobile-preview={mobilePreview} class:focus-mode={expanded}>
	<header class="topbar">
		<div class="wordmark">
			<svg viewBox="0 0 34 34" width="32" height="32" aria-hidden="true">
				<rect width="34" height="34" rx="9" fill="#112620" />
				<path d="M6 9h23l-3.5 5.5H22L15.5 26H9l6.5-11.5H6z" fill="#64efc5" />
				<path d="M23 17l-5 9h6.5l4.8-9z" fill="#fff" />
			</svg>
			<div>TRXd <span>Studio</span></div>
		</div>
		<span class="divider"></span>
		<button
			class="project"
			disabled={!loaded}
			onclick={() => open('profiles')}
			aria-label={names.profiles}
		>
			<span>{content.brand.shortName || 'Untitled ' + kind}</span><ChevronDown size={16} />
		</button>
		<div class="spacer"></div>
		<span class="saved" class:unavailable={status === 'Storage unavailable'}
			>{#if status === 'Saved locally'}<Check
					size={15}
				/>{:else if status === 'Storage unavailable'}<CircleAlert size={15} />{/if}{status}</span
		>
		<div class="line history">
			<button
				class="icon"
				title="Undo"
				aria-label="Undo"
				disabled={!before.length}
				onclick={() => travel()}><Undo2 size={17} /></button
			>
			<button
				class="icon"
				title="Redo"
				aria-label="Redo"
				disabled={!after.length}
				onclick={() => travel(true)}><Redo2 size={17} /></button
			>
		</div>
		<span class="divider"></span>
		<input
			hidden
			aria-label="Import profile file"
			type="file"
			accept=".json,.zip"
			bind:this={input}
			onchange={upload}
		/>
		<button
			class="import-btn"
			aria-label="Import"
			title="Import JSON or ZIP"
			disabled={!loaded}
			onclick={() => input.click()}><Upload size={16} /><span>Import</span></button
		>
		<button
			class="primary-btn export-btn"
			aria-label="Export"
			disabled={!loaded}
			onclick={() => open('export')}><Download size={16} /><span>Export</span></button
		>
	</header>
	<div class="mobile-tabs">
		<button aria-pressed={!mobilePreview} onclick={() => (mobilePreview = false)}
			><Pencil size={14} />Edit</button
		>
		<button aria-pressed={mobilePreview} onclick={() => (mobilePreview = true)}
			><Eye size={16} />Preview</button
		>
	</div>
	<div class="panes">
		<aside class="editor">
			<nav class="rail" aria-label="Editor sections">
				{#each Object.entries(sections) as [key, item]}
					{#if !training || !eventSections.includes(key)}
						<button
							class:chosen={key === section}
							aria-current={key === section ? 'page' : undefined}
							onclick={() => switchSection(key as Section)}
						>
							<item.icon size={20} strokeWidth={1.8} />{item.label}
						</button>
					{/if}
				{/each}
				<button class="help" onclick={() => open('help')}><CircleHelp size={19} />Help</button>
			</nav>
			{#if loaded}
				{#key active}<Inspector
						bind:content
						bind:section
						{notify}
						reset={() => open('reset')}
					/>{/key}
			{/if}
		</aside>
		<Canvas {content} {section} bind:page bind:expanded />
	</div>
</div>

<dialog bind:this={dialog} aria-labelledby="modal-heading" onclose={() => (error = '')}>
	<div class="line dialog-head">
		<h2 id="modal-heading">{names[modal]}</h2>
		<button class="icon" aria-label="Close dialog" onclick={() => dialog.close()}
			><X size={18} /></button
		>
	</div>
	{#if error}<p role="alert" class="error">{error}</p>{/if}
	{#if modal === 'profiles'}
		<p>Drafts are saved in this browser. Importing creates a new profile.</p>
		<div class="drafts">
			{#each drafts as draft}
				<button class="draft" onclick={() => activate(draft.content, draft.id)}
					><span class="dot" style:background={draft.content.theme.primary}></span><span
						class="grow"
						>{draft.name}<small
							>{draft.content.features.trainingMode ? 'Training' : 'CTF'} · {new Date(
								draft.updated
							).toLocaleString()}</small
						></span
					>{#if draft.id === active}<Check size={17} />{/if}</button
				>
			{/each}
		</div>
		<div class="options">
			<button onclick={() => open('new')}><Plus size={16} />New event</button>
			<button onclick={() => open('newTraining')}
				><GraduationCap size={16} />New training platform</button
			>
			<button onclick={() => open('duplicate')}><Copy size={16} />Duplicate current {kind}</button>
			<button onclick={() => input.click()}><FolderOpen size={16} />Import profile</button>
			<button class="danger" onclick={() => open('remove')}
				><Trash2 size={16} />Delete current {kind}</button
			>
		</div>
	{:else if modal === 'new' || modal === 'newTraining' || modal === 'duplicate'}
		{@const isPlatform = modal === 'newTraining' || (modal === 'duplicate' && training)}
		<form
			onsubmit={(e) => {
				e.preventDefault();
				create();
			}}
		>
			<label
				>{isPlatform ? 'Platform name' : 'Event name'}<input
					required
					maxlength="128"
					bind:value={name}
					placeholder={isPlatform ? 'Your training platform' : 'Your CTF'}
				/></label
			>
			<div class="dialog-actions">
				<button onclick={() => open('profiles')} type="button"><ArrowLeft size={15} />Back</button
				><button class="primary-btn" disabled={!name.trim()}
					>{modal === 'duplicate'
						? 'Duplicate'
						: isPlatform
							? 'Create platform'
							: 'Create event'}</button
				>
			</div>
		</form>
	{:else if modal === 'export'}
		<p>All exported content is public. Uploaded images are included in both formats.</p>
		{#if training}
			<p>
				The player site hides event details and prizes. Both exports retain those settings so you
				can switch back.
			</p>
		{/if}
		<button class="file-option" disabled={!!error} onclick={() => exportFile('zip')}
			><Archive size={23} /><span
				>Branding ZIP<small>Extract over a copy of the matching TRXd build.</small></span
			><Download size={17} /></button
		>
		<button class="file-option" disabled={!!error} onclick={() => exportFile('json')}
			><FileJson size={23} /><span
				>Profile JSON<small>Edit again in Studio or use with npm run customize.</small></span
			><Download size={17} /></button
		>
		<p class="export-note">
			Keep the original _app folder. For a different build, export again using that build’s Studio.
		</p>
	{:else if modal === 'reset' || modal === 'remove'}
		<p>
			{modal === 'reset'
				? 'Restore ' +
					sections[section].heading +
					' to the original build defaults? You can undo this reset.'
				: 'Remove “' +
					(content.brand.shortName || 'Untitled ' + kind) +
					'” from this browser? This cannot be undone.'}
		</p>
		<div class="dialog-actions">
			<button class="outline" onclick={() => dialog.close()}>Cancel</button><button
				class="primary-btn"
				class:destructive={modal === 'remove'}
				onclick={() => (modal === 'remove' ? remove() : reset())}
				>{modal === 'remove' ? 'Delete ' + kind : 'Reset section'}</button
			>
		</div>
	{:else}
		<p>
			<strong>Choose a platform type</strong><br />Open the profile menu to create a CTF event or
			training platform. Switch types in Brand at any time. Changes save locally.
		</p>
		<p>
			<strong>Preview the site</strong><br />Try different pages, devices and color modes. The
			preview uses example players. Studio controls the public layout. TRXd Admin controls when
			challenges open and submissions close.
		</p>
		<p>
			<strong>Deploy</strong><br />Export a branding ZIP for the matching player build. Keep a JSON
			copy for future edits. Studio never publishes to your server.
		</p>
	{/if}
</dialog>
{#if toast}<div class="toast" role="status">
		{toast}<button aria-label="Dismiss" onclick={() => (toast = '')}><X size={15} /></button>
	</div>{/if}
