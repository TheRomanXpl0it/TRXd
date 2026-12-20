import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '$lib/api';
import { getScoreboard } from '$lib/scoreboard';

vi.mock('$lib/api', () => ({ api: vi.fn() }));

describe('scoreboard pages', () => {
	beforeEach(() => vi.clearAllMocks());

	it('gets the leader and page two in one bounded request', async () => {
		const teams = Array.from({ length: 23 }, (_, id) => ({ id, score: 50 - id }));
		vi.mocked(api).mockResolvedValueOnce({ teams, total: teams.length });
		const page = await getScoreboard(2);
		expect(api).toHaveBeenCalledExactlyOnceWith('/scoreboard?offset=0&limit=40');
		expect(page.data).toEqual(teams.slice(20));
		expect(page.leader).toBe(50);
		expect(page.pagination).toEqual({ total: 23, page: 2, per_page: 20, pages: 2 });
	});

	it('keeps later pages bounded and supports a single-row leader lookup', async () => {
		vi.mocked(api).mockResolvedValueOnce({ teams: [{ score: 4 }], total: 181 });
		expect((await getScoreboard(10)).leader).toBeUndefined();
		expect(api).toHaveBeenCalledWith('/scoreboard?offset=180&limit=20');
		vi.mocked(api).mockResolvedValueOnce({ teams: [{ score: 700 }], total: 181 });
		expect((await getScoreboard(1, 1)).leader).toEqual(700);
		expect(api).toHaveBeenCalledWith('/scoreboard?offset=0&limit=1');
	});

	it('keeps an empty response empty', async () => {
		vi.mocked(api).mockResolvedValueOnce({ teams: null, total: 0 });
		expect(await getScoreboard(2)).toMatchObject({ data: [], leader: undefined });
	});
});
