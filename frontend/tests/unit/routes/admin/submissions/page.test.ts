import { randomUUID } from 'node:crypto';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders as render } from '../../../render';
import { deleteSubmission, getSubmissions } from '$lib/challenges';
import { authState } from '$lib/stores/auth';
import { showError } from '$lib/utils/toast';
import Page from '../../../../../src/routes/admin/submissions/+page.svelte';

vi.mock('$lib/stores/auth', () => ({
	authState: { user: { role: 'Admin' }, userMode: false }
}));
vi.mock('$lib/challenges', () => ({
	getSubmissions: vi.fn(),
	deleteSubmission: vi.fn()
}));
vi.mock('$lib/utils/toast', () => ({
	showSuccess: vi.fn(),
	showError: vi.fn()
}));

const submissions = (['Correct', 'Wrong'] as const).map((status, index) => ({
	id: index + 10,
	user_id: 3,
	user_name: 'Luna',
	team_id: 7,
	team_name: 'Blue Team',
	chall_id: 11,
	chall_name: 'Paper Planes',
	flag: randomUUID(),
	status,
	first_blood: index === 0,
	timestamp: new Date().toISOString()
}));

describe('Admin submissions page', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		authState.user = { role: 'Admin' };
		authState.userMode = false;
		vi.mocked(getSubmissions).mockResolvedValue({ total: submissions.length, submissions });
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('shows distinct outcomes and expands each flag independently', async () => {
		render(Page);
		expect(await screen.findByText('First blood')).toBeInTheDocument();
		expect(getSubmissions).toHaveBeenCalledExactlyOnceWith(1, 50);
		for (const label of ['Correct', 'Incorrect']) {
			expect(screen.getByText(label)).toBeInTheDocument();
		}
		expect(screen.getAllByRole('link', { name: 'Luna' })[0]).toHaveAttribute('href', '/account/3');
		expect(screen.getAllByRole('link', { name: 'Blue Team' })[0]).toHaveAttribute(
			'href',
			'/team/7'
		);
		const expand = screen.getAllByRole('button', { name: 'Expand flag' });
		await fireEvent.click(expand[0]);
		expect(expand[0]).toHaveAttribute('aria-expanded', 'true');
		expect(expand[1]).toHaveAttribute('aria-expanded', 'false');
		await fireEvent.click(screen.getByRole('button', { name: 'Collapse flag' }));
		expect(expand[0]).toHaveAttribute('aria-expanded', 'false');
	});

	it('lets authors inspect and refresh submissions without a delete action', async () => {
		authState.user = { role: 'Author' };
		render(Page);
		expect(await screen.findByText('First blood')).toBeInTheDocument();
		expect(screen.getAllByRole('link', { name: 'Luna' })[0]).toHaveAttribute('href', '/account/3');
		await fireEvent.click(screen.getAllByRole('button', { name: 'Expand flag' })[0]);
		expect(screen.getByRole('button', { name: 'Collapse flag' })).toBeInTheDocument();
		expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /Delete submission/ })).not.toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
		expect(getSubmissions).toHaveBeenCalledTimes(2);
	});

	it('uses the player profile in solo mode without a second user column', async () => {
		authState.userMode = true;
		render(Page);
		expect((await screen.findAllByRole('link', { name: 'Blue Team' }))[0]).toHaveAttribute(
			'href',
			'/account/7'
		);
		expect(screen.getByRole('columnheader', { name: 'Player' })).toBeInTheDocument();
		expect(screen.queryByRole('columnheader', { name: 'User' })).not.toBeInTheDocument();
		expect(screen.queryByText('Luna')).not.toBeInTheDocument();
	});

	it('keeps the confirmation open after failure and reloads after successful deletion', async () => {
		const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
		vi.mocked(deleteSubmission).mockRejectedValueOnce(new Error('Unable to delete'));
		render(Page);
		await fireEvent.click(await screen.findByRole('button', { name: 'Delete submission 10' }));
		expect(screen.getByRole('dialog')).toHaveTextContent('Blue Team');
		expect(deleteSubmission).not.toHaveBeenCalled();
		const confirm = screen.getByRole('button', { name: 'Delete submission' });
		await fireEvent.click(confirm);
		await waitFor(() => expect(showError).toHaveBeenCalledOnce());
		expect(invalidate).not.toHaveBeenCalled();
		expect(confirm).toBeEnabled();
		expect(getSubmissions).toHaveBeenCalledOnce();
		vi.mocked(getSubmissions).mockResolvedValueOnce({
			total: submissions.length - 1,
			submissions: submissions.slice(1)
		});
		await fireEvent.click(confirm);
		await waitFor(() => expect(screen.queryByText(submissions[0].flag)).not.toBeInTheDocument());
		expect(deleteSubmission).toHaveBeenLastCalledWith(10);
		expect(invalidate).toHaveBeenCalledWith({ queryKey: ['challenges'] });
		expect(invalidate).toHaveBeenCalledWith({ queryKey: ['scoreboard'] });
		expect(getSubmissions).toHaveBeenCalledTimes(2);
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
		await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'));
	});
});
