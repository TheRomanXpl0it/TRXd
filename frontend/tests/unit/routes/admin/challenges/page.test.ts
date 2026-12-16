import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderWithProviders } from '../../../render';
import Page from '../../../../../src/routes/admin/challenges/+page.svelte';
import {
	getChallenges,
	deleteChallenge,
	toggleChallengesHidden,
	updateChallengeOrder
} from '$lib/challenges';
import { getConfigs, updateConfigs } from '$lib/config';
import { authState } from '$lib/stores/auth';
import { uiStore } from '$lib/stores/ui.svelte';

vi.mock('$lib/config', () => ({
	getConfigs: vi.fn(),
	updateConfigs: vi.fn()
}));

vi.mock('$lib/challenges', async (importOriginal) => {
	const actual = await importOriginal<typeof import('$lib/challenges')>();
	return {
		...actual,
		getChallenges: vi.fn(),
		deleteChallenge: vi.fn(),
		toggleChallengesHidden: vi.fn(),
		updateChallengeOrder: vi.fn()
	};
});

vi.mock('svelte-sonner', () => ({
	toast: {
		success: vi.fn(),
		error: vi.fn()
	}
}));

describe('Admin Challenges Page', () => {
	const mockChallenges = [
		{ id: 1, name: 'Web Chall 1', category: 'Web', points: 100, solves: 5, hidden: false },
		{ id: 2, name: 'Crypto Chall 1', category: 'Crypto', points: 200, solves: 2, hidden: true }
	];

	beforeEach(() => {
		vi.clearAllMocks();
		localStorage.clear();
		uiStore.collapsedAdminCategories = [];
		authState.user = { role: 'Admin' } as any;
		vi.mocked(getChallenges).mockResolvedValue(mockChallenges as any);
		vi.mocked(getConfigs).mockResolvedValue([]);
		vi.mocked(updateConfigs).mockResolvedValue({});
	});

	it('groups challenges by category and renders headers with counts', async () => {
		renderWithProviders(Page);

		const link = await screen.findByRole('link', { name: 'Web Chall 1' });
		expect(link).toBeInTheDocument();
		expect(link).toHaveAttribute('href', '/challenges?id=1');
		expect(link.className).toContain('no-underline');
		expect(link.className).toContain('hover:underline');
		expect(screen.getByText('Crypto Chall 1')).toBeInTheDocument();

		expect(screen.getByRole('button', { name: 'Toggle Web category' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Toggle Crypto category' })).toBeInTheDocument();
	});

	it('collapses category challenges on click and persists to localStorage', async () => {
		const user = userEvent.setup();
		renderWithProviders(Page);

		expect(await screen.findByText('Web Chall 1')).toBeInTheDocument();

		const webToggle = screen.getByRole('button', { name: 'Toggle Web category' });
		expect(webToggle).toHaveAttribute('aria-expanded', 'true');

		await user.click(webToggle);

		await waitFor(() => {
			expect(screen.queryByText('Web Chall 1')).not.toBeInTheDocument();
			expect(screen.getByText('Crypto Chall 1')).toBeInTheDocument();
		});
		expect(webToggle).toHaveAttribute('aria-expanded', 'false');

		const stored = JSON.parse(localStorage.getItem('collapsed-admin-categories') || '[]');
		expect(stored).toContain('Web');

		// Click again to re-expand
		await user.click(webToggle);

		await waitFor(() => {
			expect(screen.getByText('Web Chall 1')).toBeInTheDocument();
		});
		expect(webToggle).toHaveAttribute('aria-expanded', 'true');

		const storedAfter = JSON.parse(localStorage.getItem('collapsed-admin-categories') || '[]');
		expect(storedAfter).not.toContain('Web');
	});

	it('renders author tags in their own dedicated column', async () => {
		vi.mocked(getChallenges).mockResolvedValue([
			{
				id: 1,
				name: 'Web Chall 1',
				category: 'Web',
				author_tags: ['private-hint', 'sec-note'],
				points: 100,
				solves: 0,
				hidden: false
			}
		] as any);

		renderWithProviders(Page);

		expect(await screen.findByText('private-hint')).toBeInTheDocument();
		expect(screen.getByText(/author tags/i)).toBeInTheDocument();
		expect(screen.getByText('sec-note')).toBeInTheDocument();
	});

	it('renders desktop drag handles with accessible drag label', async () => {
		vi.mocked(getChallenges).mockResolvedValue([
			{ id: 10, name: 'Web Chall 1', category: 'Web', points: 100, solves: 5, hidden: false },
			{ id: 11, name: 'Web Chall 2', category: 'Web', points: 200, solves: 2, hidden: false }
		] as any);

		renderWithProviders(Page);

		const handle = await screen.findByRole('button', { name: 'Drag to reorder Web Chall 1' });
		expect(handle).toBeInTheDocument();
		expect(handle).toHaveAttribute('draggable', 'true');
	});

	it('shows disable automatic sorting checkbox and bolds label when enabled', async () => {
		vi.mocked(getConfigs).mockResolvedValue([{ key: 'chall-fixed-order', value: 'false' }] as any);

		renderWithProviders(Page);

		const checkbox = await screen.findByRole('checkbox', {
			name: /disable automatic sorting by points/i
		});
		const label = screen.getByText('Disable automatic sorting by points');
		await waitFor(() => expect(checkbox).toBeEnabled());
		expect(checkbox).not.toBeChecked();
		expect(label.className).not.toContain('font-bold');

		await userEvent.click(checkbox);
		expect(updateConfigs).toHaveBeenCalledWith({ key: 'chall-fixed-order', value: 'true' });
	});

	it('renders checkbox label in bold when automatic sorting is disabled (fixed order enabled)', async () => {
		vi.mocked(getConfigs).mockResolvedValue([{ key: 'chall-fixed-order', value: 'true' }] as any);

		renderWithProviders(Page);

		const checkbox = await screen.findByRole('checkbox', {
			name: /disable automatic sorting by points/i
		});
		const label = screen.getByText('Disable automatic sorting by points');
		await waitFor(() => expect(checkbox).toBeChecked());
		expect(label.className).toContain('font-bold');
		expect(screen.getByText('Players see this order')).toBeInTheDocument();
	});

	it('keeps the list usable and retries an unavailable ordering setting on refresh', async () => {
		vi.mocked(getConfigs)
			.mockRejectedValueOnce(new Error('Unavailable'))
			.mockResolvedValueOnce([{ key: 'chall-fixed-order', value: true }]);
		renderWithProviders(Page);
		await screen.findByText('Web Chall 1');
		const checkbox = screen.getByRole('checkbox', { name: /disable automatic sorting by points/i });
		expect(checkbox).toBeDisabled();
		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));
		await waitFor(() => expect(checkbox).toBeChecked());
		expect(checkbox).toBeEnabled();
		expect(updateConfigs).not.toHaveBeenCalled();
	});

	it('renders tags column before author tags and renders eye visibility icons', async () => {
		vi.mocked(getChallenges).mockResolvedValue([
			{
				id: 1,
				name: 'Web Chall 1',
				category: 'Web',
				tags: ['web-intro'],
				author_tags: ['private-hint'],
				points: 100,
				solves: 0,
				hidden: false
			},
			{
				id: 2,
				name: 'Web Chall 2',
				category: 'Web',
				tags: ['crypto-hard'],
				author_tags: [],
				points: 200,
				solves: 0,
				hidden: true
			}
		] as any);

		renderWithProviders(Page);

		expect(await screen.findByText('web-intro')).toBeInTheDocument();
		expect(screen.getByRole('columnheader', { name: 'Tags' })).toBeInTheDocument();
		expect(screen.getByRole('columnheader', { name: 'Author tags' })).toBeInTheDocument();
		expect(screen.getByText('crypto-hard')).toBeInTheDocument();

		// Check selection checkbox on row
		expect(screen.getByRole('checkbox', { name: 'Select Web Chall 1' })).toBeInTheDocument();
		expect(screen.getByRole('checkbox', { name: 'Select Web Chall 2' })).toBeInTheDocument();

		// Check visible and hidden eye icons
		const visibleBtn = screen.getByRole('button', { name: /visible\. click to hide web chall 1/i });
		const hiddenBtn = screen.getByRole('button', { name: /hidden\. click to show web chall 2/i });
		expect(visibleBtn).toBeInTheDocument();
		expect(visibleBtn.querySelector('svg')).toHaveClass('text-green-500');
		expect(hiddenBtn).toBeInTheDocument();
		expect(hiddenBtn.querySelector('svg')).toHaveClass('text-amber-500');
	});

	it('toggles challenge visibility on eye button click after browser confirm', async () => {
		const confirmSpy = vi.spyOn(window, 'confirm');
		vi.mocked(getChallenges).mockResolvedValue([
			{
				id: 1,
				name: 'Web Chall 1',
				category: 'Web',
				points: 100,
				solves: 0,
				hidden: false
			}
		] as any);

		renderWithProviders(Page);

		const hideBtn = await screen.findByRole('button', {
			name: /visible\. click to hide web chall 1/i
		});
		expect(hideBtn).toBeInTheDocument();

		// Case 1: Admin cancels confirm
		confirmSpy.mockReturnValueOnce(false);
		await userEvent.click(hideBtn);
		expect(confirmSpy).toHaveBeenCalledWith('Are you sure you want to hide "Web Chall 1"?');
		expect(toggleChallengesHidden).not.toHaveBeenCalled();

		// Case 2: Admin accepts confirm
		confirmSpy.mockReturnValueOnce(true);
		await userEvent.click(hideBtn);
		expect(confirmSpy).toHaveBeenCalledWith('Are you sure you want to hide "Web Chall 1"?');
		expect(toggleChallengesHidden).toHaveBeenCalledWith([1]);

		confirmSpy.mockRestore();
	});
});
