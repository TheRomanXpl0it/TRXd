<script lang="ts">
	import { page } from '$app/stores';
	import { ArrowLeft, Copy, Mail, MessageCircle } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import { accountLinks } from '$lib/utils/account-links';
	import { copyToClipboard } from '$lib/utils/clipboard';
	import EntryPanel from '$lib/components/entry/EntryPanel.svelte';

	const links = $derived(accountLinks($page.url));
	const email = $derived($siteContent.auth.supportEmail);
	const discord = $derived($siteContent.brand.discordUrl.trim());
	const request = $derived(
		'Hello, I need help recovering my ' +
			$siteContent.brand.shortName +
			' account. How can I verify ownership?'
	);
	let feedback = $state('');

	async function copyRequest() {
		try {
			await copyToClipboard(request);
			feedback = 'Request copied. Send it privately to an event organizer.';
		} catch {
			feedback = request;
		}
	}
</script>

<PageTitle value={`Forgot password - ${$siteContent.brand.browserTitle}`} />

<EntryPanel
	title="Forgot your password?"
	description="Automatic password recovery is not available yet."
>
	<p class="text-sm leading-relaxed">
		Use the email address tied to your account and contact the event organizer or platform
		administrator to reset your password. Never send your password.
	</p>
	{#if /^[^\s@?#&%]+@[^\s@?#&%]+\.[^\s@?#&%]+$/.test(email)}
		<Button
			variant="outline"
			class="h-auto min-h-11 w-full rounded-lg whitespace-normal"
			href={'mailto:' + email + '?subject=Account%20recovery&body=' + encodeURIComponent(request)}
		>
			<Mail aria-hidden="true" /><span class="min-w-0 wrap-anywhere">{email}</span>
		</Button>
	{:else if discord.startsWith('https://')}
		<Button
			variant="outline"
			class="h-11 w-full rounded-lg"
			href={discord}
			target="_blank"
			rel="noopener noreferrer"
		>
			<MessageCircle aria-hidden="true" />Open event Discord
		</Button>
	{:else}
		<Button variant="outline" class="h-11 w-full rounded-lg" onclick={copyRequest}>
			<Copy aria-hidden="true" />Copy support request
		</Button>
		{#if feedback}<p role="status" class="text-sm wrap-anywhere">{feedback}</p>{/if}
	{/if}
	<Button href={links.signIn} class="h-11 w-full rounded-lg font-bold">
		<ArrowLeft class="size-4" />Back to sign in
	</Button>
	{#snippet footer()}
		New here?
		<a href={links.signUp} class="font-semibold text-teal-700 hover:underline dark:text-teal-300"
			>Create account</a
		>
	{/snippet}
</EntryPanel>
