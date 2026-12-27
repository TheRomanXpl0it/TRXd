<script lang="ts">
	import { isAuthor } from '$lib/utils/roles';
	import { Activity, CirclePlus, ShieldCheck } from '@lucide/svelte';
	import { authState } from '$lib/stores/auth';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import { Button } from '$lib/components/ui/button';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import SettingsHeader from '$lib/components/settings/SettingsHeader.svelte';
	import SettingsPreview from '$lib/components/settings/SettingsPreview.svelte';
	import SettingsPanel from '$lib/components/settings/SettingsPanel.svelte';
	import DashboardStats from '$lib/components/admin/DashboardStats.svelte';

	const user = $derived(authState.user);
	let stats = $state<DashboardStats>();
	let loading = $state(true);
</script>

<PageTitle value={`Admin dashboard | ${$siteContent.brand.adminTitleSuffix}`} />

{#if authState.ready && user && isAuthor(user.role)}
	<div class="mx-auto max-w-5xl space-y-4 sm:space-y-5">
		<SettingsHeader title="Dashboard" refresh={() => stats?.refresh()} {loading} />
		<SettingsPreview title={user.name} loading={false}>
			{#snippet avatar()}
				<GeneratedAvatar
					seed={user.name}
					size={56}
					class="size-12 shrink-0 ring-1 ring-border ring-offset-2 ring-offset-card sm:size-14"
				/>
			{/snippet}
			<ShieldCheck class="size-3.5 shrink-0" aria-hidden="true" />
			<span>{user.role}</span>
			<span aria-hidden="true">·</span>
			<span class="truncate">{authState.userMode ? 'Solo' : 'Team mode'}</span>
			{#snippet actions()}
				<Button href="/admin/challenges/create" class="rounded-lg">
					<CirclePlus aria-hidden="true" />Create challenge
				</Button>
			{/snippet}
		</SettingsPreview>
		<SettingsPanel title="Competition activity" icon={Activity}>
			<DashboardStats bind:this={stats} bind:loading />
		</SettingsPanel>
	</div>
{/if}
