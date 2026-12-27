<script lang="ts">
	import { onMount } from 'svelte';
	import { mode } from 'mode-watcher';
	import { loadMonaco } from '$lib/load-monaco';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import type { editor as Monaco } from 'monaco-editor/esm/vs/editor/editor.api';

	let {
		value = $bindable(''),
		language = 'yaml',
		ariaLabel = 'Code editor',
		onChange,
		class: className = ''
	}: {
		value?: string;
		language?: string;
		ariaLabel?: string;
		onChange?: (value: string) => void;
		class?: string;
	} = $props();

	let container: HTMLDivElement = $state()!;
	let editor = $state.raw<Monaco.IStandaloneCodeEditor>();
	let api: typeof Monaco;
	let loadingFailed = $state(false);
	let updating = false;
	// Reuse the text Monaco just sent instead of reading the complete model
	// again when the bound value is echoed back into the editor.
	let typed: string | undefined;
	const theme = $derived(mode.current === 'dark' ? 'trxd-dark' : 'trxd-light');

	function notifyChange(next: string) {
		value = next;
		onChange?.(next);
	}

	onMount(() => {
		let disposed = false;
		let subscription: { dispose(): void } | undefined;

		async function initialize() {
			try {
				const monaco = await loadMonaco();
				if (disposed) return;
				api = monaco.editor;
				const instance = api.create(container, {
					value,
					language,
					theme,
					ariaLabel,
					automaticLayout: true,
					minimap: { enabled: false },
					scrollBeyondLastLine: false,
					lineNumbersMinChars: 3,
					lineDecorationsWidth: 14,
					overviewRulerLanes: 0,
					hideCursorInOverviewRuler: true,
					renderLineHighlight: 'all',
					renderWhitespace: 'selection',
					padding: { top: 12, bottom: 12 },
					fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
					fontSize: 14,
					lineHeight: 22,
					detectIndentation: false,
					tabFocusMode: true,
					tabSize: 2,
					insertSpaces: true,
					wordWrap: 'on',
					scrollbar: {
						verticalScrollbarSize: 8,
						handleMouseWheel: true,
						alwaysConsumeMouseWheel: false
					}
				});

				editor = instance;
				subscription = instance.onDidChangeModelContent(() => {
					if (updating) return;
					typed = instance.getValue();
					notifyChange(typed);
				});
			} catch {
				if (!disposed) loadingFailed = true;
			}
		}

		void initialize();
		return () => {
			disposed = true;
			subscription?.dispose();
			editor?.dispose();
		};
	});

	$effect(() => {
		if (editor) api.setTheme(theme);
	});

	$effect(() => {
		const model = editor?.getModel();
		if (model && model.getLanguageId() !== language) api.setModelLanguage(model, language);
	});

	$effect(() => {
		if (!editor || value === typed) return;
		typed = undefined;
		if (editor.getValue() === value) return;
		updating = true;
		try {
			editor.setValue(value);
		} finally {
			updating = false;
		}
	});
</script>

<div
	class="relative min-h-45 overflow-hidden rounded-lg border border-input bg-zinc-50 shadow-xs transition-shadow focus-within:border-teal-600 focus-within:ring-3 focus-within:ring-teal-600/20 dark:bg-zinc-950 dark:focus-within:border-teal-400 dark:focus-within:ring-teal-400/15 {className}"
>
	{#if loadingFailed}
		<div class="flex h-full flex-col">
			<p role="status" class="border-b px-3 py-2 text-sm text-muted-foreground">
				Monaco could not load. You can still edit the text below.
			</p>
			<textarea
				aria-label={ariaLabel}
				class="min-h-0 flex-1 resize-none p-3 font-mono text-sm outline-none"
				spellcheck="false"
				{value}
				oninput={(event) => notifyChange(event.currentTarget.value)}
			></textarea>
		</div>
	{:else}
		<div bind:this={container} class="absolute inset-0" class:content-reveal={!!editor}></div>
		{#if !editor}
			<div role="status" aria-label="Loading editor" class="absolute inset-0 flex gap-4 py-3">
				<div class="w-12 space-y-3 border-r px-4 pt-1">
					{#each Array(6) as _}<Skeleton class="ml-auto size-2.5" />{/each}
				</div>
				<div class="min-w-0 flex-1 space-y-3 pt-1">
					{#each ['w-1/5', 'ml-4 w-1/4', 'ml-8 w-2/5', 'ml-8 w-1/3', 'ml-12 w-1/2', 'ml-8 w-1/4'] as indent}
						<Skeleton class="h-2.5 {indent}" />
					{/each}
				</div>
			</div>
		{/if}
	{/if}
</div>
