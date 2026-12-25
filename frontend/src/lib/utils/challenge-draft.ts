import type { Challenge, Flag } from '$lib/types';
import { MAX_CPU, MAX_INT32 } from './limits';

// Each list is unique independently. Keep the first spelling and the author's order.
export function uniqueEntries(values: string[]) {
	return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function variables(envs: Challenge['envs']) {
	// Older challenge details contained a JSON string instead of the object.
	let values: unknown = envs;
	if (typeof envs === 'string') {
		try {
			values = JSON.parse(envs);
		} catch {
			return [];
		}
	}
	if (!values || typeof values !== 'object' || Array.isArray(values)) return [];
	return Object.entries(values).map(([name, value]) => ({ name, value: String(value) }));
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
		tags: uniqueEntries(challenge?.tags ?? []),
		authorTags: uniqueEntries(challenge?.author_tags ?? []),
		authorsCsv: uniqueEntries(challenge?.authors ?? []).join(', '),
		host: challenge?.host ?? '',
		port: challenge?.port ?? undefined,
		connType: challenge?.conn_type ?? 'TCP',
		flags: challenge?.flags?.length
			? challenge.flags.map(({ flag, regex }) => ({ flag, regex }))
			: [{ flag: '', regex: false }],
		imageName: challenge?.image ?? '',
		composeFile: challenge?.compose ?? '',
		lifetime: challenge?.lifetime,
		maxMemory: challenge?.max_memory,
		maxCpu: String(challenge?.max_cpu ?? ''),
		hashDomain: !!challenge?.hash_domain,
		renewable: challenge?.renewable ?? !!challenge,
		envVars: variables(challenge?.envs),
		attachments: [] as File[],
		existingAttachments: [...(challenge?.attachments ?? [])]
	};
}

export type ChallengeDraft = ReturnType<typeof createChallengeDraft>;

export function metadataErrors(draft: ChallengeDraft, minPoints: number) {
	const errors: Record<string, string> = {};
	const name = draft.name.trim();
	if (!name) errors.name = 'Name is required';
	else if ([...name].length > 128)
		errors.name = 'Use at most 128 characters for the challenge name.';
	if (!draft.category) errors.category = 'Category is required';
	if ([...draft.description.trim()].length > 10_240) {
		errors.description = 'Use at most 10,240 characters for the description.';
	}
	if (!Number.isInteger(draft.points) || draft.points < minPoints || draft.points > MAX_INT32) {
		errors.points = `Points must be a whole number between ${minPoints} and 2,147,483,647.`;
	}
	if (draft.authorsCsv.split(',').some((author) => [...author.trim()].length > 64)) {
		errors.authors = 'Use at most 64 characters per author.';
	}
	for (const [id, tags] of [
		['challenge-tags', draft.tags],
		['author-tags', draft.authorTags]
	] as const) {
		if (tags.some((tag) => [...tag.trim()].length > 32)) {
			errors[id] = 'Use at most 32 characters per tag.';
		}
	}
	return errors;
}

export function deploymentError(draft: ChallengeDraft) {
	if (
		draft.port != null &&
		(!Number.isInteger(draft.port) || draft.port < 0 || draft.port > 65535)
	) {
		return { id: 'port', message: 'Port must be a whole number between 0 and 65,535.' };
	}
	if (draft.instanceType === 'Static') return;
	const cpu = draft.maxCpu.trim();
	if (cpu && (!/^\+?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(cpu) || Number(cpu) > MAX_CPU)) {
		return { id: 'cpu', message: 'Max CPU must be a number between 0 and 1,000,000.' };
	}
	for (const [id, label, value] of [
		['ram', 'Max RAM', draft.maxMemory],
		['life', 'Lifetime', draft.lifetime]
	] as const) {
		if (value != null && (!Number.isInteger(value) || value < 0 || value > MAX_INT32)) {
			return { id, message: label + ' must be a whole number between 0 and 2,147,483,647.' };
		}
	}
	const names = new Set<string>();
	for (const [index, variable] of draft.envVars.entries()) {
		const name = variable.name.trim();
		if (!name && variable.value) {
			return { id: 'env-name-' + index, message: 'Enter an environment variable name.' };
		}
		if (name && names.has(name)) {
			return { id: 'env-name-' + index, message: 'Each environment variable name must be unique.' };
		}
		names.add(name);
	}
}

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
		tags: uniqueEntries(draft.tags),
		author_tags: uniqueEntries(draft.authorTags),
		authors: uniqueEntries(draft.authorsCsv.split(','))
	} satisfies Partial<Challenge>;
	if (draft.instanceType === 'Static') return common;

	const entries = draft.envVars
		.filter(({ name }) => name.trim())
		.map(({ name, value }) => [name.trim(), value]);
	return {
		...common,
		image: draft.instanceType === 'Container' ? draft.imageName : '',
		compose: draft.instanceType === 'Compose' ? draft.composeFile : '',
		lifetime: draft.lifetime ?? 0,
		max_memory: draft.maxMemory ?? 0,
		max_cpu: draft.maxCpu.trim() || '0',
		renewable: draft.renewable,
		envs: Object.fromEntries(entries)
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
