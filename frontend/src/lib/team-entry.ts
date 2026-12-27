import { api } from '$lib/api';
import type { BaseResponse } from '$lib/types';

export async function joinTeam(name: string, password: string): Promise<BaseResponse> {
	return api<BaseResponse>(`/teams/join`, {
		headers: { 'content-type': 'application/json' },
		method: 'POST',
		body: JSON.stringify({ name, password })
	});
}

export async function createTeam(name: string, password: string): Promise<BaseResponse> {
	return api<BaseResponse>(`/teams/register`, {
		headers: { 'content-type': 'application/json' },
		method: 'POST',
		body: JSON.stringify({ name, password })
	});
}
