<script lang="ts">
	import RegistrationForm from '$lib/components/entry/RegistrationForm.svelte';
	import { siteContent } from '$lib/site-content';
</script>

<svelte:head>
	<title>Verify email - {$siteContent.brand.browserTitle}</title>
</svelte:head>

<RegistrationForm verify />
