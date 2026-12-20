<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { Check, KeyRound, Mail, UserRound } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import {
		completeVerifiedRegistration,
		register,
		requestRegistrationVerification
	} from '$lib/auth';
	import { authState, loadUser } from '$lib/stores/auth';
	import { siteContent } from '$lib/site-content';
	import { accountLinks } from '$lib/utils/account-links';
	import {
		clearPendingSignup,
		clearVerificationTokenFromUrl,
		readPendingSignup,
		savePendingSignup
	} from '$lib/registration';
	import EntryPanel from './EntryPanel.svelte';
	import EntryField from './EntryField.svelte';
	import EntrySubmit from './EntrySubmit.svelte';
	import NewPasswordFields from './NewPasswordFields.svelte';

	let { verify = false }: { verify?: boolean } = $props();

	const queryClient = useQueryClient();
	const links = $derived(accountLinks($page.url));
	const needsVerification = $derived(verify || authState.emailVerification);
	let requested = $state(false);
	let fromLink = $state(false);
	let busy = $state(false);
	let registered = $state(false);
	let error = $state('');
	let email = $state('');
	let token = $state('');
	let name = $state('');
	let password = $state('');
	let confirm = $state('');
	let emailInput = $state<HTMLInputElement | null>(null);
	let tokenInput = $state<HTMLInputElement | null>(null);

	const finishing = $derived(verify || requested);
	const requesting = $derived(needsVerification && !finishing);
	const description = $derived(
		requesting
			? "We'll send you a link to verify your email."
			: finishing
				? undefined
				: $siteContent.auth.signUpDescription
	);

	onMount(() => {
		if (!needsVerification) return;
		token = new URL(window.location.href).searchParams.get('token')?.trim() ?? '';
		fromLink = !!token;
		const pending = readPendingSignup();
		requested = !!pending || fromLink;
		email = pending?.email ?? '';
		// Support links from older registration forms that collected the details first.
		name = pending?.name ?? '';
		password = confirm = pending?.password ?? '';
		if (fromLink && name && password.length >= 8) void submit();
	});

	async function changeEmail() {
		clearPendingSignup();
		clearVerificationTokenFromUrl();
		if (verify) {
			await goto(links.signUp);
			return;
		}
		error = token = '';
		fromLink = requested = false;
		await tick();
		emailInput?.focus();
	}

	async function submit() {
		if (busy) return;
		busy = true;
		error = '';
		const address = email.trim();
		try {
			if (!registered && requesting) {
				await requestRegistrationVerification(address);
				savePendingSignup({ email: address });
				email = address;
				requested = true;
				return;
			}

			if (!registered) {
				if (finishing) {
					await completeVerifiedRegistration(token.trim(), name.trim(), password);
					clearPendingSignup();
					clearVerificationTokenFromUrl();
				} else {
					await register(address, password, name.trim());
				}
				registered = true;
				token = password = confirm = '';
				queryClient.clear();
			}

			await loadUser();
			if (!authState.user) {
				toast.success('Account created. Please sign in.');
				await goto(links.signIn);
				return;
			}
			toast.success(finishing ? 'Email verified. Welcome aboard!' : 'Welcome aboard!');
			await goto(
				links.redirect ?? (authState.userMode || authState.user?.team_id ? '/challenges' : '/team')
			);
		} catch (cause) {
			error = registered
				? 'Account created, but your profile could not be loaded. Please retry.'
				: cause instanceof Error && cause.message
					? cause.message
					: 'Could not sign up. Please try again.';
			if (fromLink) fromLink = false;
		} finally {
			busy = false;
		}
	}

	async function onSubmit(event: SubmitEvent) {
		event.preventDefault();
		const focusToken = requesting;
		await submit();
		if (focusToken && finishing) {
			await tick();
			tokenInput?.focus();
		}
	}
</script>

<EntryPanel
	title={finishing ? 'Finish signing up' : 'Create an account'}
	{description}
	dense={!requesting}
>
	{#snippet intro()}
		{#if finishing && !registered}
			<div class="text-sm leading-5 wrap-anywhere text-muted-foreground" role="status">
				{#if fromLink}
					<p class="flex items-center gap-1.5">
						<Check class="size-4 text-teal-600 dark:text-teal-300" />Verification link received
					</p>
				{:else if email}
					<span>Verification email sent to</span>
					<strong class="font-medium text-foreground">{email}</strong>
				{:else}
					<p>Use the token from your email.</p>
				{/if}
				<button
					type="button"
					class="font-semibold text-teal-700 hover:underline dark:text-teal-300"
					disabled={busy}
					onclick={changeEmail}
				>
					{email ? 'Change email' : 'Back to email step'}
				</button>
			</div>
		{/if}
	{/snippet}
	<form onsubmit={onSubmit} oninput={() => (error = '')} aria-busy={busy}>
		<fieldset disabled={busy} class="min-w-0 {requesting ? 'space-y-5' : 'space-y-3'}">
			{#if registered}
				<EntrySubmit label="Retry loading account" busyLabel="Loading account..." {busy} {error} />
			{:else}
				{#if finishing && !fromLink}
					<EntryField
						id="token"
						label="Verification token"
						icon={KeyRound}
						placeholder="Paste token from email"
						autocomplete="one-time-code"
						bind:value={token}
						bind:ref={tokenInput}
					/>
				{/if}
				{#if !requesting}
					<EntryField
						id="name"
						label="Username"
						icon={UserRound}
						placeholder="Choose a username"
						autocomplete="username"
						bind:value={name}
					/>
				{/if}
				{#if !finishing}
					<EntryField
						id="email"
						label="Email"
						type="email"
						icon={Mail}
						placeholder="name@example.com"
						autocomplete="email"
						bind:value={email}
						bind:ref={emailInput}
					/>
				{/if}
				{#if !requesting}
					<NewPasswordFields bind:password bind:confirm />
				{/if}
				<EntrySubmit
					label={requesting
						? 'Send verification email'
						: finishing
							? 'Complete sign up'
							: 'Sign up'}
					busyLabel={requesting ? 'Sending email...' : 'Creating account...'}
					{busy}
					{error}
				/>
				{#if requesting}
					<a href={links.verify} class="block text-center text-sm font-medium hover:underline">
						I already have a token
					</a>
				{/if}
			{/if}
		</fieldset>
	</form>

	{#snippet footer()}
		Already have an account?
		<a href={links.signIn} class="font-semibold text-teal-700 hover:underline dark:text-teal-300"
			>Sign in</a
		>
	{/snippet}
</EntryPanel>
