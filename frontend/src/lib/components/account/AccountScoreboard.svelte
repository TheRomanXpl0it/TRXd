<script lang="ts">
	import SolvesTable from '$lib/components/SolvesTable.svelte';

	let { solves, loading = false }: { solves: any[] | undefined; loading?: boolean } = $props();
</script>

<SolvesTable solves={Array.isArray(solves) ? solves : []} {loading} />
