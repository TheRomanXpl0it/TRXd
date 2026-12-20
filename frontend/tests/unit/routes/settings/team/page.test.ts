import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../render';
import TeamSettings from '../../../../../src/routes/settings/team/+page.svelte';

const {
	authState,
	loadUser,
	getTeam,
	updateTeam,
	resetTeamPassword,
	getTeamInviteToken,
	copyToClipboard,
	showError
} = vi.hoisted(() => ({
	authState: { ready: true, userMode: false, user: { id: 5, team_id: 17 as number | null } },
	loadUser: vi.fn(),
	getTeam: vi.fn(),
	updateTeam: vi.fn(),
	resetTeamPassword: vi.fn(),
	getTeamInviteToken: vi.fn(),
	copyToClipboard: vi.fn(),
	showError: vi.fn()
}));
vi.mock('$lib/stores/auth', () => ({ authState, loadUser }));
vi.mock('$lib/team', () => ({ getTeam, updateTeam, resetTeamPassword, getTeamInviteToken }));
vi.mock('$lib/utils/clipboard', () => ({ copyToClipboard }));
vi.mock('$lib/utils/toast', () => ({ showSuccess: vi.fn(), showError }));

const team = { id: 17, name: 'Daybreak', country: 'ITA', tags: ['student'] };

describe('Team settings', () => {
	beforeEach(() => {
		vi.resetAllMocks();
		authState.userMode = false;
		authState.user.team_id = team.id;
		getTeam.mockResolvedValue(team);
	});

	it('offers join and create links without requesting details or an invite if there is no team', () => {
		authState.user.team_id = null;
		renderWithProviders(TeamSettings);

		expect(screen.getByRole('link', { name: 'Join team' })).toHaveAttribute('href', '/team/join');
		expect(screen.getByRole('link', { name: 'Create team' })).toHaveAttribute(
			'href',
			'/team/create'
		);
		expect(screen.queryByRole('form')).toBeNull();
		expect(getTeam).not.toHaveBeenCalled();
		expect(getTeamInviteToken).not.toHaveBeenCalled();
	});

	it('keeps team actions unavailable in individual mode even if there is a public player ID', () => {
		authState.userMode = true;
		renderWithProviders(TeamSettings);

		expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible();
		expect(screen.queryByText('Copy invite link')).toBeNull();
		expect(getTeam).not.toHaveBeenCalled();
	});

	it('fetches invites on demand, prevents duplicate copies and supports retry', async () => {
		const token = crypto.randomUUID() + '+/=';
		let finish!: () => void;
		getTeamInviteToken.mockResolvedValue({ token });
		copyToClipboard
			.mockRejectedValueOnce(new Error('Clipboard unavailable'))
			.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
		renderWithProviders(TeamSettings);

		const copy = screen.getByRole('button', { name: 'Copy invite link' });
		expect(getTeamInviteToken).not.toHaveBeenCalled();
		await fireEvent.click(copy);
		await waitFor(() => expect(showError).toHaveBeenCalledOnce());
		await fireEvent.click(copy);
		expect(copy).toBeDisabled();
		await fireEvent.click(copy);
		expect(getTeamInviteToken).toHaveBeenCalledTimes(2);
		expect(copyToClipboard).toHaveBeenLastCalledWith(
			window.location.origin + '/join?token=' + encodeURIComponent(token)
		);
		finish();
		expect(await screen.findByText('Copied!')).toBeVisible();
		expect(document.body.textContent).not.toContain(token);
	});

	it('preserves team tags and the original nationality when changing the team name', async () => {
		renderWithProviders(TeamSettings);
		const input = await screen.findByLabelText('Team name');
		const save = screen.getByRole('button', { name: 'Save changes' });
		expect(input).toHaveValue(team.name);
		expect(save).toBeDisabled();
		await fireEvent.input(input, { target: { value: '  Night Shift  ' } });
		expect(screen.getByText('Night Shift')).toBeVisible();
		getTeam.mockResolvedValue({ ...team, name: 'Night Shift' });
		await fireEvent.click(save);
		await waitFor(() => expect(input).toHaveValue('Night Shift'));
		expect(updateTeam).toHaveBeenCalledWith(team.id, 'Night Shift', team.country, team.tags);
		expect(loadUser).toHaveBeenCalledWith(true);
		expect(save).toBeDisabled();
	});

	it('keeps security and invites usable when the team lookup fails and can retry the lookup', async () => {
		getTeam.mockRejectedValueOnce(new Error());
		renderWithProviders(TeamSettings);

		expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your team details.');
		expect(screen.getByRole('button', { name: 'Copy invite link' })).toBeEnabled();
		expect(screen.getByLabelText('New team password')).toBeEnabled();
		expect(screen.getByLabelText('Confirm new password')).toBeEnabled();
		await fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
		expect(await screen.findByLabelText('Team name')).toHaveValue(team.name);
	});

	it('uses the team ID and sends the exact password once, independently of profile edits', async () => {
		let finish!: () => void;
		resetTeamPassword.mockImplementationOnce(
			() => new Promise<void>((resolve) => (finish = resolve))
		);
		renderWithProviders(TeamSettings);
		const profileName = await screen.findByLabelText('Team name');
		await fireEvent.input(profileName, { target: { value: 'Draft name' } });
		const password = ' ' + crypto.randomUUID() + ' ';
		const form = screen.getByRole('form', { name: 'Security' });
		const input = screen.getByLabelText('New team password');
		const confirm = screen.getByLabelText('Confirm new password');
		await fireEvent.input(input, { target: { value: password } });
		await fireEvent.input(confirm, { target: { value: password.trim() } });
		expect(screen.getByRole('button', { name: 'Update team password' })).toBeDisabled();
		await fireEvent.submit(form);
		expect(resetTeamPassword).not.toHaveBeenCalled();
		await fireEvent.input(confirm, { target: { value: password } });
		await fireEvent.submit(form);
		await fireEvent.submit(form);
		expect(resetTeamPassword).toHaveBeenCalledOnce();
		expect(resetTeamPassword).toHaveBeenCalledWith(team.id, password);
		expect(input).toBeDisabled();
		finish();
		await waitFor(() => expect(screen.getByLabelText('New team password')).toHaveValue(''));
		expect(screen.getByLabelText('Confirm new password')).toHaveValue('');
		expect(profileName).toHaveValue('Draft name');
		expect(updateTeam).not.toHaveBeenCalled();
	});
});
