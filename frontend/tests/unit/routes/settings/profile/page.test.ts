import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { onlineManager } from '@tanstack/svelte-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../render';
import AccountSettings from '../../../../../src/routes/settings/profile/+page.svelte';
import { showWarning } from '$lib/utils/toast';

const { authState, loadUser, getUserData, updateUser, resetUserPassword } = vi.hoisted(() => ({
	authState: { ready: true, userMode: false, user: { id: 5, team_id: 17, name: 'Luna' } },
	loadUser: vi.fn(),
	getUserData: vi.fn(),
	updateUser: vi.fn(),
	resetUserPassword: vi.fn()
}));
vi.mock('$lib/stores/auth', () => ({ authState, loadUser }));
vi.mock('$lib/user', () => ({ getUserData, updateUser, resetUserPassword }));
vi.mock('$lib/utils/toast', () => ({ showSuccess: vi.fn(), showWarning: vi.fn() }));

const player = { id: 5, name: 'Luna', country: 'ita' };

describe('Account settings', () => {
	beforeEach(() => {
		vi.resetAllMocks();
		authState.userMode = false;
		getUserData.mockResolvedValue(player);
	});

	it('keeps an offline lookup pending and loads the profile after reconnecting', async () => {
		onlineManager.setOnline(false);
		try {
			renderWithProviders(AccountSettings);
			expect(screen.getByRole('status', { name: 'Loading profile details' })).toBeVisible();
			expect(screen.queryByRole('alert')).toBeNull();
			expect(getUserData).not.toHaveBeenCalled();
		} finally {
			onlineManager.setOnline(true);
		}
		expect(await screen.findByLabelText('Display name')).toHaveValue(player.name);
	});

	it('shows the server reason for a failed lookup and clears it after retrying', async () => {
		getUserData.mockRejectedValueOnce(new Error('Your session expired.'));
		renderWithProviders(AccountSettings);
		expect(await screen.findByRole('alert')).toHaveTextContent('Your session expired.');
		await fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
		expect(await screen.findByLabelText('Display name')).toHaveValue(player.name);
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('previews the name, rejects empty names and restores the original on discard', async () => {
		renderWithProviders(AccountSettings);
		const input = await screen.findByLabelText('Display name');
		const save = screen.getByRole('button', { name: 'Save changes' });
		expect(screen.getByText('Italy')).toBeVisible();
		for (const value of ['', '   ', '  Luna  ']) {
			await fireEvent.input(input, { target: { value } });
			expect(save).toBeDisabled();
		}
		await fireEvent.input(input, { target: { value: 'Nova' } });
		expect(screen.getByText('Nova')).toBeVisible();
		expect(save).toBeEnabled();
		await fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
		expect(input).toHaveValue(player.name);
		expect(save).toBeDisabled();
		expect(updateUser).not.toHaveBeenCalled();
	});

	it('keeps a successful edit when account refresh fails', async () => {
		renderWithProviders(AccountSettings);
		const input = await screen.findByLabelText('Display name');
		await fireEvent.input(input, { target: { value: 'Aurora' } });
		loadUser.mockRejectedValueOnce(new Error('Offline'));
		getUserData.mockResolvedValue({ ...player, name: 'Aurora' });
		await fireEvent.submit(screen.getByRole('form', { name: 'Profile details' }));
		await waitFor(() =>
			expect(showWarning).toHaveBeenCalledWith(expect.stringMatching(/Changes saved.*Offline/))
		);
		expect(input).toHaveValue('Aurora');
		expect(updateUser).toHaveBeenCalledOnce();
	});

	it('uses the public ID for the individual profile and the account ID for edits', async () => {
		authState.userMode = true;
		getUserData.mockResolvedValue({ ...player, id: authState.user.team_id });
		renderWithProviders(AccountSettings);
		const input = await screen.findByLabelText('Display name');
		expect(getUserData).toHaveBeenCalledWith(authState.user.team_id, true);
		await fireEvent.input(input, { target: { value: '  Aurora  ' } });
		const form = screen.getByRole('form', { name: 'Profile details' });
		updateUser.mockRejectedValueOnce(new Error('Name already taken.'));
		await fireEvent.submit(form);
		expect(await screen.findByRole('alert')).toHaveTextContent('Name already taken.');
		expect(input).toHaveValue('  Aurora  ');
		expect(loadUser).not.toHaveBeenCalled();

		getUserData.mockResolvedValue({ ...player, id: authState.user.team_id, name: 'Aurora' });
		await fireEvent.submit(form);
		await waitFor(() => expect(input).toHaveValue('Aurora'));
		expect(updateUser).toHaveBeenLastCalledWith(player.id, 'Aurora', 'ITA');
		expect(loadUser).toHaveBeenCalledWith(true);
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('does not make data for a different profile editable', async () => {
		getUserData.mockResolvedValue({ ...player, id: 6 });
		renderWithProviders(AccountSettings);
		expect(await screen.findByRole('alert')).toHaveTextContent(
			'Could not load your profile details.'
		);
		expect(screen.queryByLabelText('Display name')).toBeNull();
		await fireEvent.submit(screen.getByRole('form', { name: 'Profile details' }));
		expect(updateUser).not.toHaveBeenCalled();
	});

	it('rejects short and blank passwords, retains input on failure and masks both fields again on success', async () => {
		renderWithProviders(AccountSettings);
		const form = screen.getByRole('form', { name: 'Security' });
		const input = screen.getByLabelText('New password');
		const confirm = screen.getByLabelText('Confirm password');
		const password = ' ' + crypto.randomUUID() + ' ';
		for (const value of [' '.repeat(8), password.slice(0, 7)]) {
			await fireEvent.input(input, { target: { value } });
			await fireEvent.input(confirm, { target: { value } });
			await fireEvent.submit(form);
			expect(screen.getByRole('button', { name: 'Change password' })).toBeDisabled();
		}
		expect(resetUserPassword).not.toHaveBeenCalled();
		resetUserPassword.mockRejectedValueOnce(new Error('Please try again.'));
		await fireEvent.input(input, { target: { value: password } });
		await fireEvent.input(confirm, { target: { value: password } });
		await fireEvent.click(screen.getByRole('button', { name: 'Show new password' }));
		expect(input).toHaveAttribute('type', 'text');
		await fireEvent.submit(form);
		expect(await screen.findByRole('alert')).toHaveTextContent('Please try again.');
		expect(input).toHaveValue(password);
		expect(confirm).toHaveValue(password);
		await fireEvent.submit(form);
		expect(resetUserPassword).toHaveBeenLastCalledWith(player.id, password);
		await waitFor(() => expect(screen.getByLabelText('New password')).toHaveValue(''));
		expect(screen.getByLabelText('New password')).toHaveAttribute('type', 'password');
		expect(screen.getByLabelText('Confirm password')).toHaveValue('');
		expect(screen.getByLabelText('Confirm password')).toHaveAttribute('type', 'password');
	});
});
