<script lang="ts">
	import CardIcon from './CardIcon.svelte';
	let {
		name,
		saved,
		onclick,
		class: className = ''
	}: {
		name: string;
		saved: boolean;
		onclick: () => void;
		class?: string;
	} = $props();
</script>

<button
	data-bookmark
	type="button"
	aria-pressed={saved}
	aria-label={`Save ${name}`}
	title={saved ? 'Remove bookmark' : 'Save challenge'}
	{onclick}
	class="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:text-amber-600 dark:aria-pressed:text-amber-400 {className}"
>
	<CardIcon name="bookmark" class="size-4 {saved ? 'fill-current' : ''}" />
</button>
