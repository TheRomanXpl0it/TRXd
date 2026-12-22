import type { Challenge, Flag } from '$lib/types';

function variables(envs?: string) {
	if (!envs) return [];
	try {
		const values: unknown = JSON.parse(envs);
		if (!values || typeof values !== 'object' || Array.isArray(values)) return [];
		return Object.entries(values).map(([name, value]) => ({ name, value: String(value) }));
	} catch {
		return [];
	}
}

export function createChallengeDraft(challenge?: Challenge) {
	return {
		name: challenge?.name ?? '',
		category: challenge?.category ?? '',
		description: challenge?.description ?? '',
		instanceType: challenge?.instance_type ?? 'Static',
		points: challenge?.max_points ?? challenge?.points ?? 500,
		dynamicScore: !challenge || challenge.score_type === 'Dynamic',
		hidden: !challenge || !!challenge.hidden,
		tags: [...(challenge?.tags ?? [])],
		authorTags: [...(challenge?.author_tags ?? [])],
		authorsCsv: challenge?.authors?.join(', ') ?? '',
		host: challenge?.host ?? '',
		port: challenge?.port ?? undefined,
		connType: challenge?.conn_type ?? 'TCP',
		flags: challenge?.flags?.length
			? challenge.flags.map(({ flag, regex }) => ({ flag, regex }))
			: [{ flag: '', regex: false }],
		imageName: challenge?.image ?? '',
		composeFile: challenge?.compose ?? '',
		lifetime: challenge?.lifetime ?? 1800,
		maxMemory: challenge?.max_memory ?? (challenge ? 0 : 512),
		maxCpu: String(challenge?.max_cpu ?? ''),
		hashDomain: !!challenge?.hash_domain,
		renewable: challenge?.renewable ?? !!challenge,
		envVars: variables(challenge?.envs),
		attachments: [] as File[],
		existingAttachments: [...(challenge?.attachments ?? [])]
	};
}

export type ChallengeDraft = ReturnType<typeof createChallengeDraft>;

export function challengePayload(draft: ChallengeDraft, editing: boolean) {
	const common = {
		name: draft.name.trim(),
		category: draft.category,
		description: draft.description.trim(),
		instance_type: draft.instanceType,
		hidden: draft.hidden,
		score_type: draft.dynamicScore ? 'Dynamic' : 'Static',
		max_points: draft.points,
		host: draft.host.trim(),
		// Editing with a blank port clears the previous value.
		...(draft.port != null || editing ? { port: draft.port ?? 0 } : {}),
		conn_type: draft.connType,
		hash_domain: draft.hashDomain,
		tags: draft.tags,
		author_tags: draft.authorTags,
		authors: draft.authorsCsv
			.split(',')
			.map((author) => author.trim())
			.filter(Boolean)
	};
	if (draft.instanceType === 'Static') return common;

	const entries = draft.envVars
		.filter(({ name }) => name.trim())
		.map(({ name, value }) => [name.trim(), value]);
	return {
		...common,
		image: draft.instanceType === 'Container' ? draft.imageName : '',
		compose: draft.instanceType === 'Compose' ? draft.composeFile : '',
		lifetime: Number.isFinite(draft.lifetime) ? draft.lifetime : 1800,
		max_memory: Number.isFinite(draft.maxMemory) ? draft.maxMemory : 512,
		max_cpu: draft.maxCpu.trim() || '0.5',
		renewable: draft.renewable,
		envs: JSON.stringify(Object.fromEntries(entries))
	};
}

// Keep the editable row as an identity and its persisted value as a separate snapshot.
type FlagRow = { row: Flag; value: Flag };

export function snapshotFlags(flags: Flag[], trim = false): FlagRow[] {
	return flags
		.map((row) => ({ row, value: { flag: trim ? row.flag.trim() : row.flag, regex: row.regex } }))
		.filter(({ value }) => value.flag);
}

export function flagChanges(saved: FlagRow[], draft: Flag[]) {
	const current = snapshotFlags(draft, true);
	const byText = new Map(saved.map((item) => [item.value.flag, item]));
	// Reserve existing texts first so swapping two flags never violates uniqueness.
	const texts = new Set(current.map(({ value }) => value.flag));
	const byRow = new Map(
		saved.filter(({ value }) => !texts.has(value.flag)).map((item) => [item.row, item])
	);
	const remove = new Set(saved);
	const add: FlagRow[] = [];
	const update: { previous: FlagRow; next: FlagRow }[] = [];
	for (const next of current) {
		const previous = byText.get(next.value.flag) ?? byRow.get(next.row);
		if (!previous) {
			add.push(next);
			continue;
		}
		remove.delete(previous);
		if (previous.value.flag !== next.value.flag || previous.value.regex !== next.value.regex) {
			update.push({ previous, next });
		}
	}
	return { current, remove: [...remove], add, update };
}
