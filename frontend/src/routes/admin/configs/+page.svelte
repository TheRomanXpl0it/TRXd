<script lang="ts">
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { getConfigs, updateConfigs } from '$lib/config';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { Button } from '$lib/components/ui/button';
	import { Label } from '$lib/components/ui/label';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Input } from '$lib/components/ui/input';
	import { Textarea } from '$lib/components/ui/textarea';
	import DateTimePicker from '$lib/components/ui/date-time-picker.svelte';
	import { authState, loadUser } from '$lib/stores/auth';
	import { siteContent } from '$lib/site-content';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import { showSuccess, showError } from '$lib/utils/toast';
	import * as Card from '$lib/components/ui/card';
	import { Eye, EyeOff, RefreshCw } from '@lucide/svelte';

	const queryClient = useQueryClient();

	type ConfigType =
		| 'bool'
		| 'int'
		| 'float'
		| 'string'
		| 'text'
		| 'date'
		| 'url'
		| 'port'
		| 'duration'
		| (string & {});

	interface Config {
		key: string;
		type?: ConfigType | null;
		value?: string | number | boolean | null;
		description?: string;
		category?: string | null;
		name?: string | null;
		secret?: boolean | null;
		[key: string]: unknown;
	}

	interface ConfigGroup {
		key: string;
		label: string;
		configs: Config[];
	}

	type FormValue = string | boolean;

	let loading = $state(true);
	let error = $state<string | null>(null);

	let configs = $state<Config[]>([]);
	let form = $state<Record<string, FormValue>>({});
	let initialValues = $state<Record<string, string>>({});
	let visibleSecrets = $state<Record<string, boolean>>({});
	let activeTab = $state('');
	let fetchedOnce = $state(false);

	let saving = $state(false);

	const isReady = $derived(authState.ready);
	const isAdmin = $derived(authState.user?.role === 'Admin');
	const groupedConfigs = $derived.by(() => groupConfigs(configs));

	const hasChanges = $derived(
		configs.some((config) => {
			const key = config.key;
			return toConfigValue(config, form[key]) !== (initialValues[key] ?? '');
		})
	);

	const hasInvalidValues = $derived(
		configs.some((config) => isInvalidFormValue(config, form[config.key]))
	);

	function normalizeType(type: Config['type']): ConfigType {
		if (type === 'float64') return 'float';
		if (
			type === 'bool' ||
			type === 'int' ||
			type === 'float' ||
			type === 'string' ||
			type === 'text' ||
			type === 'date' ||
			type === 'url' ||
			type === 'port' ||
			type === 'duration'
		) {
			return type;
		}
		return 'string';
	}

	function getCategoryLabel(category: Config['category']): string {
		const value = String(category ?? '').trim();
		if (!value) return 'General';
		const words = value.split(/[-_\s]+/).filter(Boolean);
		if (words.length === 0) return 'General';
		const str = words.join(' ').toLowerCase();
		return str.charAt(0).toUpperCase() + str.slice(1);
	}

	function getCategoryKey(category: Config['category']): string {
		const value = String(category ?? '')
			.trim()
			.toLowerCase();
		if (!value) return 'general';
		return value.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'general';
	}

	function getDisplayName(config: Config): string {
		const name = String(config.name ?? '').trim();
		return name || config.key;
	}

	function groupConfigs(list: Config[]): ConfigGroup[] {
		const groups = new Map<string, ConfigGroup>();

		for (const config of list) {
			const key = getCategoryKey(config.category);
			const label = getCategoryLabel(config.category);
			const group = groups.get(key);

			if (group) {
				group.configs.push(config);
				continue;
			}

			groups.set(key, {
				key,
				label,
				configs: [config]
			});
		}

		return [...groups.values()];
	}

	function toDateTimeInputValue(raw: unknown): string {
		const value = String(raw ?? '').trim();
		if (!value) return '';

		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return '';

		const year = String(date.getFullYear());
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const day = String(date.getDate()).padStart(2, '0');
		const hours = String(date.getHours()).padStart(2, '0');
		const minutes = String(date.getMinutes()).padStart(2, '0');

		return `${year}-${month}-${day}T${hours}:${minutes}`;
	}

	function fromDateTimeInputValue(formValue: FormValue | undefined): string {
		const value = String(formValue ?? '').trim();
		if (!value) return '';

		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return '';

		return date.toISOString();
	}

	function toFormValue(config: Config): FormValue {
		const t = normalizeType(config.type);
		const raw = config.value;
		if (t === 'bool') return String(raw) === 'true';
		if (t === 'date') return toDateTimeInputValue(raw);
		return raw != null ? String(raw) : '';
	}

	function toConfigValue(config: Config, formValue: FormValue | undefined): string {
		const t = normalizeType(config.type);
		if (t === 'bool') return formValue ? 'true' : 'false';
		if (t === 'date') return fromDateTimeInputValue(formValue);
		if (t === 'int' || t === 'port' || t === 'duration') {
			const value = String(formValue ?? '').trim();
			if (!value) return '';
			const n = Number(value);
			return Number.isFinite(n) ? String(Math.trunc(n)) : '';
		}
		if (t === 'float') {
			const value = String(formValue ?? '').trim();
			if (!value) return '';
			const n = Number(value);
			return Number.isFinite(n) ? String(n) : '';
		}
		return String(formValue ?? '');
	}

	function isNumericType(type: ConfigType): boolean {
		return type === 'int' || type === 'float' || type === 'port' || type === 'duration';
	}

	function isInvalidFormValue(config: Config, formValue: FormValue | undefined): boolean {
		const t = normalizeType(config.type);
		if (t === 'bool') return false;

		const value = String(formValue ?? '').trim();
		if (!value) return false;

		if (t === 'date') {
			return Number.isNaN(new Date(value).getTime());
		}

		if (isNumericType(t)) {
			const number = Number(value);
			if (!Number.isFinite(number)) return true;
			if (t !== 'float' && !Number.isInteger(number)) return true;
			if (t === 'port' && (number < 1 || number > 65535)) return true;
		}

		return false;
	}

	function getInputType(
		config: Config,
		secretVisible = false
	): 'text' | 'number' | 'url' | 'password' {
		const t = normalizeType(config.type);
		if (config.secret && !secretVisible) return 'password';
		if (t === 'url') return 'url';
		if (isNumericType(t)) return 'number';
		return 'text';
	}

	function getStep(config: Config): string | undefined {
		const t = normalizeType(config.type);
		if (t === 'float') return 'any';
		if (t === 'int' || t === 'port' || t === 'duration') return '1';
		return undefined;
	}

	function getMin(config: Config): number | undefined {
		const t = normalizeType(config.type);
		if (t === 'port') return 1;
		if (t === 'int' || t === 'duration' || t === 'float') return 0;
		return undefined;
	}

	function getInputMode(config: Config): 'text' | 'numeric' | 'decimal' | 'url' {
		const t = normalizeType(config.type);
		if (t === 'float') return 'decimal';
		if (t === 'int' || t === 'port' || t === 'duration') return 'numeric';
		if (t === 'url') return 'url';
		return 'text';
	}

	function getValidationMessage(config: Config): string {
		const t = normalizeType(config.type);
		if (t === 'date') return 'Enter a valid date and time.';
		if (t === 'port') return 'Enter a valid port between 1 and 65535.';
		if (t === 'float') return 'Enter a valid number.';
		if (t === 'int' || t === 'duration') return 'Enter a whole number.';
		return 'Invalid value.';
	}

	async function loadConfigs() {
		if (!isAdmin) return;
		loading = true;
		error = null;
		try {
			const res = await getConfigs();
			const list = Array.isArray(res) ? (res as Config[]) : [];
			configs = list;
			const nextForm: Record<string, FormValue> = {};
			const nextInitial: Record<string, string> = {};
			for (const c of list) {
				if (!c || typeof c !== 'object') continue;
				const formVal = toFormValue(c);
				nextForm[c.key] = formVal;
				nextInitial[c.key] = toConfigValue(c, formVal);
			}
			form = nextForm;
			initialValues = nextInitial;
		} catch (e: any) {
			error = e?.message ?? 'Failed to load configs';
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		if (!isReady) return;
		if (!isAdmin) {
			loading = false;
			return;
		}
		if (fetchedOnce) return;
		fetchedOnce = true;
		loadConfigs();
	});

	$effect(() => {
		if (!groupedConfigs.length) {
			activeTab = '';
			return;
		}

		if (!groupedConfigs.some((group) => group.key === activeTab)) {
			activeTab = groupedConfigs[0].key;
		}
	});

	async function save() {
		if (saving || !hasChanges || hasInvalidValues) return;
		saving = true;
		try {
			const changes: Config[] = [];
			for (const config of configs) {
				const key = config.key;
				const value = toConfigValue(config, form[key]);
				if (value !== (initialValues[key] ?? '')) {
					changes.push({ ...config, value });
				}
			}
			const results = await Promise.allSettled(changes.map((change) => updateConfigs(change)));
			const failures: any[] = [];
			results.forEach((result, idx) => {
				if (result.status === 'fulfilled') {
					const saved = changes[idx];
					initialValues[saved.key] = String(saved.value ?? '');
					if (saved.key === 'chall-fixed-order') {
						queryClient.removeQueries({ queryKey: ['challenges'], type: 'inactive' });
					}
				} else {
					failures.push(result.reason);
				}
			});
			if (failures.length > 0) {
				showError(failures[0], 'Failed to save configuration.');
				if (failures.length < changes.length) {
					loadUser(true).catch(() => {});
				}
				return;
			}
			showSuccess('Configuration updated successfully.');
			loadUser(true).catch(() => {});
			await loadConfigs(); // Reload to sync state
		} catch (e: any) {
			showError(e, 'Failed to save configuration.');
		} finally {
			saving = false;
		}
	}
</script>

<svelte:head>
	<title>Configuration | {$siteContent.brand.adminTitleSuffix}</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">Configuration</h1>
			<p class="mt-1 text-muted-foreground">Manage global platform settings</p>
		</div>
		<div class="flex items-center gap-2">
			<Button
				variant="outline"
				size="sm"
				onclick={loadConfigs}
				disabled={loading || saving || !isAdmin}
			>
				<RefreshCw class="mr-2 h-4 w-4 {loading ? 'animate-spin' : ''}" />
				Refresh
			</Button>
			<Button size="sm" onclick={save} disabled={saving || !hasChanges || hasInvalidValues}>
				{#if saving}
					<Spinner class="mr-2 h-4 w-4" />
					Saving...
				{:else}
					Save changes
				{/if}
			</Button>
		</div>
	</div>

	{#if loading && !configs.length}
		<div role="status" aria-label="Loading configuration" class="space-y-6">
			<div class="mx-auto flex h-10 w-fit max-w-full gap-1 overflow-hidden rounded-lg bg-muted p-1">
				{#each Array(4) as _}
					<div class="flex h-8 min-w-0 items-center px-2 sm:px-5">
						<Skeleton class="h-3 w-20 max-w-full bg-background/80" />
					</div>
				{/each}
			</div>
			<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
				{#each Array(6) as _}
					<Card.Root class="min-w-0 gap-4 p-5">
						<div class="flex items-start justify-between gap-3">
							<div class="min-w-0 flex-1 space-y-2 pt-1">
								<Skeleton class="h-3.5 w-3/4" />
								<Skeleton class="h-2.5 w-1/2" />
							</div>
							<Skeleton class="h-5 w-12" />
						</div>
						<Skeleton class="h-3 w-11/12" />
						<Skeleton class="h-9" />
					</Card.Root>
				{/each}
			</div>
		</div>
	{:else if isReady && !isAdmin}
		<div class="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
			<p class="font-semibold">Access denied</p>
			<p class="text-sm">Administrator access is required to edit configuration.</p>
		</div>
	{:else if error}
		<div class="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
			<p class="font-semibold">Error loading configuration</p>
			<p class="text-sm">{error}</p>
		</div>
	{:else if groupedConfigs.length === 0}
		<div class="rounded-lg border p-6">
			<p class="font-semibold">No configuration entries found</p>
			<p class="mt-1 text-sm text-muted-foreground">
				The server did not return any editable settings.
			</p>
		</div>
	{:else}
		<div class="content-reveal space-y-6 pb-20">
			<div
				role="group"
				aria-label="Configuration categories"
				class="mx-auto flex h-10 w-fit max-w-full snap-x gap-1 overflow-x-auto rounded-lg bg-muted p-1 text-muted-foreground [scrollbar-width:none]"
			>
				{#each groupedConfigs as group}
					<button
						class="inline-flex shrink-0 snap-center items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap ring-offset-background transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none sm:gap-2 sm:px-5 sm:text-sm {activeTab ===
						group.key
							? 'bg-background text-foreground shadow-sm'
							: 'hover:bg-background/50 hover:text-foreground'}"
						aria-pressed={activeTab === group.key}
						onclick={() => (activeTab = group.key)}
						type="button"
					>
						{group.label}
						<span class="text-xs text-muted-foreground">{group.configs.length}</span>
					</button>
				{/each}
			</div>

			{#each groupedConfigs as group (group.key)}
				{#if activeTab === group.key}
					<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
						{#each group.configs as c (c.key)}
							{@const normalizedType = normalizeType(c.type)}
							{@const invalid = isInvalidFormValue(c, form[c.key])}
							<Card.Root
								class="flex min-w-0 flex-col gap-4 p-5 {normalizedType === 'text'
									? 'md:col-span-2 xl:col-span-3'
									: ''}"
							>
								<div class="flex items-start justify-between gap-3">
									<div class="min-w-0 flex-1">
										<Label
											for={normalizedType === 'bool' || normalizedType === 'date'
												? undefined
												: c.key}
											class="block text-sm font-bold wrap-anywhere">{getDisplayName(c)}</Label
										>
										<p class="mt-1 font-mono text-[11px] text-muted-foreground">{c.key}</p>
										{#if c.description}
											<p class="mt-2 text-xs leading-relaxed text-muted-foreground">
												{c.description}
											</p>
										{/if}
									</div>
									<div class="flex shrink-0 items-center gap-2">
										<div
											class="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary uppercase"
										>
											{normalizedType}
										</div>
										{#if c.secret}
											<div
												class="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground uppercase"
											>
												secret
											</div>
										{/if}
									</div>
								</div>

								<div class="mt-auto space-y-2 pt-2">
									{#if normalizedType === 'bool'}
										<div class="flex items-center gap-3">
											<Checkbox
												checked={form[c.key] === true}
												onCheckedChange={(value) => {
													form[c.key] = !!value;
												}}
												id={c.key}
											/>
											<Label for={c.key} class="cursor-pointer text-sm">
												{form[c.key] ? 'Enabled' : 'Disabled'}
											</Label>
										</div>
									{:else if normalizedType === 'date'}
										<DateTimePicker
											id={c.key}
											bind:value={form[c.key]}
											{invalid}
											class="h-9"
											placeholder="Select date and time"
										/>
										{#if invalid}
											<p class="text-xs text-destructive">{getValidationMessage(c)}</p>
										{/if}
									{:else if normalizedType === 'text'}
										<Textarea
											id={c.key}
											value={String(form[c.key] ?? '')}
											oninput={(event) => (form[c.key] = event.currentTarget.value)}
											rows={8}
											class="min-h-40 resize-y font-mono"
											placeholder="Value"
											aria-invalid={invalid}
										/>
									{:else}
										<div class="relative">
											<Input
												id={c.key}
												type={getInputType(c, visibleSecrets[c.key])}
												bind:value={form[c.key]}
												class={c.secret ? 'h-9 pr-10' : 'h-9'}
												min={getMin(c)}
												step={getStep(c)}
												inputmode={getInputMode(c)}
												placeholder="Value"
												aria-invalid={invalid}
											/>
											{#if c.secret}
												<button
													type="button"
													class="absolute top-0 right-0 inline-flex h-9 w-9 items-center justify-center text-muted-foreground hover:text-foreground"
													aria-label={`${visibleSecrets[c.key] ? 'Hide' : 'Show'} ${getDisplayName(c)}`}
													onclick={() => (visibleSecrets[c.key] = !visibleSecrets[c.key])}
												>
													{#if visibleSecrets[c.key]}
														<EyeOff class="h-4 w-4" />
													{:else}
														<Eye class="h-4 w-4" />
													{/if}
												</button>
											{/if}
										</div>
										{#if invalid}
											<p class="text-xs text-destructive">{getValidationMessage(c)}</p>
										{/if}
									{/if}
								</div>
							</Card.Root>
						{/each}
					</div>
				{/if}
			{/each}
		</div>
	{/if}
</div>
