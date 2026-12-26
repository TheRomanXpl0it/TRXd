<script lang="ts">
	import { panorama, sceneImage, snapshotSvg } from '../src/lib/scene';
	import Rome from '../src/lib/components/home/Rome.svelte';
	import { tick } from 'svelte';
	import { sceneLimit } from './profiles';

	let { value = $bindable() }: { value: string } = $props();
	let source = $state('');
	let message = $state('');
	let editor: HTMLTextAreaElement;
	let sample = $state<HTMLDivElement>();
	let showSample = $state(false);
	let revision = 0;

	// Undo, profile changes and section resets can replace the source externally.
	$effect(() => {
		source = value || '';
		message = '';
		revision++;
	});

	async function editOriginal() {
		revision++;
		showSample = true;
		await tick();
		const svg = sample?.querySelector('svg');
		if (svg) {
			source = snapshotSvg(svg).replaceAll('<!---->', '').replaceAll('><', '>\n<');
			message = '';
			editor.focus();
			editor.select();
		}
		showSample = false;
	}

	function hasEventHandler(xml: XMLDocument) {
		// Inspect attribute names in place, even on scenes with thousands of elements.
		const eventName = /^on/i;
		for (const element of xml.querySelectorAll('*')) {
			const attributes = element.attributes;
			for (let i = 0; i < attributes.length; i++) {
				if (eventName.test(attributes[i].localName)) return true;
			}
		}
		return false;
	}

	async function apply() {
		const current = ++revision;
		const raw = source.trim();
		message = '';
		if (!raw) {
			value = '';
			return;
		}
		if (raw.length > sceneLimit) {
			message = 'Use an SVG of up to ' + sceneLimit.toLocaleString('en-US') + ' characters.';
			return;
		}
		if (/<!DOCTYPE|<!ENTITY/i.test(raw)) {
			message = 'Remove the document type and entity declarations.';
			return;
		}
		const xml = new DOMParser().parseFromString(raw, 'image/svg+xml');
		const root = xml.documentElement;
		if (
			root.localName !== 'svg' ||
			xml.querySelector('parsererror') ||
			(root.namespaceURI && root.namespaceURI !== 'http://www.w3.org/2000/svg')
		) {
			message = 'Paste a complete SVG, starting with <svg> and ending with </svg>.';
			return;
		}
		if (!root.namespaceURI) root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
		if (xml.querySelector('script, foreignObject') || hasEventHandler(xml)) {
			message = 'Use a standalone illustration without scripts, HTML or event handlers.';
			return;
		}
		const svg = root.namespaceURI ? raw : new XMLSerializer().serializeToString(root);
		if (svg.length > sceneLimit) {
			message = 'This SVG is too large. Simplify the artwork and try again.';
			return;
		}
		try {
			const image = new Image();
			image.src = sceneImage(svg);
			await image.decode();
			if (revision === current) value = svg;
		} catch {
			if (revision === current)
				message = 'The browser could not display this SVG. Check its markup.';
		}
	}
</script>

<div class="scene-editor">
	<label
		>Colosseum SVG
		<textarea
			rows="5"
			spellcheck="false"
			placeholder="Paste <svg>…</svg> here"
			bind:this={editor}
			bind:value={source}
			oninput={() => {
				revision++;
				message = '';
			}}
		></textarea>
	</label>
	<small>Use a self-contained SVG. Apply to preview it on the homepage.</small>
	{#if message}<small role="alert">{message}</small>{/if}
	<div class="tools">
		<button class="outline" type="button" onclick={editOriginal}>Edit original</button>
		<button
			type="button"
			onclick={() => {
				revision++;
				value = '';
				source = '';
				message = '';
			}}
			disabled={!source && !value}>Reset</button
		>
		<button type="button" class="primary-btn" onclick={apply} disabled={source === value}
			>Apply SVG</button
		>
	</div>
	{#if showSample}
		<div hidden class="dark" bind:this={sample} style="--ground:#05131a">
			<svg viewBox={panorama} aria-hidden="true"><Rome /></svg>
		</div>
	{/if}
</div>

<style>
	.scene-editor {
		display: grid;
		min-width: 0;
		gap: 8px;
	}
	textarea {
		font: 12px/1.5 monospace;
		overflow-wrap: anywhere;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.tools button {
		padding: 6px 9px;
		font-size: 12px;
	}
	[role='alert'] {
		color: #ef7070;
	}
</style>
