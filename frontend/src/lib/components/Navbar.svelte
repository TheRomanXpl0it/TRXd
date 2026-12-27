<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { isAuthor } from '$lib/utils/roles';
	import { page } from '$app/stores';
	import { Joystick, ShieldHalf, Trophy, Users, Menu } from '@lucide/svelte';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { goto } from '$app/navigation';
	import { siteContent } from '$lib/site-content';
	import { accountLinks } from '$lib/utils/account-links';

	interface Props {
		user: any;
		userMode: boolean;
		accountPending?: boolean;
	}

	let { user, userMode, accountPending = false }: Props = $props();

	// Match the md breakpoint. The drawer owns navigation on narrow screens.
	const compact = new MediaQuery('(width < 48rem)');

	// Navigation items
	const navItems = [
		{ title: 'Challenges', url: '/challenges', icon: Joystick },
		{ title: 'Scoreboard', url: '/scoreboard', icon: Trophy },
		{ title: 'Users', url: '/users', icon: Users, authOnly: true, staffOnlyInTeamMode: true },
		{ title: 'Teams', url: '/teams', icon: ShieldHalf, authOnly: true, teamModeOnly: true }
	];

	// Role checks
	const staff = $derived(isAuthor(user?.role));
	const currentPath = $derived($page.url.pathname);

	const filteredNavItems = $derived(
		navItems.filter((item) => {
			if (item.authOnly && !user) return false;
			if (item.teamModeOnly && userMode) return false;
			if (item.staffOnlyInTeamMode && !userMode && !staff) return false;
			return true;
		})
	);

	// Static links keep the class merging library off the Home startup path.
	const focus =
		'outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50';
	const ghost = 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50';

	// Keep the controls mounted after first use to preserve their close and focus lifecycle.
	let Sheet = $state.raw<typeof import('$lib/components/ui/sheet')>();
	let isSidebarOpen = $state(false);
	let sheetFailed = $state(false);
	let AccountMenu = $state.raw<typeof import('./AccountMenu.svelte').default>();
	let accountOpen = $state(false);
	let keyboardOpen = $state(false);
	let pending = $state<'navigation' | 'account' | null>(null);

	function cancelPending() {
		pending = null;
	}

	async function toggleNavigation() {
		if (pending === 'navigation') return cancelPending();
		if (!Sheet && !sheetFailed) {
			const origin = currentPath;
			pending = 'navigation';
			try {
				Sheet = await import('$lib/components/ui/sheet');
			} catch {
				sheetFailed = true;
			}
			if (pending !== 'navigation') return;
			cancelPending();
			if (origin !== currentPath) return;
		}
		isSidebarOpen = !isSidebarOpen;
	}

	async function requestAccountMenu(event: MouseEvent | KeyboardEvent) {
		if (pending === 'account') return cancelPending();
		const origin = currentPath;
		const button = event.currentTarget as HTMLButtonElement;
		const stillRequested = () =>
			pending === 'account' && button.isConnected && currentPath === origin;
		pending = 'account';
		try {
			const menu = await import('./AccountMenu.svelte');
			if (!stillRequested()) return;
			keyboardOpen = event instanceof KeyboardEvent || event.detail === 0;
			AccountMenu = menu.default;
			accountOpen = true;
		} catch {
			if (stillRequested()) void goto('/account');
		} finally {
			if (pending === 'account') cancelPending();
		}
	}
</script>

{#snippet accountButton(props: HTMLButtonAttributes)}
	<button
		type="button"
		{...props}
		aria-label={user.name || 'User profile'}
		class="{focus} {ghost} inline-flex h-12 shrink-0 items-center justify-center rounded-full px-1 py-2 text-sm font-medium whitespace-nowrap transition-colors sm:pr-4"
	>
		<div class="flex items-center gap-2 sm:gap-3">
			<div
				class="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full shadow-lg ring-1 ring-muted/30"
			>
				{#if user.image || user.profileImage}
					<img
						src={user.image || user.profileImage}
						alt={user.name}
						class="h-full w-full object-cover"
					/>
				{:else}
					<GeneratedAvatar seed={user.name ?? 'user'} size={40} class="block size-10" />
				{/if}
			</div>
			<div class="hidden flex-col items-start text-left sm:flex">
				<span
					class="max-w-30 truncate text-base leading-normal font-bold tracking-tight lg:max-w-44 xl:max-w-60"
					title={user.name}>{user.name}</span
				>
			</div>
		</div>
	</button>
{/snippet}

{#snippet mobileLinks()}
	{#each filteredNavItems as item}
		<a
			aria-current={currentPath === item.url ? 'page' : undefined}
			href={item.url}
			onclick={() => (isSidebarOpen = false)}
			class="{focus} {currentPath === item.url
				? 'bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80'
				: ghost} inline-flex h-9 w-full items-center gap-4 rounded-xl px-3 py-6 text-base font-bold whitespace-nowrap transition-all"
		>
			<item.icon class="size-4 shrink-0" />
			{item.title}
		</a>
	{/each}
{/snippet}

<nav
	aria-label="Main navigation"
	class="sticky top-0 z-50 h-(--navbar-height) w-full border-b border-border/60 bg-background/80 backdrop-blur-xl"
>
	<div class="mx-auto h-full max-w-7xl px-4 sm:px-6 lg:px-8">
		<div class="flex h-full items-center justify-between gap-3 max-[360px]:gap-2">
			<!-- Left side: Mobile Toggle (Mobile) / Logo + Links (Desktop) -->
			<div class="flex min-w-0 flex-1 items-center gap-2 max-[360px]:gap-1 md:gap-6 xl:gap-10">
				<!-- Mobile Menu Toggle -->
				<div class="md:hidden">
					<button
						type="button"
						class="{focus} {ghost} inline-flex size-10 items-center justify-center rounded-md transition"
						aria-label="Open navigation"
						aria-haspopup={sheetFailed ? undefined : 'dialog'}
						aria-expanded={isSidebarOpen}
						aria-busy={pending === 'navigation'}
						onclick={toggleNavigation}
						onblur={cancelPending}
						onkeydown={(event) => {
							if (event.key === 'Escape') {
								cancelPending();
								isSidebarOpen = false;
							}
						}}
					>
						<Menu class="size-4" />
					</button>
					{#if Sheet}
						<Sheet.Root bind:open={isSidebarOpen}>
							<Sheet.Content
								side="left"
								class="w-[min(20rem,90vw)] border-r border-muted/50 p-0 backdrop-blur-2xl"
							>
								<div class="flex h-full flex-col bg-background/80">
									<div class="border-b border-muted/20 px-6 py-8">
										<div class="flex items-center gap-4">
											<img
												src={$siteContent.brand.logo}
												alt={$siteContent.brand.logoAlt}
												class="size-10 object-contain"
											/>
											<Sheet.Title class="truncate text-xl font-black tracking-tight">
												{$siteContent.brand.shortName}
											</Sheet.Title>
										</div>
									</div>

									<div class="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-6">
										{@render mobileLinks()}
									</div>

									<div
										class="border-t border-border p-6 text-[10px] font-black tracking-widest text-muted-foreground uppercase"
									>
										{$siteContent.brand.footerText}
									</div>
								</div>
							</Sheet.Content>
						</Sheet.Root>
					{:else if sheetFailed && isSidebarOpen}
						<div class="absolute inset-x-0 top-full border-b bg-background p-3 shadow-lg">
							{@render mobileLinks()}
						</div>
					{/if}
				</div>

				<!-- Logo -->
				<div class="flex min-w-0 items-center justify-start">
					<a
						href="/home"
						aria-label="{$siteContent.brand.shortName} home"
						class="flex min-w-0 items-center gap-2 lg:gap-3"
					>
						<div class="relative shrink-0">
							<img
								src={$siteContent.brand.logo}
								alt={$siteContent.brand.logoAlt}
								class="relative size-9 object-contain drop-shadow-sm md:size-12"
							/>
						</div>
						<span
							class="truncate text-base font-black tracking-tight text-foreground max-[360px]:text-sm sm:text-xl md:hidden lg:block lg:text-2xl xl:text-3xl"
							>{$siteContent.brand.shortName}</span
						>
					</a>
				</div>

				<!-- Desktop Nav -->
				{#if !compact.current}
					<div class="hidden items-center gap-1 md:flex">
						{#each filteredNavItems as item}
							<a
								href={item.url}
								aria-current={currentPath === item.url ? 'page' : undefined}
								class="{focus} {ghost} flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md px-3 py-2.5 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors aria-[current=page]:bg-muted aria-[current=page]:text-foreground lg:gap-2"
							>
								<item.icon class="size-4 shrink-0" />
								{item.title}
							</a>
						{/each}
					</div>
				{/if}
			</div>

			<!-- Right side: User Dropdown / Sign In -->
			<div class="flex items-center gap-4">
				{#if accountPending}
					<div aria-hidden="true" class="size-10 rounded-full bg-muted"></div>
				{:else if user}
					{#if AccountMenu}
						<AccountMenu
							{user}
							{userMode}
							{staff}
							trigger={accountButton}
							{keyboardOpen}
							bind:open={accountOpen}
						/>
					{:else}
						{@render accountButton({
							'aria-busy': pending === 'account',
							'aria-haspopup': 'menu',
							'aria-expanded': false,
							onclick: requestAccountMenu,
							onblur: cancelPending,
							onkeydown: (event) => {
								if (event.key === 'Escape') cancelPending();
								if (event.key === 'ArrowDown') {
									event.preventDefault();
									requestAccountMenu(event);
								}
							}
						})}
					{/if}
				{:else}
					{@const links = accountLinks($page.url)}
					<a
						href={currentPath === '/signIn' ? links.signUp : links.signIn}
						class="{focus} inline-flex h-10 shrink-0 items-center justify-center rounded-md bg-primary px-4 text-sm font-bold whitespace-nowrap text-primary-foreground shadow-sm transition hover:bg-primary/90 max-[360px]:px-2.5 sm:px-6"
					>
						{currentPath === '/signIn' ? 'Sign up' : 'Sign in'}
					</a>
				{/if}
			</div>
		</div>
	</div>
</nav>
