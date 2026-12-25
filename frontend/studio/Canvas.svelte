<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Monitor,
		Tablet,
		Smartphone,
		Moon,
		Sun,
		Expand,
		Shrink,
		ChevronDown,
		PanelsTopLeft,
		RotateCw,
		Maximize,
		Minus,
		Plus
	} from '@lucide/svelte';
	import type { SiteContent } from '../src/lib/site-content';
	import type { Section } from './Inspector.svelte';
	import { pages, assets, previewContent, type Page } from './model';
	import { previewImages } from './images';
	let {
		content,
		section,
		page = $bindable(),
		expanded = $bindable()
	}: { content: SiteContent; section: Section; page: Page; expanded: boolean } = $props();
	const devices = [
		{ name: 'Desktop', width: 1280, height: 840, icon: Monitor },
		{ name: 'Tablet', width: 768, height: 960, icon: Tablet },
		{ name: 'Phone', width: 390, height: 844, icon: Smartphone }
	];
	let selected = $state(0);
	let mode = $state<'light' | 'dark'>('dark');
	let width = $state(0),
		height = $state(0),
		zoom = $state(0);
	let ready = $state(false);
	let sendImages = previewImages('send');
	let frame = $state<HTMLIFrameElement>();
	let version = $state(0);
	const device = $derived(devices[selected]);
	const available = $derived(Math.max(0, Math.min(width / device.width, height / device.height)));
	const scale = $derived(zoom || Math.min(1.4, available));
	const pixels = $derived(Math.round(scale * 100));
	let failed = $state(false);
	function reload() {
		ready = false;
		failed = false;
		version++;
	}
	function adjust(delta: number) {
		zoom = Math.min(1.5, Math.max(0.2, (pixels + delta) / 100));
	}
	function receive(e: MessageEvent) {
		if (e.source !== frame?.contentWindow) return;
		if (e.data?.type === 'trxd-studio:ready') {
			sendImages = previewImages('send');
			ready = true;
			failed = false;
		}
		if (e.data?.type === 'trxd-studio:navigate' && Object.hasOwn(pages, e.data.page))
			page = e.data.page;
		if (e.data?.type === 'trxd-studio:escape') expanded = false;
	}
	// Install the listener before creating the offline preview document.
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});
	$effect(() => {
		void version;
		if (ready) return;
		const timer = setTimeout(() => (failed = true), 7000);
		return () => clearTimeout(timer);
	});
	$effect(() => {
		if (!ready || !frame) return;
		frame.contentWindow?.postMessage(
			{
				type: 'trxd-studio:render',
				page,
				mode,
				section,
				content: sendImages(previewContent($state.snapshot(content)))
			},
			'*'
		);
	});
</script>

<svelte:window onmessage={receive} />
<section class="canvas" class:expanded aria-label="Live preview">
	<div class="tools">
		<div class="line">
			<label class="picker">
				<PanelsTopLeft size={16} />
				<select aria-label="Preview page" bind:value={page}>
					{#each Object.entries(pages) as [key, title]}<option value={key}>{title}</option>{/each}
				</select>
				<ChevronDown size={14} />
			</label>
		</div>
		<div class="segment devices" role="group" aria-label="Preview size">
			{#each devices as deviceOption, i}
				<button
					class="icon"
					aria-label={deviceOption.name}
					title={deviceOption.name}
					aria-pressed={selected === i}
					onclick={() => {
						selected = i;
						zoom = 0;
					}}><deviceOption.icon size={17} /></button
				>
			{/each}
		</div>
		<div class="line tool-end">
			<div class="segment" role="group" aria-label="Color mode">
				<button
					class="icon"
					title="Light mode"
					aria-label="Light mode"
					aria-pressed={mode === 'light'}
					onclick={() => (mode = 'light')}><Sun size={16} /></button
				>
				<button
					class="icon"
					title="Dark mode"
					aria-label="Dark mode"
					aria-pressed={mode === 'dark'}
					onclick={() => (mode = 'dark')}><Moon size={16} /></button
				>
			</div>
			<span class="divider"></span>
			<button
				class="icon"
				title={expanded ? 'Close expanded preview' : 'Expand preview'}
				aria-label={expanded ? 'Close expanded preview' : 'Expand preview'}
				onclick={() => {
					expanded = !expanded;
					zoom = 0;
				}}
				>{#if expanded}<Shrink size={17} />{:else}<Expand size={17} />{/if}</button
			>
		</div>
	</div>
	<div class="workbench">
		<div class="stage" bind:clientWidth={width} bind:clientHeight={height}>
			<div
				class="frame"
				class:mobile-frame={selected === 2}
				style:width={device.width * scale + 'px'}
				style:height={device.height * scale + 'px'}
				style:background={mode === 'dark' ? '#09090b' : 'white'}
			>
				{#if mounted}
					{#key version}
						<iframe
							title={content.features.trainingMode ? 'TRXd training preview' : 'TRXd event preview'}
							width={device.width}
							height={device.height}
							style:transform={'scale(' + scale + ')'}
							bind:this={frame}
							sandbox="allow-scripts"
							srcdoc={assets.preview}
						></iframe>
					{/key}
				{/if}
				{#if !ready}<div class="loading" role="status">
						{failed ? 'Preview unavailable' : 'Loading preview…'}{#if failed}<button
								class="outline"
								onclick={reload}>Reload</button
							>{/if}
					</div>{/if}
			</div>
		</div>
	</div>
	<div class="canvas-status">
		<div class="line">
			<span class="live" class:off={!ready}></span>Live preview<span class="sample"
				>· Sample data</span
			>
		</div>
		<span class="dimensions">{device.width} × {device.height}</span>
		<div class="line zoom">
			<button class="icon" title="Reload preview" aria-label="Reload preview" onclick={reload}
				><RotateCw size={14} /></button
			>
			<span class="divider"></span>
			<button class="icon" aria-label="Zoom out" disabled={pixels <= 20} onclick={() => adjust(-10)}
				><Minus size={14} /></button
			>
			<button class="zoom-value" title="Reset zoom" onclick={() => (zoom = 0)}>{pixels}%</button>
			<button class="icon" aria-label="Zoom in" disabled={pixels >= 150} onclick={() => adjust(10)}
				><Plus size={14} /></button
			>
			<button
				class="icon"
				aria-label="Fit to window"
				title="Fit to window"
				onclick={() => (zoom = 0)}><Maximize size={14} /></button
			>
		</div>
	</div>
</section>
