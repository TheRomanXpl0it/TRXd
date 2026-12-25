import { api } from '$lib/api';
import { instanceDeadline } from '$lib/utils/challenge-cache';
import type { Challenge, Solve, Submission } from '$lib/types';

export async function getSolves(chall_id: string | number): Promise<Solve[]> {
	const ch = await api<Solve[]>(`/challenges/${chall_id}/solves`);
	return ch || [];
}

export async function getChallenges(): Promise<Challenge[]> {
	const rows = await api<Challenge[]>('/challenges');
	const receivedAt = Date.now();
	return (rows ?? []).map((challenge) =>
		challenge.timeout
			? { ...challenge, instanceExpiresAt: instanceDeadline(challenge.timeout, receivedAt) }
			: challenge
	);
}

export async function getChallenge(
	chall_id: string | number,
	fetcher: typeof fetch = fetch
): Promise<Challenge> {
	const challenge = await api<Omit<Challenge, 'id'>>(`/challenges/${chall_id}`, {}, fetcher);
	return { ...challenge, id: Number(chall_id) };
}

export async function submitFlag(chall_id: number, flag: string) {
	return api<Pick<Submission, 'status' | 'first_blood'>>('/submissions', {
		headers: { 'content-type': 'application/json' },
		method: 'POST',
		body: JSON.stringify({ flag, chall_id })
	});
}

export async function getSubmissions(page = 1, limit = 50) {
	const offset = (page - 1) * limit;
	return api<{ total: number; submissions: Submission[] }>(
		`/submissions?offset=${offset}&limit=${limit}`,
		{
			method: 'GET'
		}
	);
}

export async function deleteSubmission(id: number | string): Promise<void> {
	return api<void>(`/submissions`, {
		headers: { 'content-type': 'application/json' },
		method: 'DELETE',
		body: JSON.stringify({ sub_id: Number(id) })
	});
}

export async function createChallenge(name: string, category: string, max_points: number) {
	const result = await api<string | { id?: number } | undefined>('/challenges', {
		headers: { 'content-type': 'application/json' },
		method: 'POST',
		body: JSON.stringify({ name, category, max_points })
	});
	return typeof result === 'object' ? result : undefined;
}

export async function deleteChallenge(chall_id: number): Promise<any> {
	return api<any>(`/challenges`, {
		headers: { 'content-type': 'application/json' },
		method: 'DELETE',
		body: JSON.stringify({ chall_id })
	});
}

export async function updateChallenge(
	data: Partial<Challenge> & { chall_id: number; envs?: Record<string, string> }
) {
	return api<void>('/challenges', {
		headers: { 'content-type': 'application/json' },
		method: 'PATCH',
		body: JSON.stringify(data)
	});
}

export async function uploadAttachments(fd: FormData): Promise<any> {
	return api<any>(`/attachments`, {
		method: 'POST',
		body: fd
	});
}

export async function deleteAttachments(chall_id: number, names: string[]): Promise<any> {
	return api<any>(`/attachments`, {
		headers: { 'content-type': 'application/json' },
		method: 'DELETE',
		body: JSON.stringify({ chall_id, names })
	});
}

export async function toggleChallengesHidden(challIds: number[]): Promise<void> {
	return api<void>('/challenges/hidden', {
		headers: { 'content-type': 'application/json' },
		method: 'PATCH',
		body: JSON.stringify({ chall_ids: challIds })
	});
}

export async function updateChallengeOrder(chall_id: number, new_order: number): Promise<void> {
	return api<void>('/challenges/order', {
		headers: { 'content-type': 'application/json' },
		method: 'PATCH',
		body: JSON.stringify({ chall_id, new_order })
	});
}

export async function getAdminStats(): Promise<{
	total_users: number;
	total_players: number;
	total_teams: number;
	total_challenges: number;
	total_released_challenges: number;
	total_submissions: number;
	total_correct_submissions: number;
}> {
	return api('/stats');
}

function byPosition<T extends { sort_order?: number }>(a: T, b: T) {
	const first = a.sort_order && a.sort_order > 0 ? a.sort_order : Infinity;
	const second = b.sort_order && b.sort_order > 0 ? b.sort_order : Infinity;
	return first - second;
}

// In fixed order, a category first appears at its earliest global position.
// Automatic sorting and player responses keep the order received from the API.
export function groupByCategory<T extends { category?: string; sort_order?: number }>(
	list: T[],
	fixedOrder = false
): [string, T[]][] {
	const groups = new Map<string, T[]>();
	for (const item of fixedOrder ? [...list].sort(byPosition) : list) {
		const category = item.category ?? 'Uncategorized';
		const items = groups.get(category);
		if (items) items.push(item);
		else groups.set(category, [item]);
	}
	return Array.from(groups);
}

// The target can be in a category (drag) or the full list (position dialog).
// Every intervening challenge shifts, including those in other categories.
export function moveChallenge<T extends { id: number; sort_order?: number }>(
	list: T[],
	targets: T[],
	sourceId: number,
	targetId: number
) {
	const from = targets.find((item) => item.id === sourceId)?.sort_order;
	const order = targets.find((item) => item.id === targetId)?.sort_order;
	if (!from || !order || from < 1 || order < 1 || from === order) return null;

	const start = Math.min(from, order);
	const end = Math.max(from, order);
	const shift = from < order ? -1 : 1;
	const updated = list.map((item) => {
		const position = item.sort_order;
		if (!position || position < start || position > end) return item;
		return { ...item, sort_order: item.id === sourceId ? order : position + shift };
	});
	return { updated: updated.sort(byPosition), order };
}
