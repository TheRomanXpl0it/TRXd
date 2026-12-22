import { api } from '$lib/api';
import type { Flag } from '$lib/types';

export async function deleteFlags(flags: Flag[], chall_id: number) {
	const requests = flags.map((f) => {
		if (f.flag !== '')
			return api<void>('/flags', {
				method: 'DELETE',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ flag: f.flag, chall_id })
			});
	});
	return Promise.all(requests.filter(Boolean));
}

export async function createFlags(flags: Flag[], chall_id: number) {
	const requests = flags.map((f) => {
		if (f.flag !== '')
			return api<void>('/flags', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ flag: f.flag, regex: !!f.regex, chall_id })
			});
	});
	return Promise.all(requests.filter(Boolean));
}

export async function updateFlag(previous: Flag, next: Flag, chall_id: number) {
	return api<void>('/flags', {
		method: 'PATCH',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			chall_id,
			flag: previous.flag,
			new_flag: previous.flag !== next.flag ? next.flag : undefined,
			regex: previous.regex !== next.regex ? next.regex : undefined
		})
	});
}
