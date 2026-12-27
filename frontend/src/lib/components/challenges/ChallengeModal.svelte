<script lang="ts">
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import { Button } from '$lib/components/ui/button';
	import { Download, Droplet, Pen, Trash2, UserRound, Flag, Link2, X } from '@lucide/svelte';
	import ChallengeBookmark from './ChallengeBookmark.svelte';
	import CardIcon from './CardIcon.svelte';
	import CategoryIcon from './CategoryIcon.svelte';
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
	import { authState } from '$lib/stores/auth';
	import type { Solve } from '$lib/types';
	import { isAdmin as isAdminRole, isAuthor, missingChallengeTeam } from '$lib/utils/roles';
	import AuthorTags from './AuthorTags.svelte';

	let {
		open = $bindable(false),
		challenge = $bindable(),
		countdown = 0,
		isAdmin = false,
		canEdit = false,
		saved = false,
		onbookmark,
		submissionsClosed = false,
		onClosed,
		onEdit,
		onDelete,
		onSolved,
		onSolves,
		onRepeated,
		onCountdownUpdate,
		onInstanceChange
	}: {
		open: boolean;
		challenge: any;
		countdown?: number;
		isAdmin?: boolean;
		canEdit?: boolean;
		saved?: boolean;
		onbookmark?: () => void;
		submissionsClosed?: boolean;
		onClosed?: () => void;
		onEdit?: (challenge: any) => void;
		onDelete?: (challenge: any) => void;
		onSolved?: () => void;
		onSolves?: (id: number, rows: Solve[]) => void;
		onRepeated?: () => void;
		onCountdownUpdate?: (id: string | number, newCountdown: number) => void;
		onInstanceChange?: (challenge?: any) => void;
	} = $props();

	let activeTab = $state<'details' | 'solves'>('details');
	const challengeId = $derived(challenge?.id);

	$effect(() => {
		if (challengeId && open) activeTab = 'details';
	});

	function copyLink() {
		const url = new URL('/challenges', window.location.origin);
		url.searchParams.set('id', String(challengeId));
		return copyToClipboard(url.href, 'Challenge link copied');
	}

	async function copyToClipboard(text: string, message = 'Copied to clipboard!') {
		try {
			await copy(text);
			toast.success(message);
		} catch (err) {
			toast.error('Failed to copy to clipboard.');
		}
	}

	const isDynamicType = $derived(isDynamicChallenge(challenge));
	const connectionString = $derived(getChallengeConnectionString(challenge));
	const needsTeam = $derived(missingChallengeTeam(authState.user, authState.userMode));
</script>

<Dialog.Root
	bind:open
	onOpenChangeComplete={(isOpen) => {
		if (!isOpen) onClosed?.();
	}}
>
	<Dialog.Content
		class="max-h-[calc(100dvh-2rem)] grid-cols-1 gap-5 overflow-y-auto rounded-2xl p-4 sm:max-w-[46rem] sm:p-6"
		showCloseButton={false}
		aria-describedby="challenge-description"
	>
		<Dialog.Header class="text-left">
			<div class="min-w-0">
				<div class="-mt-1.5 -mr-2 mb-2 flex items-center gap-2 text-muted-foreground">
					<div class="mr-auto flex min-w-0 items-center gap-2 text-sm font-medium">
						{#if challenge?.category}
							<CategoryIcon category={challenge.category} />
							<span class="truncate" title={challenge.category}>{challenge.category}</span>
						{:else}
							<Flag class="size-4" />Challenge
						{/if}
					</div>
					<div class="flex shrink-0 items-center">
						{#if canEdit && challenge?.id}
							<Button
								variant="ghost"
								size="icon"
								href={`/admin/challenges/${challenge.id}/edit`}
								aria-label="Edit challenge"
								title="Edit challenge"
							>
								<Pen />
							</Button>
						{/if}
						{#if onbookmark}
							<ChallengeBookmark name={challenge.name} {saved} onclick={onbookmark} />
						{/if}
						{#if challengeId != null}
							<Button
								variant="ghost"
								size="icon"
								onclick={copyLink}
								aria-label="Copy challenge link"
								title="Copy challenge link"
							>
								<Link2 />
							</Button>
						{/if}
						<Dialog.Close
							class="grid size-9 place-items-center rounded-lg hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
							aria-label="Close"
							title="Close"
						>
							<X class="size-[1.125rem]" />
						</Dialog.Close>
					</div>
				</div>
				<Dialog.Title
					class="mb-3 text-2xl leading-tight font-extrabold tracking-tight wrap-anywhere sm:text-3xl"
				>
					{challenge?.name ?? 'Challenge'}
				</Dialog.Title>
				<div
					class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-muted-foreground tabular-nums"
				>
					{#if challenge?.points != null}
						<span class="inline-flex items-center gap-1.5 font-semibold text-foreground">
							<Flag class="size-3.5 text-muted-foreground" />{challenge.points} pts
						</span>
					{/if}
					{#if challenge?.solves === 0}
						<span class="inline-flex items-center gap-1.5">
							<Droplet class="size-3.5 text-red-500" aria-hidden="true" />
							0 solves
						</span>
					{:else if challenge?.solves}
						<button
							type="button"
							onclick={() => (activeTab = 'solves')}
							class="inline-flex items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline focus-visible:underline"
							aria-label="View {challenge.solves} solve{challenge.solves === 1 ? '' : 's'}"
						>
							<CardIcon name="users-round" class="size-4" />
							{challenge.solves}
							{challenge.solves === 1 ? 'solve' : 'solves'}
						</button>
					{/if}
					{#if challenge?.authors?.length}
						<span class="inline-flex min-w-0 items-center gap-1.5 wrap-anywhere">
							<UserRound class="size-3.5 shrink-0" aria-hidden="true" />
							<span>By {challenge.authors.join(', ')}</span>
						</span>
					{/if}
					{#if challenge?.solved}
						<span
							class="solve-surface solve-text-strong rounded-md px-2 py-0.5 text-xs font-semibold"
							>Solved</span
						>
					{/if}
				</div>
				<div class="mt-3 flex flex-wrap items-center gap-1.5 empty:hidden">
					{#if challenge?.tags?.length}
						<div role="list" aria-label="Challenge tags" class="contents">
							{#each challenge.tags as tag}
								<span
									class="inline-flex max-w-full items-center rounded-md bg-muted px-2 py-1 text-xs font-medium wrap-anywhere text-muted-foreground"
									role="listitem">{tag}</span
								>
							{/each}
						</div>
					{/if}
					<AuthorTags tags={challenge?.author_tags} />
				</div>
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

		<ChallengeTabs {challengeId} solveCount={challenge?.solves} {onSolves} bind:value={activeTab}>
			<!-- Description -->
			<section aria-labelledby="description-heading">
				<h3 id="description-heading" class="sr-only">Description</h3>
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
			{#if challenge?.attachments?.length && (!challenge.hidden || isAuthor(authState.user?.role))}
				<section aria-labelledby="attachments-heading">
					<h3 id="attachments-heading" class="mb-3 text-sm font-semibold opacity-70">
						Attachments
					</h3>
					{#if challenge.hidden && !isAdminRole(authState.user?.role)}
						<p class="mb-2 text-sm text-muted-foreground">
							Only admins can download files while this challenge is hidden.
						</p>
						<ul class="list-inside list-disc text-sm wrap-anywhere">
							{#each challenge.attachments as attachment}
								<li>{attachment.split('/').pop()}</li>
							{/each}
						</ul>
					{:else}
						<div class="flex flex-wrap gap-2">
							{#each challenge.attachments as attachment}
								{@const name = attachment.split('/').pop()}
								<a
									href={getAttachmentHref(challenge.id || challenge.chall_id, attachment)}
									target="_blank"
									rel="noopener noreferrer"
									class="inline-flex min-h-9 max-w-full items-center justify-center gap-2 rounded-md border border-input bg-background px-3 py-1 text-sm font-medium wrap-anywhere shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
									aria-label="Download {name}"
								>
									<Download class="h-4 w-4" aria-hidden="true" />
									<span>{name}</span>
								</a>
							{/each}
						</div>
					{/if}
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
					{#if needsTeam && authState.userMode}
						<p class="text-sm text-muted-foreground">
							Your account is missing its solo entry. Contact the organizers to enable instances.
						</p>
					{:else if needsTeam}
						<p class="text-sm text-muted-foreground">
							<a
								class="font-medium text-primary underline-offset-4 hover:underline"
								href={'/team?redirect=' + encodeURIComponent('/challenges?id=' + challengeId)}
								>Join or create a team</a
							>
							to start an instance.
						</p>
					{:else}
						{#key challenge?.id}
							<InstanceControls
								{challenge}
								{countdown}
								{onCountdownUpdate}
								onInstanceChange={(updated) => {
									if (updated && updated.id === challenge?.id) challenge = updated;
									if (onInstanceChange) onInstanceChange(updated);
								}}
								hideHeader={true}
								showTimer={true}
							/>
						{/key}
					{/if}
				</section>
			{/if}

			<!-- Submit Flag -->
			{#key challenge?.id}
				<FlagSubmission
					{challenge}
					validationOnly={isAuthor(authState.user?.role)}
					{submissionsClosed}
					{onRepeated}
					onSolved={(id) => {
						if (challenge?.id === id) challenge = { ...challenge, solved: true };
						onSolved?.();
					}}
				/>
			{/key}
		</ChallengeTabs>
	</Dialog.Content>
</Dialog.Root>
