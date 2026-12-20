<script lang="ts">
	import ChallengeForm from '$lib/components/admin/ChallengeForm.svelte';
	import type { Challenge } from '$lib/types';

	let { data }: { data: { challenge: Challenge } } = $props();
</script>

{#key data.challenge.id}
	<ChallengeForm challenge={data.challenge} />
{/key}
