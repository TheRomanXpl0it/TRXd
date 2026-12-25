<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { MailOpen, Shield, ShieldPlus, Users } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import { authState, loadUser } from '$lib/stores/auth';
	import { createTeam, joinTeam } from '$lib/team';
	import { invalidateResults } from '$lib/utils/challenge-cache';
	import { userError } from '$lib/utils/errors';
	import EntryPanel from '$lib/components/entry/EntryPanel.svelte';
	import EntryField from '$lib/components/entry/EntryField.svelte';
	import EntrySubmit from '$lib/components/entry/EntrySubmit.svelte';
	import NewPasswordFields from '$lib/components/entry/NewPasswordFields.svelte';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import NotFound from '$lib/components/NotFound.svelte';

	let { mode = 'join' }: { mode?: 'join' | 'create' } = $props();

	const choices = [
		{ id: 'join', label: 'Join team', icon: Users },
		{ id: 'create', label: 'Create team', icon: ShieldPlus }
	] as const;
	const creating = $derived(mode === 'create');
	const target = $derived($page.url?.searchParams.get('redirect'));
	const destination = $derived(target?.startsWith('/challenges?') ? target : '/team');
	const query = $derived(
		destination === '/team' ? '' : '?redirect=' + encodeURIComponent(destination)
	);
	const queryClient = useQueryClient();
	let name = $state('');
	let password = $state('');
	let confirm = $state('');
	let error = $state('');
	let busy = $state(false);
	let joined = $state(false);

	$effect(() => {
		if (authState.ready && !authState.userMode && authState.user?.team_id && !busy && !joined) {
			void goto(destination, { replaceState: true });
		}
	});

	async function onSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (busy || authState.userMode || authState.user?.team_id) return;
		error = '';
		if (!joined && !password.trim()) {
			error = 'Enter a team password.';
			return;
		}

		busy = true;
		try {
			if (!joined) {
				const action = creating ? createTeam : joinTeam;
				await action(name.trim(), password);
				joined = true;
				password = confirm = '';
				invalidateResults(queryClient);
			}
			await loadUser(true);
			toast.success(creating ? 'Team created.' : 'You joined the team.');
			await goto(destination, { replaceState: true });
		} catch (cause) {
			error = joined
				? `Team setup succeeded, but your account could not be loaded. ${userError(cause, 'Please retry.')}`
				: userError(
						cause,
						creating
							? 'Could not create your team. Please try again.'
							: 'Could not join this team. Please try again.'
					);
		} finally {
			busy = false;
		}
	}
</script>

{#if authState.userMode}
	<NotFound status={404} />
{:else if !authState.user?.team_id}
	<EntryPanel
		team
		title="Team setup"
		description="Join a team with its password or create your own."
	>
		{#if joined}
			<form class="space-y-4" onsubmit={onSubmit} aria-busy={busy}>
				<EntrySubmit label="Retry loading account" busyLabel="Loading account..." {busy} {error} />
			</form>
		{:else}
			<nav
				aria-label="Team setup"
				class="grid grid-cols-2 gap-1 rounded-xl border border-border/70 bg-muted/70 p-1 dark:bg-background/50"
			>
				{#each choices as choice}
					<a
						href={'/team/' + choice.id + query}
						aria-current={mode === choice.id ? 'page' : undefined}
						aria-disabled={busy || undefined}
						onclick={(event) => {
							if (busy || mode === choice.id) event.preventDefault();
						}}
						class="flex h-10 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-[current=page]:bg-background aria-[current=page]:text-foreground aria-[current=page]:shadow-sm sm:gap-2 sm:text-sm dark:aria-[current=page]:bg-muted"
					>
						<choice.icon
							class="size-4 {mode === choice.id ? 'text-teal-700 dark:text-teal-300' : ''}"
							aria-hidden="true"
						/>
						{choice.label}
					</a>
				{/each}
			</nav>

			<form onsubmit={onSubmit} oninput={() => (error = '')} aria-busy={busy}>
				<fieldset disabled={busy} class="min-w-0 space-y-4">
					<EntryField
						id={creating ? 'reg-name' : 'join-name'}
						label="Team name"
						placeholder={creating ? 'Choose a name' : 'Team name'}
						autocomplete="organization"
						bind:value={name}
					>
						{#snippet leading()}
							{#if name.trim()}
								<GeneratedAvatar seed={name.trim()} size={20} class="-ml-0.5 size-5 rounded-full" />
							{:else}
								<Shield class="size-4" />
							{/if}
						{/snippet}
					</EntryField>
					{#if creating}
						<NewPasswordFields team bind:password bind:confirm />
					{:else}
						<EntryField
							id="join-pass"
							label="Team password"
							type="password"
							placeholder="Team password"
							autocomplete="off"
							bind:value={password}
						/>
					{/if}
					<EntrySubmit
						label={creating ? 'Create team' : 'Join team'}
						busyLabel={creating ? 'Creating team...' : 'Joining team...'}
						{busy}
						{error}
					/>
					{#if !creating}
						<div class="flex min-h-18 items-center gap-3 border-t border-border/70 pt-2">
							<MailOpen
								class="size-5 shrink-0 text-teal-700 dark:text-teal-300"
								aria-hidden="true"
							/>
							<div class="space-y-1">
								<p class="text-sm font-semibold">Have an invite link?</p>
								<p class="text-xs leading-relaxed text-muted-foreground">
									Open it to join without a team password.
								</p>
							</div>
						</div>
					{/if}
				</fieldset>
			</form>
		{/if}
	</EntryPanel>
{/if}
