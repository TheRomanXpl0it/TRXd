<script lang="ts">
	import { Skeleton } from '$lib/components/ui/skeleton';

	let { label }: { label: string } = $props();
</script>

<div role="status" aria-label={label} class="space-y-3 py-1">
	<Skeleton class="h-7 w-48 max-w-full" />
	<Skeleton class="h-3.5 w-80 max-w-full" />
</div>
