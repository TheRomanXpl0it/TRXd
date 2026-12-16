<script lang="ts">
	import RegistrationForm from '$lib/components/entry/RegistrationForm.svelte';
	import { siteContent } from '$lib/site-content';
</script>

<svelte:head>
	<title>Sign up - {$siteContent.brand.browserTitle}</title>
</svelte:head>

<RegistrationForm />
