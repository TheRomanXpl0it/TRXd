import { screen, fireEvent } from '@testing-library/svelte';
import { renderWithProviders } from '../../../render';
import { describe, it, expect } from 'vitest';
import TeamScoreboard from '$lib/components/team/TeamScoreboard.svelte';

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

describe('TeamScoreboard', () => {
	it('renders rows without a footer total', () => {
		renderWithProviders(TeamScoreboard, { props: { team } });
		expect(screen.queryByText('No solves yet.')).not.toBeInTheDocument();
		expect(screen.queryByText(/pts total/)).not.toBeInTheDocument();
		expect(screen.getByText('Alice')).toBeInTheDocument();
		expect(screen.getByText('Bob')).toBeInTheDocument();
	});

	it('sorts by clicking table headers', async () => {
		renderWithProviders(TeamScoreboard, { props: { team } });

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
