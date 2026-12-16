<script lang="ts">
	import TeamJoinCreate from '$lib/components/team/TeamJoinCreate.svelte';
	import { authState } from '$lib/stores/auth';
	import { siteContent } from '$lib/site-content';
</script>

<svelte:head>
	<title
		>{authState.userMode ? '404 Not Found' : `Create team | ${$siteContent.brand.shortName}`}</title
	>
</svelte:head>

<TeamJoinCreate mode="create" />
