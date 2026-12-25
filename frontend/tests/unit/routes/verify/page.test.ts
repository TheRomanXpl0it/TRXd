import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const password = crypto.randomUUID();
const verificationToken = crypto.randomUUID();

const getUserData = vi.hoisted(() => vi.fn());
vi.mock('$lib/user', () => ({ getUserData }));

const { completeVerifiedRegistration, loadUser, goto, toast, authState } = vi.hoisted(() => ({
	completeVerifiedRegistration: vi.fn(),
	loadUser: vi.fn(),
	goto: vi.fn(),
	toast: {
		success: vi.fn(),
		error: vi.fn()
	},
	authState: {
		user: { id: 8, team_id: null as number | null },
		ready: true,
		userMode: false,
		emailVerification: true,
		startTime: null,
		endTime: null
	}
}));

vi.mock('$lib/auth', () => ({
	completeVerifiedRegistration
}));

vi.mock('$lib/stores/auth', () => ({
	authState,
	loadUser
}));

vi.mock('$app/navigation', () => ({
	goto,
	replaceState: vi.fn()
}));

vi.mock('svelte-sonner', () => ({
	toast
}));

import { renderWithProviders } from '../../render';
import Page from '../../../../src/routes/verify/+page.svelte';
import { savePendingSignup } from '$lib/registration';

describe('Verify Page', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		sessionStorage.clear();
		window.history.replaceState({}, '', '/verify');

		authState.user = { id: 8, team_id: null };
		authState.userMode = false;

		vi.mocked(completeVerifiedRegistration).mockResolvedValue(undefined);
		vi.mocked(loadUser).mockResolvedValue(undefined);
	});

	it.each([
		['tester@example.org', '/challenges?id=42'],
		['someone.else@example.org', '/team']
	])('only resumes a saved challenge for the matching account (%s)', async (email, target) => {
		savePendingSignup('tester@example.org', '/challenges?id=42');
		window.history.replaceState({}, '', `/verify?token=${verificationToken}`);
		getUserData.mockResolvedValueOnce({ id: 8, email });
		const user = userEvent.setup();
		renderWithProviders(Page);
		await user.type(screen.getByLabelText(/username/i), 'tester');
		await user.type(screen.getByLabelText(/^password$/i), password);
		await user.type(screen.getByLabelText(/confirm password/i), password);
		await user.click(screen.getByRole('button', { name: /complete sign up/i }));
		await waitFor(() => expect(goto).toHaveBeenCalledWith(target));
		expect(getUserData).toHaveBeenCalledWith(8, false);
		expect(sessionStorage.getItem('pending-signup')).toBeNull();
	});

	it('auto-completes verification from the email link when pending signup data exists', async () => {
		sessionStorage.setItem(
			'pending-signup',
			JSON.stringify({
				email: 'tester@example.com',
				name: 'tester',
				password
			})
		);
		window.history.replaceState({}, '', `/verify?token=${verificationToken}`);

		renderWithProviders(Page);

		await waitFor(() =>
			expect(completeVerifiedRegistration).toHaveBeenCalledWith(
				verificationToken,
				'tester',
				password
			)
		);

		expect(loadUser).toHaveBeenCalled();
		expect(goto).toHaveBeenCalledWith('/team');
		expect(sessionStorage.getItem('pending-signup')).toBeNull();
	});

	it('lets the user finish verification manually without pending signup data', async () => {
		window.history.replaceState({}, '', `/verify?token=${verificationToken}`);
		const user = userEvent.setup();

		renderWithProviders(Page);

		await user.type(screen.getByLabelText(/username/i), 'tester');
		await user.type(screen.getByLabelText(/^password$/i), password);
		await user.type(screen.getByLabelText(/confirm password/i), password);
		await user.click(screen.getByRole('button', { name: /complete sign up/i }));

		await waitFor(() =>
			expect(completeVerifiedRegistration).toHaveBeenCalledWith(
				verificationToken,
				'tester',
				password
			)
		);

		expect(loadUser).toHaveBeenCalled();
		expect(goto).toHaveBeenCalledWith('/team');
	});

	it('redirects to /challenges after verification when userMode is enabled', async () => {
		authState.userMode = true;
		window.history.replaceState({}, '', `/verify?token=${verificationToken}`);
		const user = userEvent.setup();

		renderWithProviders(Page);

		await user.type(screen.getByLabelText(/username/i), 'tester');
		await user.type(screen.getByLabelText(/^password$/i), password);
		await user.type(screen.getByLabelText(/confirm password/i), password);
		await user.click(screen.getByRole('button', { name: /complete sign up/i }));

		await waitFor(() =>
			expect(completeVerifiedRegistration).toHaveBeenCalledWith(
				verificationToken,
				'tester',
				password
			)
		);

		expect(loadUser).toHaveBeenCalled();
		expect(goto).toHaveBeenCalledWith('/challenges');
	});

	it('shows backend verification errors to the user', async () => {
		vi.mocked(completeVerifiedRegistration).mockRejectedValue(new Error('Invalid user name'));
		window.history.replaceState({}, '', `/verify?token=${verificationToken}`);
		const user = userEvent.setup();

		renderWithProviders(Page);

		await user.type(screen.getByLabelText(/username/i), 'bad\u200bname');
		await user.type(screen.getByLabelText(/^password$/i), password);
		await user.type(screen.getByLabelText(/confirm password/i), password);
		await user.click(screen.getByRole('button', { name: /complete sign up/i }));

		await waitFor(() => expect(screen.getByText('Invalid user name')).toBeInTheDocument());
		expect(screen.getByRole('alert')).toHaveTextContent('Invalid user name');
		expect(toast.error).not.toHaveBeenCalled();
	});
});
