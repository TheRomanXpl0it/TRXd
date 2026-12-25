import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../render';
import Page from '../../../../src/routes/join/+page.svelte';

const { joinTeamWithToken, loadUser, goto, toast } = vi.hoisted(() => ({
	joinTeamWithToken: vi.fn(),
	loadUser: vi.fn(),
	goto: vi.fn(),
	toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() }
}));
vi.mock('$lib/team', () => ({ joinTeamWithToken }));
vi.mock('$lib/stores/auth', () => ({
	authState: { user: { team_id: null }, userMode: false },
	loadUser
}));
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('svelte-sonner', () => ({ toast }));

describe('Team invitation', () => {
	beforeEach(() => {
		vi.resetAllMocks();
	});

	it('shows the reason an invite could not be used', async () => {
		joinTeamWithToken.mockRejectedValueOnce(new Error('This team is full.'));
		renderWithProviders(Page, { data: { token: crypto.randomUUID() } });
		await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This team is full.'));
		expect(loadUser).not.toHaveBeenCalled();
		expect(goto).toHaveBeenCalledWith('/team', { replaceState: true });
	});

	it('explains a failed account refresh and retries without accepting the invite again', async () => {
		loadUser.mockRejectedValueOnce(new Error('Offline'));
		renderWithProviders(Page, { data: { token: crypto.randomUUID() } });
		expect(await screen.findByRole('alert')).toHaveTextContent(/You joined the team.*Offline/);
		expect(goto).not.toHaveBeenCalled();
		await fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/team', { replaceState: true }));
		expect(joinTeamWithToken).toHaveBeenCalledOnce();
		expect(loadUser).toHaveBeenCalledTimes(2);
	});
});
