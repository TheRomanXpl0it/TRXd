<script lang="ts">
	import TeamJoinCreate from '$lib/components/team/TeamJoinCreate.svelte';
	import { authState } from '$lib/stores/auth';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
</script>

<PageTitle
	value={authState.userMode ? '404 Not Found' : `Create team | ${$siteContent.brand.shortName}`}
/>

<TeamJoinCreate mode="create" />
