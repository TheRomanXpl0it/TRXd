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
		hash_domain: draft.hashDomain,
		renewable: draft.renewable,
		envs: JSON.stringify(Object.fromEntries(entries))
	};
}

export function normalizeFlags(flags: Flag[]): Flag[] {
	return flags.map(({ flag, regex }) => ({ flag: flag.trim(), regex })).filter(({ flag }) => flag);
}

// The API identifies a flag by its text. Changing regex mode requires replacing the old flag.
export function flagChanges(saved: Flag[], draft: Flag[]) {
	const current = normalizeFlags(draft);
	const missing = (items: Flag[]) => (candidate: Flag) =>
		!items.some(({ flag, regex }) => flag === candidate.flag && regex === candidate.regex);
	return { current, remove: saved.filter(missing(current)), add: current.filter(missing(saved)) };
}
