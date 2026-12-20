<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowUpRight, Cpu, Flag, Joystick, UserRound } from '@lucide/svelte';
	import { getAdminStats } from '$lib/challenges';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { loadAdminInstances } from '$lib/utils/admin-instances';
	import { authState } from '$lib/stores/auth';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';

	let { loading = $bindable(true) }: { loading: boolean } = $props();

	const client = useQueryClient();
	let totals = $state.raw<Awaited<ReturnType<typeof getAdminStats>>>();
	let expirations = $state.raw<number[]>();
	let instances = $state<number>();

	$effect(() => {
		const times = expirations;
		if (!times) return;
		let timer: ReturnType<typeof setTimeout>;
		let first = 0;
		// Expirations are sorted once. Each entry is visited at most once per response.
		function update(times: number[]) {
			const now = Date.now();
			while (first < times.length && times[first] <= now) first++;
			instances = times.length - first;
			const next = times[first];
			if (Number.isFinite(next)) {
				timer = setTimeout(() => update(times), Math.min(next - now, 2_147_483_647));
			}
		}
		update(times);
		return () => clearTimeout(timer);
	});
	let error = $state('');
	const admin = $derived(authState.user?.role === 'Admin');
	const stats = $derived([
		{
			title: 'Challenges',
			href: '/admin/challenges',
			icon: Joystick,
			value: totals && `${totals.total_released_challenges}/${totals.total_challenges}`,
			detail: 'Released / total'
		},
		{
			title: 'Users',
			href: admin ? '/admin/users' : undefined,
			icon: UserRound,
			value: totals?.total_players,
			detail:
				totals &&
				`Players · ${totals.total_users} accounts` +
					(authState.userMode ? '' : ` · ${totals.total_teams} teams`)
		},
		{
			title: 'Submissions',
			href: admin ? '/admin/submissions' : undefined,
			icon: Flag,
			value: totals?.total_correct_submissions,
			detail: totals && `Correct · ${totals.total_submissions} total attempts`
		},
		{
			title: 'Instances',
			href: admin ? '/admin/instances' : undefined,
			icon: Cpu,
			value: instances,
			detail: instances === 1 ? 'Active instance' : 'Active instances'
		}
	]);

	export async function refresh(force = true) {
		loading = true;
		error = '';
		const [summary, active] = await Promise.allSettled([
			getAdminStats(),
			loadAdminInstances(client, force)
		]);
		if (summary.status === 'fulfilled') totals = summary.value;
		if (active.status === 'fulfilled') {
			expirations = active.value
				.map(({ expires_at }) => (expires_at ? Date.parse(expires_at) : Infinity))
				.filter((time) => !Number.isNaN(time))
				.sort((a, b) => a - b);
		}
		if (summary.status === 'rejected') {
			error = summary.reason?.message || 'Failed to load dashboard stats.';
		} else if (active.status === 'rejected') {
			error = 'The active instance count could not be refreshed.';
		}
		loading = false;
	}

	onMount(() => void refresh(false));
</script>

{#if error}
	<ErrorMessage title="Error loading dashboard stats" message={error} onRetry={refresh} />
{/if}
<div class="grid gap-3 sm:gap-4 @md/admin:grid-cols-2" aria-busy={loading}>
	{#if loading && !totals}
		<span class="sr-only" role="status" aria-label="Loading dashboard">Loading dashboard</span>
	{/if}
	{#each stats as stat (stat.title)}
		<svelte:element
			this={stat.href ? 'a' : 'div'}
			href={stat.href}
			class="group min-w-0 space-y-3 rounded-lg border bg-background/70 p-4 text-inherit no-underline transition-colors sm:p-5 dark:bg-black/25 {stat.href
				? 'hover:border-teal-600/50 hover:bg-teal-500/5 focus-visible:ring-2 focus-visible:ring-teal-600 dark:hover:border-teal-400/50 dark:hover:bg-teal-400/5'
				: ''}"
		>
			<div class="flex items-center gap-2.5 text-sm font-semibold">
				<stat.icon class="size-4.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
				{stat.title}
				{#if stat.href}
					<ArrowUpRight
						class="ml-auto size-4 text-muted-foreground group-hover:text-teal-700 dark:group-hover:text-teal-400"
						aria-hidden="true"
					/>
				{/if}
			</div>
			{#if loading && stat.value == null}
				<div class="space-y-2 py-1">
					<Skeleton class="h-6 w-16" /><Skeleton class="h-3.5 w-36 max-w-full" />
				</div>
			{:else}
				<div class="content-reveal space-y-1">
					<p class="text-2xl font-extrabold tracking-tight wrap-anywhere tabular-nums sm:text-3xl">
						{stat.value ?? 'N/A'}
					</p>
					<p class="text-xs text-muted-foreground">
						{stat.value == null ? 'Unavailable' : stat.detail}
					</p>
				</div>
			{/if}
		</svelte:element>
	{/each}
</div>
