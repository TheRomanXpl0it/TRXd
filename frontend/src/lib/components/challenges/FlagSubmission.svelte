<script lang="ts">
	import { CheckCircle, Flag, AlertCircle } from '@lucide/svelte';
	import { Button } from '@/components/ui/button';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import { toast } from 'svelte-sonner';
	import { submitFlag } from '$lib/challenges';
	import { siteContent } from '$lib/site-content';
	import type { Challenge } from '$lib/types';

	let {
		challenge,
		onSolved,
		onRepeated,
		validationOnly = false,
		submissionsClosed = false
	}: {
		challenge: Pick<Challenge, 'id' | 'solved'>;
		onSolved?: (id: number) => void;
		onRepeated?: () => void;
		validationOnly?: boolean;
		submissionsClosed?: boolean;
	} = $props();

	let locallySolved = $state(false);
	let repeated = $state(false);
	const solved = $derived(!validationOnly && (challenge?.solved || locallySolved));

	let flag = $state('');
	let submittingFlag = $state(false);
	let flagError = $state('');
	const challengeId = $derived(challenge?.id);

	$effect(() => {
		if (challengeId) {
			flag = '';
			flagError = '';
			locallySolved = false;
			repeated = false;
		}
	});

	async function onSubmitFlag(ev: SubmitEvent) {
		ev.preventDefault();
		if (submittingFlag || solved || repeated) return;
		if (submissionsClosed) {
			toast.error('Flag submissions are closed');
			return;
		}
		const id = challengeId;
		if (!id) {
			toast.error('No challenge selected');
			return;
		}
		const value = flag.trim();
		if (!value) return;

		submittingFlag = true;
		flagError = '';
		try {
			const res = await submitFlag(id, value);
			if (res.status === 'Repeated' && !validationOnly) {
				if (id === challengeId) {
					flag = '';
					repeated = true;
				}
				onRepeated?.();
				return;
			}
			if (res.status !== 'Correct') {
				if (id !== challengeId) return;
				flagError =
					res.status === 'Wrong'
						? 'Incorrect flag'
						: 'Submission was not accepted. Please try again.';
				toast.error(flagError);
				return;
			}
			if (validationOnly) {
				if (id === challengeId) toast.success('Valid flag.');
				return;
			}
			if (res.first_blood) {
				toast.success('First blood!');
			} else {
				toast.success('Correct flag!');
			}
			if (id === challengeId) {
				flag = '';
				locallySolved = true;
			}
			onSolved?.(id);
		} catch (e: any) {
			if (id !== challengeId) return;
			flagError = e?.message || 'Flag submission failed';
			toast.error(flagError);
		} finally {
			submittingFlag = false;
		}
	}
</script>

<form
	class="flex w-full items-center gap-2 sm:gap-3"
	class:flex-wrap={validationOnly}
	class:justify-center={solved || repeated || submissionsClosed}
	onsubmit={onSubmitFlag}
>
	{#if repeated}
		<p class="text-sm font-medium text-muted-foreground" role="status">
			Already solved. No additional points awarded.
		</p>
	{:else if solved}
		<div
			class="solve-surface solve-border flex items-center gap-2 rounded-lg border px-4 py-3 sm:px-6"
			role="status"
			aria-live="polite"
		>
			<CheckCircle class="solve-text-strong h-5 w-5" aria-hidden="true" />
			<span class="solve-text-strong font-semibold">Challenge solved!</span>
		</div>
	{:else if submissionsClosed}
		<div
			class="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-4 py-3 text-muted-foreground sm:px-6"
			role="status"
			aria-live="polite"
		>
			<AlertCircle class="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
			<span class="font-semibold">Flag submissions are closed.</span>
		</div>
	{:else}
		<div class="relative min-w-0 flex-1">
			{#if flagError}
				<AlertCircle
					class="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-red-500"
					aria-hidden="true"
				/>
			{:else}
				<Flag
					class="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 opacity-50"
					aria-hidden="true"
				/>
			{/if}
			<Input
				class={`h-11 pl-10 text-base ${flagError ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
				placeholder={$siteContent.challenges.flagPlaceholder || 'TRX{...}'}
				bind:value={flag}
				oninput={() => (flagError = '')}
				aria-invalid={!!flagError}
				readonly={submittingFlag}
				aria-label="Enter flag"
				aria-describedby={flagError ? 'flag-error' : undefined}
			/>
			{#if flagError}
				<p id="flag-error" class="sr-only">{flagError}</p>
			{/if}
		</div>

		<Button
			type="submit"
			class="h-11 shrink-0 px-4 sm:px-8"
			disabled={submittingFlag || !flag.trim()}
			aria-label={validationOnly ? 'Check flag' : 'Submit flag'}
			aria-describedby={validationOnly ? 'flag-check-note' : undefined}
		>
			{#if submittingFlag}
				<Spinner class="mr-2" aria-hidden="true" />
				<span class="hidden sm:inline">{validationOnly ? 'Checking...' : 'Submitting...'}</span>
				<span class="inline sm:hidden">...</span>
				<span class="sr-only">{validationOnly ? 'Checking flag' : 'Submitting flag'}</span>
			{:else}
				{validationOnly ? 'Check flag' : 'Submit'}
			{/if}
		</Button>
		{#if validationOnly}
			<p id="flag-check-note" class="basis-full text-sm text-muted-foreground">
				Checking a flag does not record a solve.
			</p>
		{/if}
	{/if}
</form>
