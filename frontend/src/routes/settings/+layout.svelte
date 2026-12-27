<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { ArrowUpRight, Palette, Shield, UserRound } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import { authState } from '$lib/stores/auth';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import { Button } from '$lib/components/ui/button';
	import LoadingSection from '$lib/components/LoadingSection.svelte';
	import SettingsHeader from '$lib/components/settings/SettingsHeader.svelte';
	import SettingsTab from '$lib/components/settings/SettingsTab.svelte';

	let { children }: { children: Snippet } = $props();

	const items = $derived([
		{ title: 'Account', href: '/settings/profile', icon: UserRound },
		...(!authState.userMode ? [{ title: 'Team', href: '/settings/team', icon: Shield }] : []),
		{ title: 'Appearance', href: '/settings/appearance', icon: Palette }
	]);
	const current = $derived(items.find((item) => item.href === page.url.pathname));
	const team = $derived(current?.href === '/settings/team');

	$effect(() => {
		if (authState.ready && !authState.user) void goto('/signIn');
	});
</script>

<PageTitle
	value={`${current ? current.title + ' settings' : 'Page not found'} - ${$siteContent.brand.browserTitle}`}
/>

{#if !authState.ready || !authState.user}
	<LoadingSection label="Loading settings" />
{:else if !current}
	{@render children()}
{:else}
	<div class="mx-auto max-w-5xl space-y-4 pb-6 sm:space-y-5 sm:pt-3">
		<SettingsHeader title="Settings">
			{#if !team || authState.user.team_id}
				<Button href={team ? '/team' : '/account'} variant="outline" class="rounded-lg">
					{team ? 'View team' : 'View profile'}
					<ArrowUpRight aria-hidden="true" />
				</Button>
			{/if}
		</SettingsHeader>

		<nav aria-label="Settings" class="flex gap-4 border-b min-[380px]:gap-5 sm:gap-7">
			{#each items as item (item.href)}
				<SettingsTab href={item.href} icon={item.icon} active={current === item}>
					{item.title}
				</SettingsTab>
			{/each}
		</nav>

		{@render children()}
	</div>
{/if}
