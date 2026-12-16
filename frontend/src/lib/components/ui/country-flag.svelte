<script module lang="ts">
	import { getCountryFlag } from '$lib/utils/countries';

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

	const widthValue = $derived(cssSize(width));
	const heightValue = $derived(cssSize(height));
	const widthAttr = $derived(typeof width === 'number' ? width : undefined);
	const heightAttr = $derived(typeof height === 'number' ? height : undefined);
	const stringSizeStyle = $derived(
		typeof width === 'string' || typeof height === 'string'
			? `width: ${widthValue}; height: ${heightValue};`
			: undefined
	);
	const fallbackStyle = $derived(
		className ? undefined : `width: ${widthValue}; height: ${heightValue};`
	);
	const flagUrl = $derived.by(() => {
		const code = country?.trim().toUpperCase();
		if (!code || !/^[A-Z]{2}$/.test(code)) return '';
		const svg = getCountryFlag(code);
		return svg ? `data:image/svg+xml,${encodeURIComponent(svg)}` : '';
	});
</script>

{#if flagUrl}
	<img
		src={flagUrl}
		decoding="async"
		alt={`${country} flag`}
		class={className}
		width={widthAttr}
		height={heightAttr}
		style={stringSizeStyle}
	/>
{:else}
	<!-- Fallback for missing flags -->
	<div class={`bg-muted ${className}`} style={fallbackStyle}></div>
{/if}
