import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderWithProviders } from '../../../render';
import TeamJoinCreate from '$lib/components/team/TeamJoinCreate.svelte';

const { createTeam, joinTeam, loadUser, authState, goto } = vi.hoisted(() => ({
	createTeam: vi.fn(),
	joinTeam: vi.fn(),
	loadUser: vi.fn(),
	goto: vi.fn(),
	authState: { ready: true, userMode: false, user: { team_id: null as number | null } }
}));
vi.mock('$lib/team', () => ({ createTeam, joinTeam }));
vi.mock('$lib/stores/auth', () => ({ authState, loadUser }));
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn() } }));

describe('Team setup', () => {
	beforeEach(() => {
		vi.resetAllMocks();
		authState.userMode = false;
		authState.user.team_id = null;
	});

	it('offers both routes and starts with the join form', () => {
		renderWithProviders(TeamJoinCreate);
		const join = screen.getByRole('link', { name: 'Join team' });
		expect(join).toHaveAttribute('href', '/team/join');
		expect(join).toHaveAttribute('aria-current', 'page');
		expect(screen.getByRole('link', { name: 'Create team' })).toHaveAttribute(
			'href',
			'/team/create'
		);
		expect(screen.getByRole('button', { name: 'Join team' })).toBeVisible();
		expect(screen.queryByLabelText('Confirm password')).not.toBeInTheDocument();
	});

	it('refreshes profiles after joining and only retries loading the account', async ({
		onTestFinished
	}) => {
		const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
		onTestFinished(() => invalidate.mockRestore());
		const user = userEvent.setup();
		loadUser.mockRejectedValueOnce(new Error('Offline'));
		renderWithProviders(TeamJoinCreate);
		await user.type(screen.getByLabelText('Team name'), 'Byte Club');
		await user.type(screen.getByLabelText('Team password'), crypto.randomUUID());
		await user.click(screen.getByRole('button', { name: 'Join team' }));
		expect(await screen.findByRole('alert')).toHaveTextContent(/Team setup succeeded.*Offline/);
		for (const key of ['user', 'team', 'challenges']) {
			expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] });
		}
		invalidate.mockClear();
		await user.click(screen.getByRole('button', { name: 'Retry loading account' }));
		expect(invalidate).not.toHaveBeenCalled();
		expect(joinTeam).toHaveBeenCalledOnce();
		expect(loadUser).toHaveBeenCalledTimes(2);
		expect(goto).toHaveBeenCalledWith('/team', { replaceState: true });
	});

	it('trims team names and keeps the join details on a recoverable error', async () => {
		const user = userEvent.setup();
		const password = crypto.randomUUID();
		joinTeam.mockRejectedValueOnce(new Error('Team not found.'));
		renderWithProviders(TeamJoinCreate);
		await user.type(screen.getByLabelText('Team name'), '  Byte Club  ');
		await user.type(screen.getByLabelText('Team password'), password);
		const submit = screen.getByRole('button', { name: 'Join team' });
		await user.click(submit);
		expect(await screen.findByRole('alert')).toHaveTextContent('Team not found.');
		expect(joinTeam).toHaveBeenCalledWith('Byte Club', password);
		expect(screen.getByLabelText('Team password')).toHaveValue(password);
		expect(loadUser).not.toHaveBeenCalled();
		await user.click(submit);
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/team', { replaceState: true }));
		expect(loadUser).toHaveBeenCalledWith(true);
		expect(createTeam).not.toHaveBeenCalled();
	});

	it('explains mismatches, then creates the team with the corrected password', async () => {
		const user = userEvent.setup();
		const password = crypto.randomUUID();
		renderWithProviders(TeamJoinCreate, { mode: 'create' });
		expect(screen.getByRole('link', { name: 'Create team' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		await user.type(screen.getByLabelText('Team name'), 'Byte Club');
		await user.type(screen.getByLabelText('Team password'), password);
		const confirm = screen.getByLabelText('Confirm password');
		await user.type(confirm, crypto.randomUUID());
		const submit = screen.getByRole('button', { name: 'Create team' });
		await user.click(submit);
		expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match.');
		expect(confirm).toHaveAttribute('aria-invalid', 'true');
		expect(createTeam).not.toHaveBeenCalled();
		await user.clear(confirm);
		await user.type(confirm, password);
		expect(screen.queryByRole('alert')).toBeNull();
		expect(screen.getByText('Matches')).toBeVisible();
		await user.click(submit);
		expect(createTeam).toHaveBeenCalledWith('Byte Club', password);
		expect(joinTeam).not.toHaveBeenCalled();
	});

	it('submits only once while a request is pending', async () => {
		let finish!: () => void;
		joinTeam.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
		renderWithProviders(TeamJoinCreate);
		await fireEvent.input(screen.getByLabelText('Team name'), { target: { value: 'Byte Club' } });
		await fireEvent.input(screen.getByLabelText('Team password'), {
			target: { value: crypto.randomUUID() }
		});
		const form = screen.getByRole('button', { name: 'Join team' }).closest('form')!;
		await fireEvent.submit(form);
		await fireEvent.submit(form);
		expect(joinTeam).toHaveBeenCalledTimes(1);
		expect(form).toHaveAttribute('aria-busy', 'true');
		finish();
		await waitFor(() => expect(loadUser).toHaveBeenCalledOnce());
	});

	it('sends an existing member back to their team without displaying setup', async () => {
		authState.user.team_id = 12;
		renderWithProviders(TeamJoinCreate);
		expect(screen.queryByLabelText('Team name')).not.toBeInTheDocument();
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/team', { replaceState: true }));
	});
});
