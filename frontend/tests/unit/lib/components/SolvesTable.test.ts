import { screen, fireEvent } from '@testing-library/svelte';
import { renderWithProviders } from '../../render';
import { tick } from 'svelte';
import { describe, it, expect, vi } from 'vitest';
import SolvesTable from '$lib/components/SolvesTable.svelte';
import { solveHistory } from '$lib/utils/profile';

const solves = [
	{ id: 1, name: 'X', category: 'Web', points: 50, timestamp: '2024-01-02T00:00:00Z' },
	{ id: 2, name: 'Y', category: 'Pwn', points: 150, timestamp: '2024-01-01T00:00:00Z' }
];

describe('Player solves', () => {
	it('reuses chart order without reversing ties and follows a same-size refresh', async () => {
		const rows = [
			{ ...solves[0], name: 'First', timestamp: '2026-03-20T14:20:00.123456789Z' },
			{ ...solves[1], name: 'Oldest' },
			{ ...solves[0], name: 'Second', timestamp: '2026-03-20T14:20:00.123Z' },
			{ ...solves[0], name: 'Newest', timestamp: '2026-03-21T00:00:00Z' }
		];
		const history = solveHistory(rows);
		const { rerender } = renderWithProviders(SolvesTable, { solves: rows, history });
		const names = () => screen.getAllByRole('link').map((a) => a.textContent);
		const toggle = () => fireEvent.click(screen.getByRole('button', { name: 'Solved' }));
		expect(names()).toEqual(['Newest', 'First', 'Second', 'Oldest']);
		await toggle();
		expect(names()).toEqual(['Oldest', 'First', 'Second', 'Newest']);
		await toggle();
		expect(names()).toEqual(['Newest', 'First', 'Second', 'Oldest']);
		expect(history.map((row) => row.solve.name)).toEqual(['Oldest', 'First', 'Second', 'Newest']);

		const updated = [rows[1], rows[2], rows[0], { ...rows[3], name: 'Updated', category: 'Misc' }];
		await rerender({ solves: updated, history: solveHistory(updated) });
		expect(names()).toEqual(['Updated', 'Second', 'First', 'Oldest']);
		await fireEvent.change(screen.getByLabelText('Filter by category'), {
			target: { value: 'Misc' }
		});
		expect(names()).toEqual(['Updated']);
	});

	it('preserves timestamp ties and keeps undated solves visible in both directions', async () => {
		const history = [
			{ ...solves[0], name: 'First', timestamp: '2026-03-20T14:20:00.123456789Z' },
			{ ...solves[0], name: 'Undated', timestamp: 'invalid' },
			{ ...solves[0], name: 'Second', timestamp: '2026-03-20T14:20:00.123Z' },
			{ ...solves[0], name: 'Epoch', timestamp: '1970-01-01T00:00:00Z' }
		];
		const rows = [...history, { id: 5, name: 'Missing' }];
		renderWithProviders(SolvesTable, { solves: rows, history: solveHistory(history) });
		const names = () => screen.getAllByRole('link').map((a) => a.textContent);
		expect(names()).toEqual(['First', 'Second', 'Undated', 'Epoch', 'Missing']);
		await fireEvent.click(screen.getByRole('button', { name: 'Solved' }));
		expect(names()).toEqual(['Undated', 'Epoch', 'Missing', 'First', 'Second']);
		expect(history[0].name).toBe('First');
	});

	it('sorts and filters the whole history and returns to the first page after each change', async () => {
		const history = Array.from({ length: 41 }, (_, i) => ({
			id: i + 1,
			name: `Challenge ${i + 1}`,
			category: i % 2 ? 'Crypto' : 'Web',
			points: 100 + i,
			timestamp: new Date(Date.UTC(2026, 2, 20, 10, i)).toISOString()
		}));
		const chart = solveHistory(history);
		const parse = vi.spyOn(Date, 'parse');
		try {
			renderWithProviders(SolvesTable, { solves: history, history: chart });
			// Only visible rows need to parse their dates for the relative-time labels.
			expect(parse).not.toHaveBeenCalledWith(history[0].timestamp);
		} finally {
			parse.mockRestore();
		}
		const links = () => screen.getAllByRole('link');
		const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next solves' }));
		expect(links()).toHaveLength(20);
		expect(links()[0]).toHaveTextContent('Challenge 41');
		await next();
		expect(links()[0]).toHaveTextContent('Challenge 21');

		await fireEvent.click(screen.getByRole('button', { name: 'Points' }));
		expect(links()[0]).toHaveAttribute('href', '/challenges?id=1');
		await next();
		await fireEvent.change(screen.getByLabelText('Filter by category'), {
			target: { value: 'Web' }
		});
		expect(links()).toHaveLength(20);
		expect(links()[0]).toHaveAttribute('href', '/challenges?id=1');
		await next();
		expect(links()).toHaveLength(1);
		expect(links()[0]).toHaveTextContent('Challenge 41');
		await fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
		expect(links()[0]).toHaveAttribute('href', '/challenges?id=1');
	});

	it('sorts by clicking headers', async () => {
		renderWithProviders(SolvesTable, { props: { solves } });

		await tick();

		// Initially sorted by timestamp desc: X (newer) before Y (older)
		let rows = screen.getAllByRole('row');
		expect(rows[1]).toHaveTextContent('X');
		expect(rows[2]).toHaveTextContent('Y');

		// Click points header -> sorts asc by points (X: 50, Y: 150)
		const pointsHeader = screen.getByRole('button', { name: 'Points' });
		await fireEvent.click(pointsHeader);
		await tick();

		// Click points header again -> sorts desc by points (Y: 150, X: 50)
		await fireEvent.click(pointsHeader);
		await tick();

		rows = screen.getAllByRole('row');
		expect(rows[1]).toHaveTextContent('Y');
		expect(rows[2]).toHaveTextContent('X');
	});
});

const team = {
	name: 'CyberCats',
	members: [
		{ id: 10, name: 'Alice' },
		{ id: 11, name: 'Bob' }
	],
	solves: [
		{
			id: 1,
			name: 'A',
			category: 'Web',
			points: 100,
			user_id: 11,
			timestamp: '2024-01-02T00:00:00Z'
		},
		{
			id: 2,
			name: 'B',
			category: 'Crypto',
			points: 200,
			user_id: 10,
			timestamp: '2024-01-01T00:00:00Z'
		}
	]
};

describe('Team solves', () => {
	it('renders rows without a footer total', () => {
		renderWithProviders(SolvesTable, { props: { members: team.members, solves: team.solves } });
		expect(screen.queryByText('No solves yet.')).not.toBeInTheDocument();
		expect(screen.queryByText(/pts total/)).not.toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Alice' })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Bob' })).toBeInTheDocument();
		expect(screen.queryByLabelText('Solve range')).not.toBeInTheDocument();
	});

	it('sorts by clicking table headers', async () => {
		renderWithProviders(SolvesTable, { props: { members: team.members, solves: team.solves } });

		// Default sort by timestamp desc => A (newer) first
		const rowsBefore = screen.getAllByRole('row');
		expect(rowsBefore.some((r) => r.textContent?.includes('A'))).toBe(true);

		// Click Points header to sort by points asc->desc
		const points = screen.getByRole('button', { name: 'Points' });
		await fireEvent.click(points);
		expect(points.closest('th')).toHaveAttribute('aria-sort', 'ascending');
		await fireEvent.click(points);
		expect(points.closest('th')).toHaveAttribute('aria-sort', 'descending');
		// Now the 200 should be before 100
		const tbody = document.querySelector('tbody');
		const firstRowText = tbody?.querySelector('tr')?.textContent || '';
		expect(firstRowText).toContain('B');
	});
});
