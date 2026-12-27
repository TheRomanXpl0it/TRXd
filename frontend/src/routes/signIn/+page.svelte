<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { Mail } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import { login } from '$lib/auth';
	import { authState, loadUser } from '$lib/stores/auth';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import { accountLinks } from '$lib/utils/account-links';
	import { userError } from '$lib/utils/errors';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Label } from '$lib/components/ui/label';
	import EntryPanel from '$lib/components/entry/EntryPanel.svelte';
	import EntryField from '$lib/components/entry/EntryField.svelte';
	import EntrySubmit from '$lib/components/entry/EntrySubmit.svelte';

	const queryClient = useQueryClient();
	const links = $derived(accountLinks($page.url));
	const emailKey = 'trxd_remember_email';

	let email = $state('');
	let password = $state('');
	let remember = $state(false);
	let busy = $state(false);
	let signedIn = $state(false);
	let error = $state('');

	onMount(() => {
		try {
			const saved = localStorage.getItem(emailKey);
			if (saved) {
				email = saved;
				remember = true;
			}
		} catch {
			// The form also works when the browser blocks storage.
		}
	});

	function rememberEmail(address: string) {
		try {
			if (remember) localStorage.setItem(emailKey, address);
			else localStorage.removeItem(emailKey);
		} catch {
			// An optional preference should never interrupt navigation.
		}
	}

	async function onSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;

		error = '';
		busy = true;
		const address = email.trim();
		const fallback = 'Could not sign in. Please try again.';
		try {
			if (!signedIn) {
				const result = await login(address, password);
				if (result !== 'OK') throw new Error(fallback);
				signedIn = true;
				password = '';
				queryClient.clear();
				rememberEmail(address);
			}

			await loadUser();
			if (!authState.user) {
				signedIn = false;
				throw new Error('Your session is unavailable. Please sign in again.');
			}
			toast.success('Welcome back!');
			await goto(
				links.redirect ?? (authState.userMode || authState.user?.team_id ? '/challenges' : '/team')
			);
		} catch (cause) {
			error = signedIn
				? `Sign-in succeeded, but your account could not be loaded. ${userError(cause, 'Please retry.')}`
				: userError(cause, fallback);
		} finally {
			busy = false;
		}
	}
</script>

<PageTitle value={`Sign in - ${$siteContent.brand.browserTitle}`} />

<EntryPanel title="Welcome back" description={`Sign in to ${$siteContent.brand.shortName}.`}>
	<form onsubmit={onSubmit} oninput={() => (error = '')} aria-busy={busy}>
		<fieldset disabled={busy} class="min-w-0 space-y-5">
			{#if signedIn}
				<EntrySubmit label="Retry loading account" busyLabel="Loading account..." {busy} {error} />
			{:else}
				<EntryField
					id="email"
					label="Email"
					type="email"
					icon={Mail}
					autocomplete="username"
					placeholder="name@example.com"
					bind:value={email}
				/>
				<EntryField
					id="password"
					label="Password"
					type="password"
					autocomplete="current-password"
					placeholder="Your password"
					bind:value={password}
				>
					{#snippet aside()}
						{#if authState.emailVerification || $siteContent.auth.supportEmail || $siteContent.brand.discordUrl}
							<a
								href={links.forgot}
								class="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
							>
								Forgot password?
							</a>
						{/if}
					{/snippet}
				</EntryField>
				<div class="flex items-center gap-2.5">
					<Checkbox id="remember" bind:checked={remember} disabled={busy} />
					<Label
						for="remember"
						class="cursor-pointer text-sm font-normal text-muted-foreground hover:text-foreground"
					>
						Remember my email
					</Label>
				</div>
				<EntrySubmit label="Sign in" busyLabel="Signing in..." {busy} {error} />
			{/if}
		</fieldset>
	</form>

	{#snippet footer()}
		New here?
		<a href={links.signUp} class="font-semibold text-teal-700 hover:underline dark:text-teal-300"
			>Create an account</a
		>
	{/snippet}
</EntryPanel>
