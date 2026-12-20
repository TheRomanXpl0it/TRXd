import { api } from '$lib/api';
import type {
	Team,
	PaginatedResponse,
	BaseResponse,
	PasswordResetResponse,
	SearchTeamsResponse
} from '$lib/types';

function isTeamsArrayResponse(response: SearchTeamsResponse): response is { teams: Team[] } {
	return typeof response === 'object' && response !== null && 'teams' in response;
}

function parseSearchTeamResponse(response: SearchTeamsResponse): Team[] {
	if (Array.isArray(response)) {
		return response;
	}

	if (isTeamsArrayResponse(response)) {
		return response.teams ?? [];
	}

	return response ? [response] : [];
}

export async function getTeams(page = 1, limit = 20): Promise<PaginatedResponse<Team>> {
	const offset = (page - 1) * limit;
	const response = await api<{ total: number; teams: Team[] | null }>(
		`/teams?offset=${offset}&limit=${limit}`
	);
	return {
		success: true,
		data: response.teams ?? [],
		pagination: {
			total: response.total,
			page,
			per_page: limit,
			pages: Math.ceil(response.total / limit)
		}
	};
}

export async function getTeam(id: number): Promise<Team> {
	return api<Team>(`/teams/${id}`);
}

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

export async function updateTeam(
	id: number,
	name: string,
	country: string,
	tags: string[] = []
): Promise<BaseResponse> {
	return api<BaseResponse>(`/teams`, {
		headers: { 'content-type': 'application/json' },
		method: 'PATCH',
		body: JSON.stringify({ id, name, country, tags })
	});
}

export async function resetTeamPassword(
	teamId: number,
	newPassword?: string
): Promise<PasswordResetResponse> {
	return api<PasswordResetResponse>('/teams/password', {
		headers: { 'content-type': 'application/json' },
		method: 'PATCH',
		body: JSON.stringify({ team_id: teamId, new_password: newPassword || undefined })
	});
}

export async function getTeamInviteToken(): Promise<{ token: string }> {
	return api<{ token: string }>('/teams/join');
}

export async function joinTeamWithToken(token: string): Promise<BaseResponse> {
	return api<BaseResponse>(`/teams/join?token=${encodeURIComponent(token)}`);
}

export async function getTeamByEmail(email: string, signal?: AbortSignal): Promise<Team[]> {
	const response = await api<SearchTeamsResponse>(
		`/teams/search?email=${encodeURIComponent(email)}`,
		{ signal }
	);
	// The endpoint returns one match per member. Keep the highest ranked match for each team.
	const teams = new Map<number, Team>();
	for (const match of parseSearchTeamResponse(response)) {
		if (!teams.has(match.id)) teams.set(match.id, match);
	}
	return [...teams.values()];
}

export async function getTeamByName(name: string, signal?: AbortSignal): Promise<Team[]> {
	const response = await api<SearchTeamsResponse>(
		`/teams/search?name=${encodeURIComponent(name)}`,
		{ signal }
	);
	return parseSearchTeamResponse(response);
}
