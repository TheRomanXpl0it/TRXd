<script lang="ts">
	import { isAdmin } from '$lib/utils/roles';
	import { authState } from '$lib/stores/auth';
	import { siteContent } from '$lib/site-content';
	import LoadingSection from '$lib/components/LoadingSection.svelte';
	import ConfigSettings from '$lib/components/settings/ConfigSettings.svelte';
</script>

<svelte:head>
	<title>Configuration | {$siteContent.brand.adminTitleSuffix}</title>
</svelte:head>

{#if !authState.ready}
	<LoadingSection label="Loading configuration" />
{:else if authState.user && isAdmin(authState.user.role)}
	{#key authState.user.id}
		<ConfigSettings />
	{/key}
{:else}
	<p role="alert" class="text-sm text-destructive">
		Administrator access is required to edit configuration.
	</p>
{/if}
