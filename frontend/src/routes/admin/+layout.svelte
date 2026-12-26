<script lang="ts">
	import type { Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { ChevronDown } from '@lucide/svelte';
	import { authState } from '$lib/stores/auth';
	import { siteContent } from '$lib/site-content';
	import { adminNavigation } from '$lib/utils/admin-navigation';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import LoadingSection from '$lib/components/LoadingSection.svelte';
	import NotFound from '$lib/components/NotFound.svelte';

	let { children }: { children?: Snippet } = $props();

	// Match Tailwind's xl breakpoint and avoid rendering a second, hidden navigation.
	const compact = new MediaQuery('(width < 80rem)');
	const { sections, active } = $derived(
		adminNavigation($page.url?.pathname ?? '', authState.user?.role, authState.userMode)
	);
	const selected =
		'bg-teal-500/10 font-semibold text-teal-700 hover:bg-teal-500/15 hover:text-teal-800 dark:text-teal-400 dark:hover:bg-teal-400/15 dark:hover:text-teal-300';
	const heading = 'px-3 text-xs font-semibold tracking-wide text-muted-foreground';
</script>

<svelte:head>
	{#if authState.ready && !active}
		<title>404 Not Found</title>
	{:else if active}
		<title>{active.title} | {$siteContent.brand.adminTitleSuffix}</title>
	{/if}
</svelte:head>

{#if !authState.ready}
	<LoadingSection label="Loading administration" />
{:else if !active}
	<NotFound status={404} />
{:else}
	<div class="flex flex-col gap-6 pb-6 xl:flex-row xl:gap-8 xl:py-6">
		{#if compact.current}
			<div class="mx-auto w-full max-w-5xl xl:hidden">
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								variant="outline"
								class="h-11 w-full justify-start gap-2.5 rounded-lg bg-card focus-visible:border-teal-600 focus-visible:ring-teal-600/20 dark:bg-card"
								aria-label="Admin navigation, {active.title}"
							>
								<active.icon class="text-teal-700 dark:text-teal-400" aria-hidden="true" />
								<span class="truncate font-semibold">{active.title}</span>
								<ChevronDown class="ml-auto text-muted-foreground" aria-hidden="true" />
							</Button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content
						class="max-h-(--bits-dropdown-menu-content-available-height) rounded-xl p-2"
						align="start"
						aria-label="Admin navigation"
					>
						{#each sections as section, index (section.title)}
							{#if index}<DropdownMenu.Separator />{/if}
							<DropdownMenu.Group>
								<DropdownMenu.GroupHeading class="{heading} py-1.5">
									{section.title}
								</DropdownMenu.GroupHeading>
								{#each section.items as item (item.href)}
									<DropdownMenu.Item
										onSelect={() => goto(item.href)}
										aria-current={item.href === active.href ? 'page' : undefined}
										class="min-h-10 cursor-pointer gap-2.5 rounded-lg px-3 font-medium {item.href ===
										active.href
											? selected
											: ''}"
									>
										<item.icon aria-hidden="true" />
										{item.title}
									</DropdownMenu.Item>
								{/each}
							</DropdownMenu.Group>
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>
		{:else}
			<aside class="hidden w-64 shrink-0 xl:block">
				<nav
					aria-label="Admin navigation"
					class="sticky top-[calc(var(--navbar-height)+1.5rem)] max-h-[calc(100dvh-var(--navbar-height)-3rem)] space-y-6 overflow-y-auto p-1"
				>
					{#each sections as section (section.title)}
						<div class="space-y-2">
							<h2 class={heading}>{section.title}</h2>
							<div class="flex flex-col gap-1">
								{#each section.items as item (item.href)}
									<Button
										variant="ghost"
										aria-current={item.href === active.href ? 'page' : undefined}
										href={item.href}
										class="h-10 justify-start gap-2.5 rounded-lg focus-visible:ring-teal-600/30 {item.href ===
										active.href
											? selected
											: 'text-muted-foreground hover:text-foreground'}"
									>
										<item.icon aria-hidden="true" />
										{item.title}
									</Button>
								{/each}
							</div>
						</div>
					{/each}
				</nav>
			</aside>
		{/if}
		<div class="@container/admin min-w-0 flex-1">
			{#key `${authState.user?.id}:${authState.user?.role}:${authState.userMode}`}
				{@render children?.()}
			{/key}
		</div>
	</div>
{/if}
