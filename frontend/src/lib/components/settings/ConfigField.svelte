<script lang="ts">
	import { Clock3, Eye, EyeOff, Hash, Link2, LockKeyhole, Mail, Type } from '@lucide/svelte';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import SettingsToggle from './SettingsToggle.svelte';
	import { settingsControl as control } from './styles';
	import DateTimePicker from '$lib/components/ui/date-time-picker.svelte';
	import { hasChanged, isNumeric, type ConfigField } from '$lib/utils/config-form';

	let {
		field,
		onchange
	}: {
		field: ConfigField;
		onchange: (value: string, badInput?: boolean) => void;
	} = $props();

	let visible = $state(false);
	const id = $derived(field.key);
	const type = $derived(field.type);
	const numeric = $derived(isNumeric(type));
	const instanceLimit = $derived(id === 'max-instances' && type === 'int');
	const remote = $derived(type === 'url' || type === 'remote');
	const inputType = $derived.by(() => {
		if (field.secret && !visible) return 'password';
		if (type === 'url' || type === 'email') return type;
		return numeric ? 'number' : 'text';
	});
	const Icon = $derived.by(() => {
		if (field.secret) return LockKeyhole;
		if (type === 'duration') return Clock3;
		if (type === 'email') return Mail;
		if (remote) return Link2;
		return numeric ? Hash : Type;
	});
	const error = $derived(field.problem || field.saveError);
	const describedBy = $derived(
		[field.description && id + '-description', error && id + '-error'].filter(Boolean).join(' ') ||
			undefined
	);
</script>

<div
	class="row-span-2 grid min-w-0 grid-rows-subgrid gap-y-2 {type === 'text' ? 'md:col-span-2' : ''}"
>
	<div class="flex min-h-5 flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
		<Label id={id + '-label'} for={id} class="min-w-0 leading-5 font-semibold wrap-anywhere">
			{field.name}
		</Label>
		{#if field.name !== id}
			<code class="min-w-0 text-[11px] wrap-anywhere text-muted-foreground" title="{id} ({type})"
				>{id}</code
			>
		{/if}
	</div>

	<div class="min-w-0 space-y-2">
		{#if type === 'bool'}
			<SettingsToggle
				{id}
				labelledBy={id + '-label'}
				{describedBy}
				checked={field.value === 'true'}
				onchange={(value) => onchange(String(value))}
			/>
		{:else if type === 'date'}
			<DateTimePicker
				{id}
				label={field.name}
				bind:value={() => field.value, onchange}
				invalid={!!error}
				aria-describedby={describedBy}
				class="{control} h-11"
			/>
		{:else if type === 'text' && !field.secret}
			<Textarea
				{id}
				value={field.value}
				oninput={(event) => onchange(event.currentTarget.value)}
				rows={8}
				spellcheck={false}
				class="{control} max-h-96 min-h-40 resize-y py-3 font-mono"
				aria-invalid={!!error}
				aria-describedby={describedBy}
			/>
		{:else}
			<div class="group relative">
				<Icon
					aria-hidden="true"
					class="pointer-events-none absolute top-3.5 left-3.5 size-4 text-muted-foreground group-focus-within:text-teal-700 dark:group-focus-within:text-teal-300"
				/>
				<Input
					{id}
					type={inputType}
					autocomplete={field.secret ? 'new-password' : 'off'}
					autocapitalize="none"
					spellcheck={false}
					value={field.value}
					oninput={({ currentTarget: input }) =>
						onchange(input.value, input.validity.badInput || input.validity.typeMismatch)}
					min={type === 'port' ? 1 : numeric && !instanceLimit ? 0 : undefined}
					max={type === 'port' ? 65535 : undefined}
					step={type === 'float' ? 'any' : numeric ? 1 : undefined}
					inputmode={type === 'float'
						? 'decimal'
						: numeric
							? 'numeric'
							: remote
								? 'url'
								: undefined}
					class="{control} h-11 pl-10 {field.secret ? 'pr-11' : instanceLimit ? 'pr-24' : ''}"
					aria-invalid={!!error}
					aria-describedby={describedBy}
				/>
				{#if instanceLimit}
					<button
						type="button"
						class="absolute top-1 right-1 h-9 rounded-md px-2 text-xs font-semibold hover:bg-muted aria-pressed:bg-muted"
						aria-pressed={Number(field.value) < 0 && !error}
						onclick={() => onchange('-1')}>Unlimited</button
					>
				{:else if field.secret}
					<button
						type="button"
						class="absolute inset-y-0 right-0 grid size-11 place-items-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
						aria-controls={id}
						aria-label={(visible ? 'Hide ' : 'Show ') + field.name}
						onmousedown={(event) => event.preventDefault()}
						onclick={() => (visible = !visible)}
					>
						{#if visible}<EyeOff class="size-4" />{:else}<Eye class="size-4" />{/if}
					</button>
				{/if}
			</div>
		{/if}
		{#if error}
			<p id={id + '-error'} class="text-xs wrap-anywhere text-destructive" role="alert">{error}</p>
		{/if}
		{#if field.description}
			<p
				id={id + '-description'}
				class="text-xs leading-relaxed wrap-anywhere text-muted-foreground"
			>
				{field.description}
			</p>
		{/if}
		{#if id === 'user-mode' && hasChanged(field)}
			<p class="text-xs font-medium" role="status">Saving this change restarts the server.</p>
		{/if}
	</div>
</div>
