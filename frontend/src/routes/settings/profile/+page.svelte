<script lang="ts">
	import ProfileSettings from '$lib/components/settings/ProfileSettings.svelte';
	import { authState } from '$lib/stores/auth';
</script>

{#key authState.user?.id}
	<ProfileSettings />
{/key}
