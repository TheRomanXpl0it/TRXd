<script lang="ts">
	import { ShieldPlus, Users } from '@lucide/svelte';
	import { authState } from '$lib/stores/auth';
	import { Button } from '$lib/components/ui/button';
	import ProfileSettings from '$lib/components/settings/ProfileSettings.svelte';
	import NotFound from '$lib/components/NotFound.svelte';
</script>

{#if authState.userMode}
	<NotFound status={404} />
{:else if authState.user?.team_id}
	{#key authState.user.team_id}
		<ProfileSettings team />
	{/key}
{:else}
	<section
		class="flex flex-col items-center rounded-xl border bg-card px-4 py-10 text-center shadow-sm sm:py-14"
	>
		<Users class="mb-4 size-8 text-teal-700 dark:text-teal-400" aria-hidden="true" />
		<h2 class="text-xl font-bold tracking-tight">Find your team</h2>
		<p class="mt-1 text-sm text-muted-foreground">
			Join an existing team or start one and invite your teammates.
		</p>
		<div class="mt-5 grid w-full max-w-70 gap-2 min-[365px]:grid-cols-2">
			<Button href="/team/join"><Users aria-hidden="true" /> Join team</Button>
			<Button href="/team/create" variant="outline"
				><ShieldPlus aria-hidden="true" /> Create team</Button
			>
		</div>
	</section>
{/if}
