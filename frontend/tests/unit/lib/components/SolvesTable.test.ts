import { screen, fireEvent } from '@testing-library/svelte';
import { renderWithProviders } from '../../render';
import { tick } from 'svelte';
import { describe, it, expect } from 'vitest';
import SolvesTable from '$lib/components/SolvesTable.svelte';

const solves = [
	{ id: 1, name: 'X', category: 'Web', points: 50, timestamp: '2024-01-02T00:00:00Z' },
	{ id: 2, name: 'Y', category: 'Pwn', points: 150, timestamp: '2024-01-01T00:00:00Z' }
];

describe('Player solves', () => {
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
