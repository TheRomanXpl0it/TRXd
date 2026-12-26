import { screen, waitFor } from '@testing-library/svelte';
import { renderWithProviders } from '../../../render';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ChallengeFilters from '$lib/components/challenges/ChallengeFilters.svelte';

describe('ChallengeFilters Component', () => {
	const defaultProps = {
		search: '',
		filterTags: [],
		allTags: ['easy', 'medium', 'hard']
	};

	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('renders search input with correct aria-label', async () => {
		renderWithProviders(ChallengeFilters, { props: defaultProps });

		const searchInput = await screen.findByRole('textbox', { name: /search challenges/i });
		expect(searchInput).toBeInTheDocument();
	});

	it('updates search value when typing', async () => {
		const user = userEvent.setup();

		renderWithProviders(ChallengeFilters, {
			props: { ...defaultProps, search: '' }
		});

		const searchInput = await screen.findByRole('textbox', { name: /search challenges/i });
		await user.type(searchInput, 'test challenge');

		expect(searchInput).toHaveValue('test challenge');
	});

	it('shows clear search button when search has value', async () => {
		renderWithProviders(ChallengeFilters, {
			props: { ...defaultProps, search: 'test' }
		});

		const clearButton = await screen.findByRole('button', { name: /clear search/i });
		expect(clearButton).toBeInTheDocument();
	});

	it('does not show clear search button when search is empty', async () => {
		renderWithProviders(ChallengeFilters, {
			props: { ...defaultProps, search: '' }
		});

		// Wait for component to fully render, then check absence
		await screen.findByRole('textbox', { name: /search challenges/i });
		const clearButton = screen.queryByRole('button', { name: /clear search/i });
		expect(clearButton).not.toBeInTheDocument();
	});

	it('clears search when clear button is clicked', async () => {
		const user = userEvent.setup();

		renderWithProviders(ChallengeFilters, {
			props: { ...defaultProps, search: 'test search' }
		});

		const clearButton = await screen.findByRole('button', { name: /clear search/i });
		await user.click(clearButton);

		const searchInput = await screen.findByRole('textbox', { name: /search challenges/i });
		expect(searchInput).toHaveValue('');
	});

	it('renders tags filter icon button', async () => {
		renderWithProviders(ChallengeFilters, { props: defaultProps });

		expect(await screen.findByRole('button', { name: /filter by tags/i })).toBeInTheDocument();
	});

	it('clears selected tags and search together, then restores focus to search', async () => {
		const user = userEvent.setup();
		renderWithProviders(ChallengeFilters, {
			props: { ...defaultProps, filterTags: ['easy'], search: 'web' }
		});

		await user.click(await screen.findByRole('button', { name: /clear all filters/i }));
		const input = screen.getByRole('textbox', { name: /search challenges/i });
		expect(input).toHaveValue('');
		expect(input).toHaveFocus();
		expect(screen.getByRole('button', { name: 'Filter by tags' })).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /clear all filters/i })).not.toBeInTheDocument();
	});

	it('hides the clear filters button when no tags are selected', async () => {
		renderWithProviders(ChallengeFilters, { props: defaultProps });

		// Wait for component to fully render
		await screen.findByRole('textbox', { name: /search challenges/i });
		expect(screen.queryByRole('button', { name: /clear all filters/i })).not.toBeInTheDocument();
	});

	it('renders all available tags in tags popover', async () => {
		const user = userEvent.setup();

		renderWithProviders(ChallengeFilters, { props: defaultProps });

		const tagsButton = await screen.findByRole('button', { name: /filter by tags/i });
		await user.click(tagsButton);

		expect(await screen.findByText('easy')).toBeInTheDocument();
		expect(await screen.findByText('medium')).toBeInTheDocument();
		expect(await screen.findByText('hard')).toBeInTheDocument();
	});

	it('has search input in tags popover', async () => {
		const user = userEvent.setup();

		renderWithProviders(ChallengeFilters, { props: defaultProps });

		const tagsButton = await screen.findByRole('button', { name: /filter by tags/i });
		await user.click(tagsButton);

		expect(await screen.findByPlaceholderText(/search tags/i)).toBeInTheDocument();
	});

	it('does not render hidden challenge toggle when canSeeHidden is false', async () => {
		renderWithProviders(ChallengeFilters, {
			props: { ...defaultProps, canSeeHidden: false }
		});

		await screen.findByRole('textbox', { name: /search challenges/i });
		expect(screen.queryByTestId('toggle-hidden-challenges')).not.toBeInTheDocument();
	});

	it('renders hidden challenge toggle when canSeeHidden is true and toggles state', async () => {
		const user = userEvent.setup();
		let showHidden = true;

		renderWithProviders(ChallengeFilters, {
			props: {
				...defaultProps,
				canSeeHidden: true,
				get showHidden() {
					return showHidden;
				},
				set showHidden(val: boolean) {
					showHidden = val;
				}
			}
		});

		await waitFor(() =>
			expect(screen.getByTestId('toggle-hidden-challenges')).toHaveAttribute('data-state', 'closed')
		);
		const toggleButton = screen.getByTestId('toggle-hidden-challenges');
		expect(toggleButton).toBeInTheDocument();
		expect(toggleButton).toHaveAttribute('aria-label', 'Hide hidden challenges');

		await user.click(toggleButton);
		expect(showHidden).toBe(false);
	});

	it('keeps the toolbar focused on searching and filtering', () => {
		renderWithProviders(ChallengeFilters, { props: defaultProps });

		expect(screen.getByRole('textbox', { name: 'Search challenges' })).toBeVisible();
		expect(screen.getByRole('button', { name: 'Filter by tags' })).toBeVisible();
		expect(screen.queryByRole('button', { name: /grid view|split view/i })).toBeNull();
	});
});
