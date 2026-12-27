<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import Loader2Icon from '@lucide/svelte/icons/loader-2';
	import { userError } from '$lib/utils/errors';
	import { logout } from '$lib/auth';
	import { clearUser } from '$lib/stores/auth';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import { onMount } from 'svelte';

	let busy = $state(false);
	let failure = $state('');

	async function signOut() {
		if (busy) return;
		busy = true;
		try {
			await logout();
		} catch (error) {
			failure = userError(error, 'No confirmation was received from the server.');
			busy = false;
			return;
		}

		// Drop cached account data and keep Back from replaying this action.
		clearUser();
		window.location.replace('/');
	}

	onMount(() => void signOut());
</script>

<PageTitle value={`Sign out - ${$siteContent.brand.browserTitle}`} />

<div
	class="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-5 text-center"
>
	{#if failure}
		<div role="alert" class="space-y-2">
			<h1 class="text-xl font-bold">We couldn't confirm sign-out</h1>
			<p class="text-sm wrap-anywhere text-destructive">{failure}</p>
			<p class="text-sm text-muted-foreground">
				You may still be signed in. Retry before leaving a shared device.
			</p>
		</div>
		<div class="flex flex-wrap justify-center gap-3">
			<Button onclick={signOut} disabled={busy} class="h-11">
				{#if busy}<Loader2Icon
						role="status"
						aria-label="Loading"
						class="size-4 animate-spin"
					/>Signing out...{:else}Retry sign-out{/if}
			</Button>
			<Button
				href="/home"
				data-sveltekit-replacestate
				variant="outline"
				disabled={busy}
				class="h-11"
			>
				Back to home
			</Button>
		</div>
	{:else}
		<Loader2Icon role="status" aria-label="Loading" class="size-4 animate-spin" />
		<p class="text-sm font-medium text-muted-foreground">Signing out...</p>
	{/if}
</div>
