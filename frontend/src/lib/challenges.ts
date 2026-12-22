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

export async function submitFlag(
	chall_id: number,
	flag: string
): Promise<{ status: string; first_blood?: boolean }> {
	return api<{ first_blood: boolean; status: string }>(`/submissions`, {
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

export async function createChallenge(
	name: string,
	category: string,
	description: string,
	instance_type: string,
	max_points: number,
	score_type: string
): Promise<any> {
	return api<any>('/challenges', {
		headers: { 'content-type': 'application/json' },
		method: 'POST',
		body: JSON.stringify({ name, category, description, instance_type, max_points, score_type })
	});
}

export async function deleteChallenge(chall_id: number): Promise<any> {
	return api<any>(`/challenges`, {
		headers: { 'content-type': 'application/json' },
		method: 'DELETE',
		body: JSON.stringify({ chall_id })
	});
}

export async function updateChallenge(data: any): Promise<any> {
	return api<any>(`/challenges`, {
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

// The list endpoint already applies the event's ordering policy. Player responses
// omit sort_order, so preserve the received sequence, including category order.
export function groupByCategory<T extends { category?: string; sort_order?: number }>(
	list: T[],
	fixedOrder = false
): [string, T[]][] {
	const groups = new Map<string, T[]>();
	for (const item of list) {
		const category = item.category ?? 'Uncategorized';
		const items = groups.get(category);
		if (items) items.push(item);
		else groups.set(category, [item]);
	}
	if (fixedOrder) {
		for (const items of groups.values()) {
			const position = (item: T) =>
				item.sort_order && item.sort_order > 0 ? item.sort_order : Infinity;
			items.sort((a, b) => position(a) - position(b));
		}
	}
	return Array.from(groups);
}

// Keep every other category in its original slots and update all displaced
// positions together. Assigning only the moved card would create duplicate ranks.
export function moveChallenge<T extends { id: number; sort_order?: number }>(
	list: T[],
	categoryItems: T[],
	sourceId: number,
	targetId: number
) {
	const from = categoryItems.findIndex((item) => item.id === sourceId);
	const to = categoryItems.findIndex((item) => item.id === targetId);
	if (from < 0 || to < 0 || from === to) return null;
	const targetOrder = categoryItems[to].sort_order;
	const order = targetOrder && targetOrder > 0 ? targetOrder : to + 1;
	const ids = new Set(categoryItems.map((item) => item.id));
	const moved = [...categoryItems];
	const [source] = moved.splice(from, 1);
	moved.splice(to, 0, source);
	let index = 0;
	const updated = list.map((item) => {
		if (!ids.has(item.id)) return item;
		const current = index++;
		return { ...moved[current], sort_order: current + 1 };
	});
	return { updated, order };
}
