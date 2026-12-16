<script lang="ts">
	import { LockKeyhole } from '@lucide/svelte';
	import { authState } from '$lib/stores/auth';
	import { uiStore } from '$lib/stores/ui.svelte';

	let { tags = [] }: { tags?: string[] } = $props();
	const isAuthor = $derived(authState.user?.role === 'Author' || authState.user?.role === 'Admin');
	const isVisible = $derived(isAuthor && uiStore.showAuthorTags && tags.length > 0);
</script>

{#if isVisible}
	<div
		role="list"
		aria-label="Author-only tags"
		class="inline-flex max-w-full flex-wrap items-center gap-1.5"
	>
		{#each tags as tag}
			<span
				role="listitem"
				title="Author-only tag"
				class="inline-flex max-w-full items-center gap-1 rounded-full border border-border/60 bg-muted/75 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground"
			>
				<LockKeyhole class="h-3 w-3 shrink-0" aria-hidden="true" />
				<span class="break-all">{tag}</span>
			</span>
		{/each}
	</div>
{/if}
