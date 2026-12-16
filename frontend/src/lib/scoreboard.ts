import { api } from '$lib/api';
import type { PaginatedResponse, Team } from '$lib/types';

export type Ranking = Pick<Team, 'id' | 'name' | 'country' | 'badges'> & { score: number };

export type Timestamp = string | number | Date;
export interface ScoreHistory {
	team_id?: number;
	team_name?: string;
	submissions?: {
		timestamp: Timestamp;
		score: number;
		first_blood?: boolean;
	}[];
	// Earlier versions returned team fields and solve tuples.
	id?: number;
	name?: string;
	solves?: [number, number, Timestamp][];
}

export async function getScoreboard(page = 1, limit = 20): Promise<PaginatedResponse<Ranking>> {
	const offset = (page - 1) * limit;
	const response = await api<{ total: number; teams: Ranking[] }>(
		`/scoreboard?offset=${offset}&limit=${limit}`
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

export async function getGraphData(): Promise<ScoreHistory[]> {
	return (await api<ScoreHistory[]>('/scoreboard/graph')) ?? [];
}
