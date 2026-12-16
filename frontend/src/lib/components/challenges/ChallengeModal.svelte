<script lang="ts">
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import { Button } from '$lib/components/ui/button';
	import { Download, Droplet, Pen, Trash2, UserCog } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import InstanceControls from './InstanceControls.svelte';
	import FlagSubmission from './FlagSubmission.svelte';
	import ChallengeTabs from './ChallengeTabs.svelte';
	import Markdown from '$lib/components/Markdown.svelte';
	import {
		getAttachmentHref,
		getChallengeConnectionString,
		isDynamicChallenge
	} from '$lib/utils/connection';
	import { copyToClipboard as copy } from '$lib/utils/clipboard';
	import AuthorTags from './AuthorTags.svelte';

	let {
		open = $bindable(false),
		challenge = $bindable(),
		countdown = 0,
		isAdmin = false,
		canEdit = false,
		submissionsClosed = false,
		onEdit,
		onDelete,
		onSolved,
		onCountdownUpdate,
		onInstanceChange
	}: {
		open: boolean;
		challenge: any;
		countdown?: number;
		isAdmin?: boolean;
		canEdit?: boolean;
		submissionsClosed?: boolean;
		onEdit?: (challenge: any) => void;
		onDelete?: (challenge: any) => void;
		onSolved?: () => void;
		onCountdownUpdate?: (id: string | number, newCountdown: number) => void;
		onInstanceChange?: (challenge?: any) => void;
	} = $props();

	let activeTab = $state<'details' | 'solves'>('details');
	const challengeId = $derived(challenge?.id);

	$effect(() => {
		if (challengeId && open) activeTab = 'details';
	});

	async function copyToClipboard(text: string) {
		try {
			await copy(text);
			toast.success('Copied to clipboard!');
		} catch (err) {
			toast.error('Failed to copy to clipboard.');
		}
	}

	const isDynamicType = $derived(isDynamicChallenge(challenge));
	const connectionString = $derived(getChallengeConnectionString(challenge));
</script>

<Dialog.Root bind:open>
	<Dialog.Content
		class="max-h-[calc(100dvh-2rem)] grid-cols-1 gap-5 overflow-y-auto p-4 sm:max-w-[800px] sm:p-6"
		aria-describedby="challenge-description"
	>
		<Dialog.Header>
			<div class="min-w-0 flex-1">
				<div class="mb-3 flex items-start gap-2 pr-8">
					<Dialog.Title
						class="min-w-0 text-2xl font-black tracking-tighter wrap-anywhere sm:text-3xl"
					>
						{challenge?.name ?? 'Challenge'}
					</Dialog.Title>
					{#if canEdit && challenge?.id}
						<Button
							variant="ghost"
							size="icon-sm"
							href={`/admin/challenges/${challenge.id}/edit`}
							class="mt-0.5 shrink-0"
							aria-label="Edit challenge"
							title="Edit challenge"
						>
							<Pen class="h-4 w-4" aria-hidden="true" />
						</Button>
					{/if}
				</div>

				<!-- Tags & Metadata -->
				<div class="flex flex-wrap items-center gap-2">
					{#if challenge?.points != null}
						<span class="text-sm font-bold tabular-nums">{challenge.points} pts</span>
					{/if}
					{#if challenge?.tags && challenge.tags.length > 0}
						<div role="list" aria-label="Challenge tags" class="contents">
							{#each challenge.tags as tag}
								<span
									class="inline-flex max-w-full items-center rounded-full border border-border/60 bg-muted/75 px-2.5 py-0.5 text-xs font-medium wrap-anywhere text-muted-foreground"
									role="listitem"
								>
									{tag}
								</span>
							{/each}
						</div>
					{/if}

					<AuthorTags tags={challenge?.author_tags} />

					{#if challenge?.solves === 0}
						<span class="inline-flex items-center gap-1 text-xs font-medium">
							<Droplet class="h-4 w-4 text-red-500" aria-hidden="true" />
							<span class="opacity-70">0 solves</span>
						</span>
					{:else if challenge?.solves}
						<button
							type="button"
							onclick={() => (activeTab = 'solves')}
							class="cursor-pointer text-xs font-medium opacity-70 transition-opacity hover:underline hover:opacity-100 focus:underline focus:outline-none"
							aria-label="View {challenge.solves} solve{challenge.solves === 1 ? '' : 's'}"
						>
							{challenge.solves}
							{challenge.solves === 1 ? 'solve' : 'solves'}
						</button>
					{/if}
					{#if challenge?.solved}
						<span
							class="solve-surface solve-text-strong inline-flex items-center rounded-md px-2.5 py-0.5 text-[10px] font-black tracking-widest uppercase"
						>
							Solved
						</span>
					{/if}
				</div>

				<!-- Authors -->
				{#if challenge?.authors && challenge.authors.length > 0}
					<div
						class="mt-2 flex items-center gap-1 text-xs font-medium wrap-anywhere text-muted-foreground"
					>
						<UserCog class="h-4 w-4" aria-hidden="true" />
						<span>By {challenge.authors.join(', ')}</span>
					</div>
				{/if}

				<!-- Admin Controls -->
				{#if isAdmin}
					<div class="mt-3 flex items-center gap-2" role="group" aria-label="Admin actions">
						<Button
							variant="outline"
							size="sm"
							class="cursor-pointer"
							onclick={() => onEdit?.(challenge)}
							aria-label="Edit challenge"
						>
							<Pen class="h-3.5 w-3.5" aria-hidden="true" />
							<span>Edit</span>
						</Button>
						<Button
							variant="outline"
							size="sm"
							class="cursor-pointer text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
							onclick={() => onDelete?.(challenge)}
							aria-label="Delete challenge"
						>
							<Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
							<span>Delete</span>
						</Button>
					</div>
				{/if}
			</div>
			<Dialog.Description id="challenge-description" class="sr-only">
				Challenge details and submission form
			</Dialog.Description>
		</Dialog.Header>

		<ChallengeTabs {challengeId} solveCount={challenge?.solves} bind:value={activeTab}>
			<!-- Description -->
			<section aria-labelledby="description-heading">
				<h3 id="description-heading" class="mb-2 text-sm font-semibold opacity-70">Description</h3>
				{#if challenge?.description}
					<Markdown
						content={challenge.description}
						class="text-base leading-relaxed wrap-anywhere"
					/>
				{:else}
					<div class="text-base leading-relaxed opacity-60">No description available.</div>
				{/if}
			</section>

			<!-- Attachments -->
			{#if challenge?.attachments && challenge.attachments.length > 0}
				<section aria-labelledby="attachments-heading">
					<h3 id="attachments-heading" class="mb-3 text-sm font-semibold opacity-70">
						Attachments
					</h3>
					<div class="flex flex-wrap gap-2">
						{#each challenge.attachments as attachment}
							<a
								href={getAttachmentHref(challenge.id || challenge.chall_id, attachment)}
								target="_blank"
								rel="noopener noreferrer"
								class="inline-flex min-h-9 max-w-full items-center justify-center gap-2 rounded-md border border-input bg-background px-3 py-1 text-sm font-medium wrap-anywhere shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
								aria-label="Download {attachment.split('/').pop()}"
							>
								<Download class="h-4 w-4" aria-hidden="true" />
								<span>{attachment.split('/').pop()}</span>
							</a>
						{/each}
					</div>
				</section>
			{/if}

			<!-- Connection Info (only for non-instance/static challenges) -->
			{#if !isDynamicType && challenge?.host && !challenge.instance && connectionString}
				<section aria-labelledby="connection-heading">
					<h3 id="connection-heading" class="mb-3 text-sm font-semibold opacity-70">Connection</h3>
					<div class="flex items-center gap-3">
						<button
							type="button"
							onclick={() => copyToClipboard(connectionString)}
							class="inline-flex h-10 min-w-0 flex-1 items-center gap-2 rounded-md bg-gray-100 px-4 font-mono text-sm font-medium transition-colors hover:bg-gray-200 focus:ring-2 focus:ring-primary focus:outline-none dark:bg-gray-800 dark:hover:bg-gray-700"
							aria-label="Copy connection string: {connectionString}"
						>
							<span class="block max-w-full truncate">{connectionString}</span>
						</button>
						{#if connectionString.startsWith('http')}
							<a
								href={connectionString}
								target="_blank"
								rel="noopener noreferrer"
								class="text-sm font-semibold text-primary hover:underline"
							>
								Open
							</a>
						{/if}
					</div>
				</section>
			{/if}

			<!-- Instance Controls -->
			{#if challenge?.instance || isDynamicType}
				<section>
					<h3
						class="mb-3 flex items-center gap-3 text-[10px] font-bold tracking-widest uppercase opacity-60"
					>
						<span class="shrink-0">Instance Management</span>
						<div class="h-px flex-1 bg-border"></div>
					</h3>
					<InstanceControls
						{challenge}
						{countdown}
						{onCountdownUpdate}
						onInstanceChange={(updated) => {
							if (updated) challenge = updated;
							if (onInstanceChange) onInstanceChange(updated);
						}}
						hideHeader={true}
						showTimer={true}
					/>
				</section>
			{/if}

			<!-- Submit Flag -->
			{#key challenge?.id}
				<FlagSubmission
					{challenge}
					{submissionsClosed}
					onSolved={(id) => {
						if (challenge?.id === id) challenge = { ...challenge, solved: true };
						onSolved?.();
					}}
				/>
			{/key}
		</ChallengeTabs>
	</Dialog.Content>
</Dialog.Root>
