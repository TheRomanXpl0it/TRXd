<script lang="ts">
	import { Code, Database, Lock, Shield } from '@lucide/svelte';

	let {
		startTime,
		title = 'Starting soon',
		trainingMode = false
	}: {
		startTime: string | null;
		title?: string;
		trainingMode?: boolean;
	} = $props();

	let timeLeft = $state({
		days: 0,
		hours: 0,
		minutes: 0,
		seconds: 0,
		total: 0
	});

	$effect(() => {
		if (trainingMode) return;
		const target = startTime ? new Date(startTime).getTime() : NaN;
		if (!startTime || Number.isNaN(target)) {
			timeLeft = { days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 };
			return;
		}

		const updateCountdown = () => {
			const diff = target - Date.now();
			if (diff <= 0) {
				timeLeft = { days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 };
				return false;
			}

			timeLeft = {
				days: Math.floor(diff / (1000 * 60 * 60 * 24)),
				hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
				minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
				seconds: Math.floor((diff % (1000 * 60)) / 1000),
				total: diff
			};
			return true;
		};

		if (!updateCountdown()) return;

		const interval = setInterval(() => {
			if (!updateCountdown()) clearInterval(interval);
		}, 1000);

		return () => clearInterval(interval);
	});

	const formattedStartTime = $derived.by(() => {
		if (!startTime) return 'To be announced';
		const date = new Date(startTime);
		if (Number.isNaN(date.getTime())) return 'To be announced';
		return date.toLocaleString('en-GB', {
			weekday: 'long',
			year: 'numeric',
			month: 'long',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			timeZoneName: trainingMode ? 'short' : undefined
		});
	});

	const floatingIcons = [
		{ icon: Code, top: '15%', left: '10%', delay: '0s', size: 24, speed: '12s' },
		{ icon: Database, top: '25%', left: '85%', delay: '1.5s', size: 32, speed: '15s' },
		{ icon: Lock, top: '65%', left: '5%', delay: '0.8s', size: 28, speed: '10s' },
		{ icon: Shield, top: '75%', left: '90%', delay: '2.2s', size: 20, speed: '18s' }
	];
</script>

{#if trainingMode}
	<section
		class="mx-auto flex min-h-[50dvh] max-w-lg flex-col items-center justify-center gap-4 py-12 text-center"
	>
		<Lock class="size-8 text-muted-foreground" aria-hidden="true" />
		<h1 class="text-3xl font-bold tracking-tight">Training challenges</h1>
		<p>
			Challenges open on <time class="font-semibold" datetime={startTime ?? undefined}
				>{formattedStartTime}</time
			>.
		</p>
		<p class="text-sm text-muted-foreground">This page will refresh automatically.</p>
	</section>
{:else}
	<div
		class="relative flex min-h-[calc(100vh-100px)] w-full flex-col items-center justify-center overflow-hidden text-center"
	>
		<!-- Floating Elements -->
		{#each floatingIcons as item}
			<div
				class="animate-float pointer-events-none absolute z-2 text-primary/30"
				style="top: {item.top}; left: {item.left}; --float-delay: {item.delay}; --float-speed: {item.speed};"
			>
				<item.icon size={item.size} strokeWidth={1} />
			</div>
		{/each}

		<!-- Foreground Content -->
		<div class="relative z-10 w-full max-w-4xl space-y-16 p-8 md:p-16">
			<div class="space-y-6">
				<h1
					class="pb-2 text-5xl leading-tight font-black tracking-tighter text-foreground md:text-8xl"
				>
					{title}
				</h1>
				<p class="mx-auto max-w-xl text-xl leading-relaxed font-medium opacity-80">
					The CTF starts on <span class="font-bold text-primary">{formattedStartTime}</span>.
				</p>
				<p class="mx-auto max-w-xl text-lg font-medium italic opacity-60">Prepare your horses</p>
			</div>

			<!-- Countdown Units -->
			<div class="grid grid-cols-2 gap-8 md:grid-cols-4">
				{#each [{ label: 'Days', value: timeLeft.days }, { label: 'Hours', value: timeLeft.hours }, { label: 'Minutes', value: timeLeft.minutes }, { label: 'Seconds', value: timeLeft.seconds }] as unit}
					<div class="group flex flex-col items-center">
						<span
							class="font-mono text-5xl font-black tracking-tighter text-foreground tabular-nums md:text-8xl"
						>
							{String(unit.value).padStart(2, '0')}
						</span>
						<span
							class="mt-4 text-[11px] font-black tracking-[0.3em] text-muted-foreground uppercase opacity-50"
						>
							{unit.label}
						</span>
					</div>
				{/each}
			</div>
		</div>
	</div>
{/if}

<style>
	@keyframes float {
		0% {
			transform: translate(0, 0) rotate(0deg);
		}
		33% {
			transform: translate(10px, -15px) rotate(3deg);
		}
		66% {
			transform: translate(-5px, -25px) rotate(-3deg);
		}
		100% {
			transform: translate(0, 0) rotate(0deg);
		}
	}

	.animate-float {
		animation: float var(--float-speed) ease-in-out infinite;
		animation-delay: var(--float-delay);
	}

	@media (prefers-reduced-motion: reduce) {
		.animate-float {
			animation: none;
		}
	}
</style>
