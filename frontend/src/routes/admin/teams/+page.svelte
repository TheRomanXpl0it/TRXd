<script lang="ts">
	import AdminDirectory from '$lib/components/admin/AdminDirectory.svelte';
	import CountryFlag from '$lib/components/ui/country-flag.svelte';
	import { getCountryByIso3 } from '$lib/utils/countries';
</script>

{#snippet countryColumn(code: string)}
	{@const country = getCountryByIso3(code)}
	<span
		class="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
		title={country?.label}
	>
		{#if country}
			<CountryFlag
				country={country.iso2}
				width={20}
				height={15}
				class="h-3.5 w-5 rounded-xs object-cover ring-1 ring-border"
			/>
		{/if}
		{code || 'N/A'}
	</span>
{/snippet}

<AdminDirectory country={countryColumn} />
