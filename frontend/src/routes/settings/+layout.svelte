<script lang="ts">
	import { authState } from '$lib/stores/auth';
	import { goto } from '$app/navigation';
	import { Button } from '$lib/components/ui/button';
	import LoadingSection from '$lib/components/LoadingSection.svelte';
	import { User, Palette, ShieldAlert, ShieldHalf } from '@lucide/svelte';
	import { page } from '$app/state';
	import { siteContent } from '$lib/site-content';

	interface Props {
		children?: import('svelte').Snippet;
	}

	let { children }: Props = $props();

	const ready = $derived(authState.ready);
	const user = $derived(authState.user);

	$effect(() => {
		if (ready && !user) {
			goto('/signIn');
		}
	});

	const items = $derived([
		{ title: 'Account', href: '/settings/profile', icon: User },
		...(!authState.userMode ? [{ title: 'Team', href: '/settings/team', icon: ShieldHalf }] : []),
		{ title: 'Appearance', href: '/settings/appearance', icon: Palette }
	]);

	const currentPath = $derived(page.url.pathname);
</script>

<svelte:head>
	<title>Settings - {$siteContent.brand.browserTitle}</title>
</svelte:head>

{#if !ready}
	<LoadingSection label="Loading settings" />
{:else if !user}
	<div class="flex h-[70vh] flex-col items-center justify-center gap-4 text-center">
		<ShieldAlert class="h-16 w-16 text-destructive" />
		<h1 class="text-3xl font-bold">Authentication Required</h1>
		<p class="text-muted-foreground">You must be signed in to access settings.</p>
		<Button href="/signIn">Sign In</Button>
	</div>
{:else}
	<div class="flex flex-col gap-6 pb-6 lg:flex-row lg:gap-8 lg:py-6">
		<!-- Sidebar Navigation -->
		<aside class="w-full shrink-0 lg:w-64">
			<nav aria-label="Settings">
				<div class="flex gap-1 lg:flex-col">
					{#each items as item}
						<Button
							variant={currentPath === item.href ? 'secondary' : 'ghost'}
							href={item.href}
							aria-current={currentPath === item.href ? 'page' : undefined}
							class="h-auto min-w-0 flex-1 flex-col gap-1.5 px-1 py-2 text-xs font-medium sm:flex-row sm:gap-3 sm:px-4 sm:text-sm lg:flex-none lg:justify-start {currentPath ===
							item.href
								? 'bg-primary/10 text-primary hover:bg-primary/15'
								: ''}"
						>
							<item.icon class="h-4.5 w-4.5" />
							{item.title}
						</Button>
					{/each}
				</div>
			</nav>
		</aside>

		<!-- Main Content -->
		<div class="min-w-0 flex-1">
			{@render children?.()}
		</div>
	</div>
{/if}
