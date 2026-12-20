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

type StandingsPage = PaginatedResponse<Ranking> & { leader?: number };

export async function getScoreboard(page = 1, limit = 20): Promise<StandingsPage> {
	// Page two previously fetched both pages separately to calculate the gap to first.
	// Keep the request bounded for all later pages.
	const combined = page === 2;
	const offset = combined ? 0 : (page - 1) * limit;
	const response = await api<{ total: number; teams: Ranking[] }>(
		`/scoreboard?offset=${offset}&limit=${combined ? 2 * limit : limit}`
	);
	const rows = response.teams ?? [];
	return {
		success: true,
		data: combined ? rows.slice(limit) : rows,
		leader: page <= 2 ? rows[0]?.score : undefined,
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
