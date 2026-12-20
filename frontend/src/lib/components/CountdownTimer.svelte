<script lang="ts">
	import { onMount } from 'svelte';

	let { startTime, endTime }: { startTime: string | null; endTime: string | null } = $props();

	const start = $derived(Date.parse(startTime ?? ''));
	const end = $derived(Date.parse(endTime ?? ''));
	let now = $state(Date.now());
	let visible = $state(true);
	const ended = $derived(end <= now);
	const upcoming = $derived(!ended && start > now);
	const target = $derived(upcoming ? start : end);
	const seconds = $derived(Math.ceil((target - now) / 1000));

	onMount(() => {
		function sync() {
			visible = !document.hidden;
			if (visible) now = Date.now();
		}
		sync();
		document.addEventListener('visibilitychange', sync);
		return () => document.removeEventListener('visibilitychange', sync);
	});

	$effect(() => {
		if (!visible || ended || !Number.isFinite(target)) return;
		const timer = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(timer);
	});

	function pad(value: number) {
		return String(Math.floor(value) % 60).padStart(2, '0');
	}
</script>

{#if ended}
	<span>Event ended</span>
{:else if seconds > 0}
	<span role="timer">
		{upcoming ? 'Starts in' : 'Ends in'}
		<time
			class="ml-1 font-mono tracking-normal tabular-nums"
			datetime={new Date(target).toISOString()}
		>
			{#if seconds >= 86400}{Math.floor(seconds / 86400)}d{' '}{/if}{pad(
				(seconds / 3600) % 24
			)}:{pad(seconds / 60)}:{pad(seconds)}
		</time>
	</span>
{/if}
