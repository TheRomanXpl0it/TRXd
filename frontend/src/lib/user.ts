import { api } from '$lib/api';
import type {
	User,
	UserListEntry,
	Team,
	PaginatedResponse,
	BaseResponse,
	PasswordResetResponse,
	SearchUsersResponse
} from '$lib/types';
import { getTeam, getTeamByEmail, getTeamByName, getTeams } from '$lib/team';
import { authState } from '$lib/stores/auth';

function soloUser(team: Team): User {
	return { ...team, role: team.role || 'User' };
}

function isUsersArrayResponse(response: SearchUsersResponse): response is { users: User[] } {
	return typeof response === 'object' && response !== null && 'users' in response;
}

function parseSearchUserResponse(response: SearchUsersResponse): User[] {
	if (Array.isArray(response)) {
		return response;
	}

	if (isUsersArrayResponse(response)) {
		return response.users ?? [];
	}

	return response ? [response] : [];
}

export async function getUsers(page = 1, limit = 20): Promise<PaginatedResponse<UserListEntry>> {
	if (authState.userMode) {
		const response = await getTeams(page, limit);
		return { ...response, data: response.data.map(soloUser) };
	}

	const offset = (page - 1) * limit;
	const response = await api<{ total: number; users: UserListEntry[] | null }>(
		`/users?offset=${offset}&limit=${limit}`
	);
	return {
		success: true,
		data: response.users ?? [],
		pagination: {
			total: response.total,
			page,
			per_page: limit,
			pages: Math.ceil(response.total / limit)
		}
	};
}

export async function getUserData(id: number, userMode = authState.userMode): Promise<User> {
	return userMode ? soloUser(await getTeam(id)) : api<User>(`/users/${id}`);
}

export async function updateUser(id: number, name: string, country: string): Promise<BaseResponse> {
	return api<BaseResponse>(`/users`, {
		headers: { 'content-type': 'application/json' },
		method: 'PATCH',
		body: JSON.stringify({ id, name, country })
	});
}

export async function updateUserRole(
	userId: number,
	role: 'Player' | 'Author'
): Promise<BaseResponse> {
	return api<BaseResponse>('/users/role', {
		headers: { 'content-type': 'application/json' },
		method: 'PATCH',
		body: JSON.stringify({ user_id: userId, new_role: role })
	});
}

export async function resetUserPassword(
	userId: number,
	newPassword?: string
): Promise<PasswordResetResponse> {
	return api<PasswordResetResponse>('/users/password', {
		headers: { 'content-type': 'application/json' },
		method: 'PATCH',
		body: JSON.stringify({ user_id: userId, new_password: newPassword || undefined })
	});
}

export async function getUserByEmail(email: string, signal?: AbortSignal): Promise<User[]> {
	if (authState.userMode) {
		const teams = await getTeamByEmail(email, signal);
		return teams.map(soloUser);
	}

	const response = await api<SearchUsersResponse>(
		`/users/search?email=${encodeURIComponent(email)}`,
		{ signal }
	);
	return parseSearchUserResponse(response);
}

export async function getUserByName(name: string, signal?: AbortSignal): Promise<User[]> {
	if (authState.userMode) {
		const teams = await getTeamByName(name, signal);
		return teams.map(soloUser);
	}

	const response = await api<SearchUsersResponse>(
		`/users/search?name=${encodeURIComponent(name)}`,
		{ signal }
	);
	return parseSearchUserResponse(response);
}
