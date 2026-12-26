<script lang="ts">
	let { theme }: { theme: 'system' | 'light' | 'dark' } = $props();
	const clip = $props.id();
</script>

{#snippet scoreboard(dark: boolean)}
	<g color={dark ? '#f4f4f5' : '#18181b'}>
		<rect width="272" height="152" fill={dark ? '#09090b' : '#fff'} />
		<g fill="currentColor">
			<rect y="27" width="272" height="1" opacity=".12" />
			<circle cx="23" cy="14" r="6" fill="#14b8a6" />
			<rect x="34" y="11" width="46" height="6" rx="3" />
			<path
				d="M104 14h21m12 0h21m12 0h21"
				stroke="currentColor"
				stroke-width="4"
				stroke-linecap="round"
				opacity=".3"
			/>
			<circle cx="249" cy="14" r="7" fill="#fb7185" />
			<rect x="17" y="40" width="73" height="8" rx="3" />
			<rect
				x="17"
				y="59"
				width="238"
				height="78"
				rx="6"
				fill={dark ? '#18181b' : '#fafafa'}
				stroke="currentColor"
				stroke-opacity=".14"
			/>
			<path
				d="M166 59v78M29 79h125M29 98h125M29 117h125"
				stroke="currentColor"
				stroke-opacity=".1"
			/>
			<circle cx="181" cy="79" r="4.5" fill="#14b8a6" />
			<rect x="191" y="76.5" width="48" height="5" rx="2.5" opacity=".4" />
			<circle cx="181" cy="98" r="4.5" fill="#a78bfa" />
			<rect x="191" y="95.5" width="34" height="5" rx="2.5" opacity=".4" />
			<circle cx="181" cy="117" r="4.5" fill="#f59e0b" />
			<rect x="191" y="114.5" width="41" height="5" rx="2.5" opacity=".4" />
		</g>
		<g fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
			<path d="M29 122H62V113H95V98H129V88H154" stroke="#a78bfa" />
			<path d="M29 122H49V104H79V94H108V79H135V70H154" stroke={dark ? '#2dd4bf' : '#0d9488'} />
		</g>
	</g>
{/snippet}

<svg
	viewBox="0 0 272 152"
	aria-hidden="true"
	class="w-20 shrink-0 rounded-md border min-[380px]:w-24 sm:w-full"
>
	{@render scoreboard(theme === 'dark')}
	{#if theme === 'system'}
		<clipPath id={clip}><path d="M156 0H272V152H116Z" /></clipPath>
		<g clip-path="url(#{clip})">{@render scoreboard(true)}</g>
	{/if}
</svg>
