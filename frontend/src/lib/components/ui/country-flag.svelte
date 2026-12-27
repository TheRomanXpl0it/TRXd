<script module lang="ts">
	import { getCountryFlag } from '$lib/utils/countries';

	export { flag };
	const cssSize = (value: number | string) => (typeof value === 'number' ? `${value}px` : value);
</script>

<script lang="ts">
	let {
		country,
		class: className = '',
		width = 32,
		height = 32
	}: {
		country: string;
		class?: string;
		width?: number | string;
		height?: number | string;
	} = $props();

	const flagUrl = $derived.by(() => {
		const code = country?.trim().toUpperCase();
		if (!code || !/^[A-Z]{2}$/.test(code)) return '';
		return getCountryFlag(code);
	});
	// Only standalone flags need CSS units or fallback dimensions.
	const style = $derived(
		(flagUrl ? typeof width === 'string' || typeof height === 'string' : !className)
			? `width: ${cssSize(width)}; height: ${cssSize(height)};`
			: undefined
	);
</script>

{@render flag(
	country,
	flagUrl,
	className,
	typeof width === 'number' ? width : undefined,
	typeof height === 'number' ? height : undefined,
	style
)}

{#snippet flag(
	country: string,
	url: string | undefined,
	className: string,
	width: number | undefined,
	height: number | undefined,
	style?: string
)}
	{#if url}
		<img
			src={url}
			loading="lazy"
			decoding="async"
			alt={`${country} flag`}
			class={className}
			{width}
			{height}
			{style}
		/>
	{:else}
		<div class={`bg-muted ${className}`} {style}></div>
	{/if}
{/snippet}
