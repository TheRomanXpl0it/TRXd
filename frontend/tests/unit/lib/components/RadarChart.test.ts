import { screen, fireEvent } from '@testing-library/svelte';
import { renderWithProviders } from '../../render';
import { describe, expect, it, vi } from 'vitest';
import CategoryBreakdown from '$lib/components/CategoryBreakdown.svelte';

const categories = [
	{ category: 'Web', total: 4, solved: 2, percent: 50 },
	{ category: 'Forensics', total: 2, solved: 2, percent: 100 },
	{ category: 'Pwn', total: 3, solved: 0, percent: 0 }
];

describe('Profile category breakdown', () => {
	it('renders one empty state when category data is unavailable', () => {
		renderWithProviders(CategoryBreakdown, {
			props: { categories: [], loading: false, onSelect: vi.fn() }
		});
		expect(screen.getByText('No category solve data available')).toBeInTheDocument();
		expect(screen.queryByRole('img')).not.toBeInTheDocument();
	});

	it('uses progress bars without a degenerate radar for two categories', () => {
		renderWithProviders(CategoryBreakdown, {
			props: { categories: categories.slice(0, 2), loading: false, onSelect: vi.fn() }
		});
		expect(
			screen.queryByRole('img', { name: 'Category completion radar chart' })
		).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: /Web: 2 of 4 solved/ })).toBeEnabled();
	});

	it('links the radar and the complete category names with keyboard-accessible solve filters', async () => {
		const onSelect = vi.fn();
		renderWithProviders(CategoryBreakdown, { props: { categories, loading: false, onSelect } });
		expect(
			screen.getByRole('img', { name: 'Category completion radar chart' })
		).toBeInTheDocument();
		const buttons = screen.getAllByRole('button');
		expect(buttons[0]).toHaveAccessibleName('Forensics: 2 of 2 solved (100%)');
		expect(buttons[2]).toBeDisabled();
		await fireEvent.click(buttons[1]);
		expect(onSelect).toHaveBeenCalledWith('Web');
	});
});
