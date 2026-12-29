import { fireEvent, screen, waitFor } from '@testing-library/svelte';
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
import { QueryClient } from '@tanstack/svelte-query';
import { adminInstancesKey } from '$lib/utils/admin-instances';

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
	].map((item, index) => ({
		...item,
		sort_order: index + 1,
		description: '',
		score_type: 'Dynamic' as const,
		tags: [],
		authors: [],
		instance: false
	}));

	beforeEach(() => {
		vi.clearAllMocks();
		localStorage.clear();
		uiStore.collapsedAdminCategories = [];
		authState.user = { role: 'Admin' } as any;
		vi.mocked(getChallenges).mockResolvedValue(mockChallenges);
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

	it('keeps keyed rows and selection styles while a drag highlights another row', async () => {
		const user = userEvent.setup();
		vi.mocked(getChallenges).mockResolvedValue(
			mockChallenges.map((challenge) => ({ ...challenge, category: 'Web' }))
		);
		renderWithProviders(Page);

		const handle = await screen.findByRole('button', { name: 'Drag to reorder Web Chall 1' });
		const link = screen.getByRole('link', { name: 'Crypto Chall 1' });
		const source = handle.closest('tr')!;
		const target = link.closest('tr')!;
		expect(source).toHaveAttribute('id', 'challenge-row-1');
		expect(target).toHaveAttribute('id', 'challenge-row-2');
		expect(source).toHaveAttribute('data-slot', 'table-row');
		expect(source.querySelectorAll('td[data-slot="table-cell"]')).toHaveLength(10);
		const actions = source.querySelectorAll('button[data-slot="button"]');
		expect(actions).toHaveLength(3);
		for (const action of actions) {
			expect(action).toHaveAttribute('type', 'button');
			expect(action).toHaveClass('size-8');
			expect(action).toBeEnabled();
		}
		expect(source).toHaveClass('border-b', 'hover:bg-teal-500/5');
		expect(link.closest('td')).toHaveClass('align-middle', 'whitespace-normal');

		await user.click(screen.getByRole('checkbox', { name: 'Select Web Chall 1' }));
		expect(source).toHaveClass('bg-teal-500/10', 'hover:bg-teal-500/15');
		expect(source).not.toHaveClass('hover:bg-teal-500/5');
		await fireEvent.dragStart(handle);
		await fireEvent.dragOver(link);
		expect(source).toHaveClass('opacity-40');
		expect(target).toHaveClass('ring-1', 'ring-teal-500', 'ring-inset');

		await fireEvent.dragEnd(handle);
		expect(source).not.toHaveClass('opacity-40');
		expect(target).not.toHaveClass('ring-1');
		expect(source).toHaveClass('bg-teal-500/10');
		expect(document.getElementById('challenge-row-1')).toBe(source);
		expect(updateChallengeOrder).not.toHaveBeenCalled();
	});

	it('lets authors retry a global position change across single-challenge categories', async () => {
		const user = userEvent.setup();
		authState.user = { role: 'Author' };
		vi.mocked(updateChallengeOrder).mockRejectedValueOnce(new Error('Unavailable'));
		renderWithProviders(Page);
		await user.click(await screen.findByRole('button', { name: 'Drag to reorder Web Chall 1' }));
		const input = await screen.findByRole('spinbutton', { name: 'Global position (1 to 2)' });
		const move = screen.getByRole('button', { name: 'Move challenge' });
		expect(input).toHaveValue(1);
		expect(move).toBeDisabled();
		await user.clear(input);
		expect(move).toBeDisabled();
		await user.type(input, '3');
		expect(move).toBeDisabled();
		await user.clear(input);
		await user.type(input, '2');
		expect(screen.getByText('After Crypto Chall 1 (Crypto)')).toBeVisible();
		expect(updateChallengeOrder).not.toHaveBeenCalled();

		await user.click(move);
		expect(updateChallengeOrder).toHaveBeenCalledWith(1, 2);
		expect(input).toHaveValue(2);
		expect(move).toBeEnabled();
		expect(screen.getByText('After Crypto Chall 1 (Crypto)')).toBeVisible();
		vi.mocked(getChallenges).mockResolvedValueOnce(
			mockChallenges.map((item, index) => ({ ...item, sort_order: 2 - index }))
		);
		await user.click(move);
		expect(updateChallengeOrder).toHaveBeenCalledTimes(2);
		await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
		expect(screen.getAllByRole('button', { name: /^Toggle .* category$/ })[0]).toHaveAccessibleName(
			'Toggle Crypto category'
		);
		expect(getConfigs).not.toHaveBeenCalled();
		await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'));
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

	it('leaves automatic order selected if saving the new setting fails', async () => {
		const user = userEvent.setup();
		vi.mocked(updateConfigs).mockRejectedValueOnce(new Error('Unavailable'));
		renderWithProviders(Page);
		const checkbox = await screen.findByRole('checkbox', { name: /disable automatic sorting/i });
		await waitFor(() => expect(checkbox).toBeEnabled());
		await user.click(checkbox);
		expect(updateConfigs).toHaveBeenCalledTimes(1);
		expect(checkbox).not.toBeChecked();
		expect(screen.getByText('Players see challenges sorted by points')).toBeVisible();
		await user.click(checkbox);
		expect(checkbox).toBeChecked();
		expect(screen.getByText('Players see this order')).toBeVisible();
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
		expect(visibleBtn.querySelector('svg')).toHaveClass('text-teal-700', 'dark:text-teal-400');
		expect(hiddenBtn).toBeInTheDocument();
		expect(hiddenBtn.querySelector('svg')).toHaveClass('text-amber-700', 'dark:text-amber-400');
	});

	it('asks for confirmation before hiding a challenge, including a cancel path', async () => {
		const user = userEvent.setup();
		renderWithProviders(Page);
		const hide = await screen.findByRole('button', {
			name: /visible\. click to hide web chall 1/i
		});
		await user.click(hide);
		expect(await screen.findByRole('dialog')).toHaveTextContent('Web Chall 1');
		await user.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(toggleChallengesHidden).not.toHaveBeenCalled();
		await waitFor(() => expect(document.body.style.pointerEvents).not.toBe('none'));
		await user.click(hide);
		await user.click(await screen.findByRole('button', { name: 'Hide' }));
		expect(toggleChallengesHidden).toHaveBeenCalledWith([1]);
		await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'));
	});

	it('lets authors manage challenges without requesting the admin-only setting', async () => {
		authState.user = { role: 'Author' };
		renderWithProviders(Page);
		expect(await screen.findByRole('button', { name: 'Edit Web Chall 1' })).toBeEnabled();
		expect(screen.queryByRole('checkbox', { name: /automatic sorting/ })).not.toBeInTheDocument();
		expect(getConfigs).not.toHaveBeenCalled();
	});

	it('preserves selected challenges on failure and clears them after a successful bulk update', async () => {
		const user = userEvent.setup();
		vi.mocked(toggleChallengesHidden).mockRejectedValueOnce(new Error('Unavailable'));
		renderWithProviders(Page);
		const web = await screen.findByRole('checkbox', { name: 'Select Web Chall 1' });
		const crypto = screen.getByRole('checkbox', { name: 'Select Crypto Chall 1' });
		await user.click(web);
		await user.click(crypto);
		const toggle = screen.getByRole('button', { name: 'Toggle hidden (2)' });
		await user.click(toggle);
		expect(toggleChallengesHidden).toHaveBeenCalledWith([1, 2]);
		expect(web).toBeChecked();
		expect(crypto).toBeChecked();
		await user.click(toggle);
		expect(toggleChallengesHidden).toHaveBeenCalledTimes(2);
		expect(web).not.toBeChecked();
		expect(crypto).not.toBeChecked();
		expect(toggle).not.toBeInTheDocument();
	});

	it.each([
		['Error deleting challenge: challenge has active instances', '/admin/instances'],
		[
			'Error deleting challenge: challenge has attachments left',
			'/admin/challenges/1/edit#attachments'
		],
		['Error deleting attachments', '/admin/challenges/1/edit#attachments'],
		['Error deleting instances', '/admin/instances']
	])('keeps the challenge and offers a way to review %s', async (message, destination) => {
		const user = userEvent.setup();
		vi.mocked(deleteChallenge).mockRejectedValueOnce(new Error(message));
		renderWithProviders(Page);
		await user.click(await screen.findByRole('button', { name: 'Delete Web Chall 1' }));
		const confirm = screen.getByRole('button', { name: 'Delete' });
		await user.click(confirm);
		expect(await screen.findByRole('alert')).toHaveTextContent(message);
		expect(screen.getByRole('link', { name: /^Review / })).toHaveAttribute('href', destination);
		expect(confirm).toBeEnabled();
		expect(deleteChallenge).toHaveBeenCalledOnce();
		expect(getChallenges).toHaveBeenCalledOnce();
		await user.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(await screen.findByRole('link', { name: 'Web Chall 1' })).toBeVisible();
		await user.click(screen.getByRole('button', { name: 'Delete Crypto Chall 1' }));
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});

	it('removes a deleted challenge even if the follow-up read fails', async () => {
		const user = userEvent.setup();
		const remove = vi.spyOn(QueryClient.prototype, 'removeQueries');
		renderWithProviders(Page);
		await user.click(await screen.findByRole('button', { name: 'Delete Web Chall 1' }));
		const dialog = await screen.findByRole('dialog');
		expect(dialog).toHaveTextContent('Web Chall 1');
		expect(dialog).toHaveTextContent('stop all active instances');
		expect(dialog).toHaveTextContent('remove its attachments');
		expect(deleteChallenge).not.toHaveBeenCalled();
		vi.mocked(getChallenges).mockRejectedValueOnce(new Error('Unavailable'));
		await user.click(screen.getByRole('button', { name: 'Delete' }));
		expect(deleteChallenge).toHaveBeenCalledWith(1);
		expect(remove).toHaveBeenCalledWith({ queryKey: adminInstancesKey });
		expect(remove).toHaveBeenCalledWith({ queryKey: ['challenges'], type: 'inactive' });
		expect(remove).toHaveBeenCalledWith({ queryKey: ['challenge-solves', 1] });
		remove.mockRestore();
		expect(await screen.findByRole('alert')).toHaveTextContent('Unavailable');
		expect(screen.queryByText('Web Chall 1')).not.toBeInTheDocument();
		expect(screen.getByText('Crypto Chall 1')).toBeVisible();
		await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'));
	});
});
