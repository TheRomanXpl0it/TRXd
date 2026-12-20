import type { Challenge } from '$lib/types';
import { hour } from '$lib/utils/score-history';

// Keep the clock and the score history stable while a designer edits the event.
export const started = Date.now() - 12 * hour;

const teams = [
	{ id: 1, name: 'Paper Tigers', country: 'ITA', score: 1720 },
	{ id: 2, name: 'Night Shift', country: 'GBR', score: 1580 },
	{ id: 3, name: 'Orion', country: 'USA', score: 1340 },
	{ id: 4, name: 'First Light', country: 'ITA', score: 1150 }
];

const history = teams.map((team, i) => ({
	team_id: team.id,
	team_name: team.name,
	submissions: Array.from({ length: 10 }, (_, j) => ({
		timestamp: started + Math.round((j + 1 + ((i + j) % 4) / 3) * hour),
		score: Math.round((team.score * (j + 1)) / 10),
		first_blood: j === 2 * i
	}))
}));

const challenges: Challenge[] = [
	['Web', 'Paper Planes', 'Warmup', 'Postcard', 'Moonrise'],
	['Forensics', 'Signal Box', 'After Hours', 'Long Exposure', 'Dark Room'],
	['Misc', 'City Lights', 'First Contact', 'Wayfinder', 'Star Map']
].flatMap(([category, ...names], group) =>
	names.map((name, i) => ({
		id: group * names.length + i + 1,
		name,
		category,
		authors: ['Orion'],
		description: 'Explore the clues and submit the flag to earn points for your team.',
		points: [100, 200, 350, 500][i],
		score_type: 'Dynamic' as const,
		instance: false,
		solves: [94, 38, 21, 6][i],
		solved: i === 0 && group < 2,
		tags: [['Easy', 'Medium', 'Medium', 'Hard'][i]]
	}))
);

// The preview build aliases $lib/api to this module. Nothing is sent to TRXd.
export async function api(endpoint: string, init?: RequestInit) {
	if (init?.method && init.method !== 'GET') throw new Error('Preview is read-only.');
	const route = endpoint.split('?')[0];
	if (route === '/scoreboard') return { total: teams.length, teams };
	if (route === '/scoreboard/graph') return history;
	if (route === '/challenges') return challenges;
	if (route.endsWith('/solves')) {
		return teams.map(({ id, name }) => ({
			id,
			name,
			timestamp: new Date(started + id * hour).toISOString(),
			first_blood: id === 1
		}));
	}
	throw new Error('No preview data for this page.');
}
