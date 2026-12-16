<script lang="ts">
	import { page } from '$app/stores';
	import { ArrowLeft } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { siteContent } from '$lib/site-content';
	import { accountLinks } from '$lib/utils/account-links';
	import EntryPanel from '$lib/components/entry/EntryPanel.svelte';

	const links = $derived(accountLinks($page.url));
</script>

<svelte:head>
	<title>Forgot password - {$siteContent.brand.browserTitle}</title>
</svelte:head>

<EntryPanel
	title="Forgot your password?"
	description="Automatic password recovery is not available yet."
>
	<p class="text-sm leading-relaxed">
		Use the email address tied to your account and contact the event organizer or platform
		administrator to reset your password.
	</p>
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
