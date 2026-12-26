<script lang="ts">
	import { Check, Eye, EyeOff, LockKeyhole } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { Input } from '$lib/components/ui/input';

	let {
		id,
		name = id,
		label,
		icon: Icon = LockKeyhole,
		type = 'text',
		placeholder = '',
		autocomplete,
		value = $bindable(''),
		ref = $bindable<HTMLInputElement | null>(null),
		minlength,
		match,
		aside,
		leading
	}: {
		id: string;
		name?: string;
		label: string;
		icon?: typeof LockKeyhole;
		type?: 'email' | 'text' | 'password';
		placeholder?: string;
		autocomplete: HTMLInputAttributes['autocomplete'];
		value: string;
		ref?: HTMLInputElement | null;
		minlength?: number;
		match?: string;
		aside?: Snippet;
		leading?: Snippet;
	} = $props();

	const labelId = $props.id();
	let visible = $state(false);
	let touched = $state(false);
	const secret = $derived(type === 'password');
	const toggleText = $derived(
		(visible ? 'Hide ' : 'Show ') + (match === undefined ? label.toLowerCase() : 'confirmation')
	);
	const problem = $derived.by(() => {
		if (!value) return '';
		if (type === 'text' && !value.trim()) return 'Enter a ' + label.toLowerCase() + '.';
		if (minlength && value.length < minlength) return 'Use at least ' + minlength + ' characters.';
		if (match !== undefined && value !== match) return 'Passwords do not match.';
		return '';
	});
	const invalid = $derived(touched && !!problem);
	$effect(() => {
		ref?.setCustomValidity(problem);
	});
</script>

<div class="min-w-0 space-y-2">
	<div class="flex min-h-5 flex-wrap items-center justify-between gap-x-2 gap-y-1">
		<!-- The native label handles focus. Only suppress repeated mouse selection. -->
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<label
			id="bits-{labelId}"
			for={id}
			data-slot="label"
			data-label-root=""
			class="flex items-center gap-2 text-sm font-semibold select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50"
			onmousedown={(event) => {
				if (event.detail > 1) event.preventDefault();
			}}>{label}</label
		>
		{@render aside?.()}
		{#if minlength}
			<span
				id={id + '-hint'}
				class="inline-flex items-center gap-1 text-xs {value.length >= minlength
					? 'text-teal-700 dark:text-teal-300'
					: 'text-muted-foreground'}"
			>
				{#if value.length >= minlength}<Check class="size-3.5" aria-hidden="true" />{/if}
				{minlength}+ characters
			</span>
		{/if}
		{#if match !== undefined && value && value === match}
			<span class="inline-flex items-center gap-1 text-xs text-teal-700 dark:text-teal-300">
				<Check class="size-3.5" aria-hidden="true" />Matches
			</span>
		{/if}
	</div>
	<div class="group relative">
		<div
			aria-hidden="true"
			class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted-foreground transition-colors group-focus-within:text-teal-700 dark:group-focus-within:text-teal-300"
		>
			{#if leading}
				{@render leading()}
			{:else}
				<Icon class="size-4" />
			{/if}
		</div>
		<Input
			{id}
			{name}
			bind:ref
			bind:value
			type={secret && visible ? 'text' : type}
			{autocomplete}
			{placeholder}
			{minlength}
			required
			spellcheck={false}
			autocapitalize="none"
			aria-invalid={invalid || undefined}
			aria-describedby={invalid ? id + '-error' : minlength ? id + '-hint' : undefined}
			onblur={() => (touched = true)}
			oninvalid={() => (touched = true)}
			class="h-11 rounded-lg bg-background/70 pl-10 focus-visible:border-teal-600 focus-visible:ring-teal-600/20 dark:bg-black/25 dark:focus-visible:border-teal-400 dark:focus-visible:ring-teal-400/15 {secret
				? 'pr-11'
				: ''}"
		/>
		{#if secret}
			<button
				type="button"
				class="absolute inset-y-0 right-0 grid size-11 place-items-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
				aria-controls={id}
				aria-label={toggleText}
				title={toggleText}
				onmousedown={(event) => event.preventDefault()}
				onclick={() => (visible = !visible)}
			>
				{#if visible}<EyeOff class="size-4" />{:else}<Eye class="size-4" />{/if}
			</button>
		{/if}
	</div>
	{#if invalid}
		<p id={id + '-error'} class="text-xs text-destructive" role="alert">{problem}</p>
	{/if}
</div>
