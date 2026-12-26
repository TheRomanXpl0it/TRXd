import { screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../render';
import Standings from '$lib/components/scoreboard/Standings.svelte';
import SolvesTable from '$lib/components/SolvesTable.svelte';
import ProfileStats from '$lib/components/ProfileStats.svelte';

function expectDecorations(container: HTMLElement, count: number) {
	const bars = container.querySelectorAll('[data-slot="skeleton"]');
	expect(bars).toHaveLength(count);
	for (const bar of bars) {
		expect(bar).toHaveAttribute('aria-hidden', 'true');
		expect(bar).toBeEmptyDOMElement();
	}
}

describe('Loading placeholders', () => {
	it('keeps the rankings status outside the decorative cells', async () => {
		const props = { rows: [], offset: 0, userMode: false, refreshing: false };
		const { container, rerender } = renderWithProviders(Standings, { ...props, loading: true });
		const status = screen.getByRole('status', { name: 'Loading rankings' });
		expect(container.querySelectorAll('[data-loading-row]')).toHaveLength(4);
		expectDecorations(container, 24);

		await rerender({ ...props, loading: false });
		expect(status).not.toBeInTheDocument();
		expectDecorations(container, 0);
		expect(screen.getByText('No data yet')).toBeInTheDocument();
	});

	it('replaces desktop and mobile solve placeholders with the empty state', async () => {
		const { container, rerender } = renderWithProviders(SolvesTable, { loading: true });
		const rows = container.querySelectorAll('[data-loading-row]');
		expect(rows).toHaveLength(3);
		for (const row of rows) {
			expect(row.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(7);
		}
		expectDecorations(container, 21);

		await rerender({ loading: false });
		expect(container.querySelector('[data-loading-row]')).toBeNull();
		expect(screen.getByText('No solves yet')).toBeInTheDocument();
	});

	it('preserves the heights of the profile activity bars', async () => {
		const props = { solves: [], categories: [], history: [], unavailable: false };
		const { container, rerender } = renderWithProviders(ProfileStats, { ...props, loading: true });
		expectDecorations(container, 18);
		const bars = container.querySelectorAll<HTMLElement>('[data-slot="skeleton"][style]');
		expect(bars).toHaveLength(12);
		expect(bars[0].style.height).toBe('20%');
		expect(bars[11].style.height).toBe('97%');

		await rerender({ ...props, loading: false });
		expectDecorations(container, 0);
	});
});
