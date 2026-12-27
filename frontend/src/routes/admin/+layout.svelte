<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { page } from '$app/stores';
	import { ChevronDown } from '@lucide/svelte';
	import { authState } from '$lib/stores/auth';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import { adminNavigation } from '$lib/utils/admin-navigation';
	import { Button, type ButtonProps } from '$lib/components/ui/button';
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

	const sessionKey = $derived(
		`${authState.user?.id}:${authState.user?.role}:${authState.userMode}`
	);
	const menuKey = $derived(
		compact.current && authState.ready && active && `${sessionKey}:${$page.url.href}`
	);
	let Menu = $state.raw<typeof import('$lib/components/admin/CompactAdminMenu.svelte').default>();
	let pending = $state<symbol>();
	let keyboardOpen = $state(false);
	let failed = $state(false);
	let links = $state<HTMLElement>();

	function cancel() {
		pending = undefined;
	}

	// Start this as soon as the compact trigger appears. Wide screens only
	// use the sidebar, so they never need to fetch the dropdown code.
	function loadMenu() {
		return import('$lib/components/admin/CompactAdminMenu.svelte').catch(() => null);
	}

	// Discard the open menu and any pending interaction when leaving this view.
	$effect.pre(() => {
		if (!menuKey) return;
		void loadMenu();
		return () => {
			cancel();
			Menu = undefined;
			failed = false;
		};
	});

	async function requestMenu(event: MouseEvent | KeyboardEvent) {
		if (pending) {
			// ArrowDown opens the menu. Only a second toggle should close it.
			if (event instanceof KeyboardEvent && event.key === 'ArrowDown') keyboardOpen = true;
			else cancel();
			return;
		}
		keyboardOpen = event instanceof KeyboardEvent || (event.type === 'click' && event.detail === 0);
		const button = event.currentTarget as HTMLButtonElement;
		const request = Symbol();
		pending = request;
		button.focus({ preventScroll: true });
		const menu = await loadMenu();
		if (request !== pending || !button.isConnected) return;
		cancel();
		if (!menu) {
			// Reuse the allowed sidebar links if the menu download fails.
			failed = true;
			await tick();
			links?.querySelector('a')?.focus();
			return;
		}
		Menu = menu.default;
	}

	// A mouse can drag directly from the trigger to an item. Touch waits
	// for the tap, so a scroll gesture never opens the menu.
	let touch = false;
	function pointerdown(event: PointerEvent) {
		touch = event.pointerType === 'touch';
		if (!touch && event.button === 0 && !event.ctrlKey) void requestMenu(event);
	}

	function click(event: MouseEvent) {
		// Assistive clicks can arrive without a pointer or keyboard event.
		if (!touch && event.detail !== 0) return;
		event.preventDefault();
		void requestMenu(event);
	}

	function keydown(event: KeyboardEvent) {
		if (event.key === 'Escape') return cancel();
		if (!['ArrowDown', 'Enter', ' '].includes(event.key)) return;
		event.preventDefault();
		if (!event.repeat) void requestMenu(event);
	}
</script>

<PageTitle
	value={active
		? `${active.title} | ${$siteContent.brand.adminTitleSuffix}`
		: authState.ready
			? '404 Not Found'
			: undefined}
/>

{#if !authState.ready}
	<LoadingSection label="Loading administration" />
{:else if !active}
	<NotFound status={404} />
{:else}
	<div class="flex flex-col gap-6 pb-6 xl:flex-row xl:gap-8 xl:py-6">
		{#if compact.current && !failed}
			<div class="mx-auto w-full max-w-5xl xl:hidden">
				{#snippet trigger(props: ButtonProps)}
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
				{#if Menu}
					<Menu {trigger} {keyboardOpen} {sections} current={active.href} {selected} {heading} />
				{:else}
					{@render trigger({
						'aria-haspopup': 'menu',
						'aria-expanded': false,
						'aria-busy': !!pending,
						onpointerdown: pointerdown,
						onclick: click,
						onkeydown: keydown,
						onblur: cancel
					})}
				{/if}
			</div>
		{:else}
			<aside class={compact.current ? 'mx-auto w-full max-w-5xl' : 'hidden w-64 shrink-0 xl:block'}>
				<nav
					bind:this={links}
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
			{#key sessionKey}
				{@render children?.()}
			{/key}
		</div>
	</div>
{/if}
