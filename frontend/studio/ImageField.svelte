<script lang="ts">
	import { ImagePlus, Upload, Undo2 } from '@lucide/svelte';
	import { localAsset, uploadImage } from './model';
	let {
		label,
		value = $bindable(),
		fallback = '',
		max = 512,
		hint = 'PNG, JPG, WebP or SVG',
		notify
	}: {
		label: string;
		value: string;
		fallback?: string;
		max?: number;
		hint?: string;
		notify: (message: string) => void;
	} = $props();
	let busy = $state(false);
	let input: HTMLInputElement;
	async function change(file?: File) {
		if (!file || busy) return;
		busy = true;
		try {
			value = await uploadImage(file, max);
		} catch (e) {
			notify((e as Error).message);
		} finally {
			busy = false;
			input.value = '';
		}
	}
</script>

<div class="upload-row">
	<button
		class="asset-thumb"
		aria-label={'Choose ' + label}
		onclick={() => input.click()}
		disabled={busy}
	>
		{#if localAsset(value)}<img src={localAsset(value)} alt={label} />{:else}<ImagePlus
				size={22}
			/>{/if}
	</button>
	<div class="grow">
		<strong>{label}</strong>
		<small>{busy ? 'Processing…' : hint}</small>
	</div>
	<input
		hidden
		type="file"
		accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif,image/x-icon,image/vnd.microsoft.icon"
		aria-label={'Upload ' + label}
		bind:this={input}
		onchange={() => change(input.files?.[0])}
	/>
	{#if value !== fallback}<button
			class="icon"
			title={'Reset ' + label}
			aria-label={'Reset ' + label}
			disabled={busy}
			onclick={() => (value = fallback)}><Undo2 size={15} /></button
		>{/if}
	<button
		class="icon outline"
		title={'Upload ' + label}
		aria-label={'Upload ' + label}
		disabled={busy}
		onclick={() => input.click()}><Upload size={15} /></button
	>
</div>
