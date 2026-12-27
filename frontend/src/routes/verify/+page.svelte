<script lang="ts">
	import RegistrationForm from '$lib/components/entry/RegistrationForm.svelte';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
</script>

<PageTitle value={`Verify email - ${$siteContent.brand.browserTitle}`} />

<RegistrationForm verify />
