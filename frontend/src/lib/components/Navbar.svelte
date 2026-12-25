<script lang="ts">
	import { isAuthor } from '$lib/utils/roles';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import {
		Joystick,
		ShieldHalf,
		Trophy,
		LogOut,
		User,
		Settings,
		Users,
		LayoutDashboard,
		Menu
	} from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Sheet from '$lib/components/ui/sheet';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import { siteContent } from '$lib/site-content';
	import { accountLinks } from '$lib/utils/account-links';

	interface Props {
		user: any;
		userMode: boolean;
		accountPending?: boolean;
	}

	let { user, userMode, accountPending = false }: Props = $props();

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

	let isSidebarOpen = $state(false);
</script>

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
					<Sheet.Root bind:open={isSidebarOpen}>
						<Sheet.Trigger>
							{#snippet child({ props })}
								<Button
									variant="ghost"
									size="icon"
									{...props}
									class="h-10 w-10"
									aria-label="Open navigation"
								>
									<Menu class="h-6 w-6" />
								</Button>
							{/snippet}
						</Sheet.Trigger>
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
									{#each filteredNavItems as item}
										<Button
											variant={currentPath === item.url ? 'secondary' : 'ghost'}
											aria-current={currentPath === item.url ? 'page' : undefined}
											href={item.url}
											onclick={() => (isSidebarOpen = false)}
											class="w-full justify-start gap-4 rounded-xl px-4 py-6 text-base font-bold transition-all"
										>
											<item.icon class="h-5 w-5" />
											{item.title}
										</Button>
									{/each}
								</div>

								<div
									class="border-t border-border p-6 text-[10px] font-black tracking-widest text-muted-foreground uppercase"
								>
									{$siteContent.brand.footerText}
								</div>
							</div>
						</Sheet.Content>
					</Sheet.Root>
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
				<div class="hidden items-center gap-1 md:flex">
					{#each filteredNavItems as item}
						<Button
							variant="ghost"
							href={item.url}
							aria-current={currentPath === item.url ? 'page' : undefined}
							class="flex items-center gap-1.5 px-2 py-2.5 text-sm font-semibold text-muted-foreground transition-colors aria-[current=page]:bg-muted aria-[current=page]:text-foreground lg:gap-2 xl:px-4"
						>
							<item.icon class="h-4.5 w-4.5" />
							{item.title}
						</Button>
					{/each}
				</div>
			</div>

			<!-- Right side: User Dropdown / Sign In -->
			<div class="flex items-center gap-4">
				{#if accountPending}
					<div aria-hidden="true" class="size-10 rounded-full bg-muted"></div>
				{:else if user}
					<DropdownMenu.Root>
						<DropdownMenu.Trigger>
							{#snippet child({ props })}
								<Button
									variant="ghost"
									{...props}
									aria-label={user.name || 'User profile'}
									class="h-12 w-auto gap-3 rounded-full px-1 transition-colors sm:pr-4"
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
												<GeneratedAvatar
													seed={user.name ?? 'user'}
													size={40}
													class="block size-10"
												/>
											{/if}
										</div>
										<div class="hidden flex-col items-start text-left sm:flex">
											<span
												class="max-w-30 truncate text-base leading-normal font-bold tracking-tight lg:max-w-44 xl:max-w-60"
												title={user.name}>{user.name}</span
											>
										</div>
									</div>
								</Button>
							{/snippet}
						</DropdownMenu.Trigger>
						<DropdownMenu.Content
							align="end"
							class="w-60 animate-in border-muted/50 p-2 shadow-2xl backdrop-blur-2xl duration-200 zoom-in-95 fade-in"
						>
							<div class="space-y-0.5">
								<DropdownMenu.Item
									onclick={() => goto('/account')}
									class="cursor-pointer gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors"
								>
									<User class="h-4.5 w-4.5 opacity-70" />
									<span>View profile</span>
								</DropdownMenu.Item>

								{#if !userMode && user.team_id}
									<DropdownMenu.Item
										onclick={() => goto('/team')}
										class="cursor-pointer gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors"
									>
										<ShieldHalf class="h-4.5 w-4.5 opacity-70" />
										<span>View team</span>
									</DropdownMenu.Item>
								{/if}

								<DropdownMenu.Item
									onclick={() => goto('/settings')}
									class="cursor-pointer gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors"
								>
									<Settings class="h-4.5 w-4.5 opacity-70" />
									<span>Settings</span>
								</DropdownMenu.Item>

								{#if staff}
									<DropdownMenu.Item
										onclick={() => goto('/admin')}
										class="cursor-pointer gap-3 rounded-md px-3 py-2.5 text-sm font-semibold opacity-80 hover:opacity-100"
									>
										<LayoutDashboard class="h-4.5 w-4.5" />
										<span>Admin dashboard</span>
									</DropdownMenu.Item>
								{/if}
							</div>

							<DropdownMenu.Separator class="mx-1.5 my-1" />
							<DropdownMenu.Item
								onclick={() => goto('/signOut')}
								class="cursor-pointer gap-3 rounded-md px-3 py-2.5 text-sm font-bold text-destructive"
							>
								<LogOut class="h-4.5 w-4.5" />
								<span>Sign out</span>
							</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				{:else}
					{@const links = accountLinks($page.url)}
					<Button
						href={currentPath === '/signIn' ? links.signUp : links.signIn}
						variant="default"
						size="lg"
						class="px-4 font-bold shadow-sm max-[360px]:px-2.5 sm:px-6"
					>
						{currentPath === '/signIn' ? 'Sign up' : 'Sign in'}
					</Button>
				{/if}
			</div>
		</div>
	</div>
</nav>
