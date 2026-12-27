<script lang="ts">
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import NotFound from '$lib/components/NotFound.svelte';
</script>

<PageTitle value={`404 - Page Not Found | ${$siteContent.brand.browserTitle}`} />

<NotFound status={404} />
