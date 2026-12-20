<script lang="ts">
	import {
		CalendarDays,
		KeyRound,
		Link2,
		Mail,
		Pencil,
		Settings,
		Shield,
		UserRound
	} from '@lucide/svelte';
	import type { Team, User } from '$lib/types';
	import * as Popover from '$lib/components/ui/popover';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import CountryFlag from '$lib/components/ui/country-flag.svelte';
	import { getCountryByIso3 } from '$lib/utils/countries';
	import { formatDateTime24h } from '$lib/utils/formatting';
	import { copyToClipboard } from '$lib/utils/clipboard';
	import { showError, showSuccess } from '$lib/utils/toast';

	let {
		profile,
		isTeam,
		affiliation,
		loadingTeam,
		onEdit
	}: {
		profile: Team | User | null;
		isTeam: boolean;
		affiliation?: Team | null;
		loadingTeam: boolean;
		onEdit?: () => void;
	} = $props();

	const country = $derived(getCountryByIso3(profile?.country ?? ''));
	const created = $derived(profile && 'created_at' in profile ? profile.created_at : undefined);
	const date = $derived(created ?? profile?.joined_at);
	const metadata = $derived(profile?.country || date || profile?.email);
	const settings = $derived(isTeam ? 'Settings' : 'Change password');
	const edit = $derived(isTeam ? 'Edit team profile' : 'Edit profile');

	async function share() {
		if (!profile) return;
		try {
			const link = new URL(`/${isTeam ? 'team' : 'account'}/${profile.id}`, window.location.origin);
			await copyToClipboard(link.href);
			showSuccess('Profile link copied');
		} catch (error) {
			showError(error, 'Could not copy the profile link.');
		}
	}
</script>

<header
	class="grid min-w-0 grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-5"
>
	{#if profile}
		<GeneratedAvatar
			seed={profile.name}
			size={80}
			class="size-15 shrink-0 ring-1 ring-border ring-offset-3 ring-offset-background sm:size-20"
		/>
	{:else}
		<Skeleton class="size-15 shrink-0 rounded-full sm:size-20" />
	{/if}
	<div
		class="col-span-2 row-start-2 min-w-0 space-y-1.5 sm:col-span-1 sm:col-start-2 sm:row-start-1 {profile &&
		!metadata
			? 'py-3.25'
			: ''}"
	>
		{#if profile}
			<div class="flex h-5 min-w-0 items-center gap-2 text-xs font-semibold">
				<span
					class="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold tracking-widest text-teal-700 uppercase dark:text-teal-400"
				>
					{#if isTeam}
						<Shield class="size-3.5" /> Team
					{:else}
						<UserRound class="size-3.5" /> Player
					{/if}
				</span>
				{#if profile.role && !['Player', 'User'].includes(profile.role)}
					<span class="rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-foreground/85"
						>{profile.role}</span
					>
				{/if}
				{#if loadingTeam}
					<Skeleton label="Loading team" class="h-4 w-28" />
				{:else if affiliation}
					<a
						href="/team/{affiliation.id}"
						title={affiliation.name}
						class="inline-flex min-w-0 items-center gap-1.5 border-l pl-2.5 text-muted-foreground transition-colors hover:text-foreground"
					>
						<Shield class="size-3.5 shrink-0" />
						<span class="truncate">{affiliation.name}</span>
					</a>
				{/if}
			</div>
			<h1
				class="text-[1.7rem] leading-tight font-extrabold tracking-tight wrap-anywhere min-[390px]:text-3xl sm:text-4xl"
			>
				{profile.name}
			</h1>
			{#if metadata}
				<div
					class="@container/meta flex min-h-5 items-center gap-3 text-[13px] text-muted-foreground sm:gap-4 sm:text-sm"
				>
					{#if profile.country}
						<span
							title={country?.label ?? profile.country}
							class="inline-flex min-w-0 items-center gap-1.5"
						>
							{#if country?.iso2}
								<CountryFlag
									country={country.iso2}
									width={18}
									height={13}
									class="shrink-0 rounded-[3px] object-cover"
								/>
							{/if}
							<span class="truncate">{country?.label ?? profile.country}</span>
						</span>
					{/if}
					{#if date}
						<span class="inline-flex shrink-0 items-center gap-1.5">
							<CalendarDays class="size-3.5 shrink-0" />
							<time datetime={date} title={formatDateTime24h(date)}
								>{created ? 'Created' : 'Joined'} {formatDateTime24h(date).split(' ')[0]}</time
							>
						</span>
					{/if}
					{#if profile.email}
						<Popover.Root>
							<Popover.Trigger
								aria-label="Show email address"
								title={profile.email}
								class="-my-1.5 inline-flex h-8 min-w-5 items-center gap-1.5 rounded-sm transition-colors hover:text-foreground"
							>
								<Mail class="size-3.5 shrink-0" />
								{#if profile.country && date}
									<span class="hidden @xs/meta:inline @md/meta:hidden">Email</span>
									<span class="hidden truncate @md/meta:inline">{profile.email}</span>
								{:else}
									<span class="truncate">{profile.email}</span>
								{/if}
							</Popover.Trigger>
							<Popover.Content
								align="start"
								collisionPadding={16}
								class="w-fit max-w-[calc(100vw-3rem)] px-3 py-2 text-sm wrap-anywhere select-text"
							>
								{profile.email}
							</Popover.Content>
						</Popover.Root>
					{/if}
				</div>
			{/if}
		{:else}
			<div class="flex h-5 items-center"><Skeleton class="h-3 w-24" /></div>
			<div
				class="flex h-lh min-h-[2.125rem] items-center text-[1.7rem] leading-tight min-[390px]:text-3xl sm:text-4xl"
			>
				<Skeleton class="h-7 w-60 max-w-[85%] sm:h-8" />
			</div>
			<div class="flex h-5 items-center gap-4">
				<Skeleton class="h-3 w-16" /><Skeleton class="h-3 w-32" />
			</div>
		{/if}
	</div>
	<div
		class="col-start-2 row-start-1 flex items-center justify-end gap-1.5 sm:col-start-3 sm:gap-2"
	>
		{#if profile}
			<Button
				variant="outline"
				size="icon"
				aria-label="Copy profile link"
				title="Copy profile link"
				onclick={share}
			>
				<Link2 />
			</Button>
			{#if onEdit}
				<Button
					variant="outline"
					size="icon"
					href={isTeam ? '/settings/team' : '/settings/profile#security'}
					aria-label={settings}
					title={settings}
				>
					{#if isTeam}<Settings />{:else}<KeyRound />{/if}
				</Button>
				<Button
					variant="outline"
					aria-label={edit}
					title={edit}
					onclick={onEdit}
					class="max-lg:size-9 max-lg:p-0"
				>
					<Pencil /> <span class="hidden lg:inline">{isTeam ? 'Edit team' : edit}</span>
				</Button>
			{/if}
		{:else}
			<Skeleton class="size-9" />
			{#if onEdit}<Skeleton class="size-9" /><Skeleton class="size-9 lg:w-28" />{/if}
		{/if}
	</div>
</header>
