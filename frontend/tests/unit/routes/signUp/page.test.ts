import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const password = crypto.randomUUID();
const verificationToken = crypto.randomUUID();

const {
	register,
	requestRegistrationVerification,
	completeVerifiedRegistration,
	loadUser,
	goto,
	toast,
	authState
} = vi.hoisted(() => ({
	register: vi.fn(),
	requestRegistrationVerification: vi.fn(),
	completeVerifiedRegistration: vi.fn(),
	loadUser: vi.fn(),
	goto: vi.fn(),
	toast: {
		success: vi.fn(),
		error: vi.fn()
	},
	authState: {
		user: { team_id: null as number | null },
		ready: true,
		userMode: false,
		emailVerification: false,
		startTime: null,
		endTime: null
	}
}));

vi.mock('$lib/auth', () => ({
	register,
	requestRegistrationVerification,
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
import Page from '../../../../src/routes/signUp/+page.svelte';

describe('Sign Up Page', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		sessionStorage.clear();
		window.history.replaceState({}, '', '/signUp');

		authState.user = { team_id: null };
		authState.userMode = false;
		authState.emailVerification = false;

		vi.mocked(register).mockResolvedValue(undefined);
		vi.mocked(requestRegistrationVerification).mockResolvedValue(undefined);
		vi.mocked(completeVerifiedRegistration).mockResolvedValue(undefined);
		vi.mocked(loadUser).mockResolvedValue(undefined);
	});

	it('requests a verification email before account creation when email verification is enabled', async () => {
		authState.emailVerification = true;
		const user = userEvent.setup();

		renderWithProviders(Page);

		await user.type(screen.getByLabelText(/^email$/i), 'tester@example.com');
		await user.click(screen.getByRole('button', { name: /send verification email/i }));

		await waitFor(() =>
			expect(requestRegistrationVerification).toHaveBeenCalledWith('tester@example.com')
		);

		expect(register).not.toHaveBeenCalled();
		expect(loadUser).not.toHaveBeenCalled();
		expect(sessionStorage.getItem('pending-signup')).toContain('tester@example.com');
		expect(screen.getByText(/verification email sent to/i)).toBeInTheDocument();
		expect(screen.getByRole('button', { name: /complete sign up/i })).toBeInTheDocument();
	});

	it('keeps the email step open on failure and supports retrying and changing the address', async () => {
		authState.emailVerification = true;
		requestRegistrationVerification.mockRejectedValueOnce(new Error('Please try again later.'));
		const user = userEvent.setup();
		renderWithProviders(Page);
		const submit = screen.getByRole('button', { name: 'Send verification email' });
		await user.type(screen.getByLabelText('Email'), 'tester@example.org');
		await user.click(submit);
		expect(await screen.findByRole('alert')).toHaveTextContent('Please try again later.');
		expect(sessionStorage.getItem('pending-signup')).toBeNull();
		expect(screen.queryByLabelText('Verification token')).not.toBeInTheDocument();

		await user.click(submit);
		await waitFor(() => expect(screen.getByLabelText('Verification token')).toHaveFocus());
		expect(JSON.parse(sessionStorage.getItem('pending-signup')!)).toEqual({
			email: 'tester@example.org',
			expiresAt: expect.any(Number)
		});
		await user.click(screen.getByRole('button', { name: 'Change email' }));
		await waitFor(() => expect(screen.getByLabelText('Email')).toHaveFocus());
		expect(screen.getByLabelText('Email')).toHaveValue('tester@example.org');
		expect(sessionStorage.getItem('pending-signup')).toBeNull();
	});

	it('restores pending signup data so the user can complete verification manually', async () => {
		authState.emailVerification = true;
		sessionStorage.setItem(
			'pending-signup',
			JSON.stringify({
				email: 'tester@example.com',
				name: 'tester',
				password
			})
		);
		const user = userEvent.setup();
		renderWithProviders(Page);

		await waitFor(() =>
			expect(screen.getByRole('button', { name: /complete sign up/i })).toBeInTheDocument()
		);

		expect(screen.getByDisplayValue('tester')).toBeInTheDocument();
		expect(screen.getByRole('status')).toHaveTextContent('tester@example.com');
		await user.type(screen.getByLabelText(/verification token/i), verificationToken);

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
		expect(sessionStorage.getItem('pending-signup')).toBeNull();
		expect(window.location.search).toBe('');
	});

	it('keeps the one-step registration flow when email verification is disabled', async () => {
		const user = userEvent.setup();

		renderWithProviders(Page);

		await user.type(screen.getByLabelText(/username/i), 'tester');
		await user.type(screen.getByLabelText(/^email$/i), 'tester@example.com');
		await user.type(screen.getByLabelText(/^password$/i), password);
		await user.type(screen.getByLabelText(/confirm password/i), password);
		await user.click(screen.getByRole('button', { name: /^sign up$/i }));

		await waitFor(() =>
			expect(register).toHaveBeenCalledWith('tester@example.com', password, 'tester')
		);

		expect(requestRegistrationVerification).not.toHaveBeenCalled();
		expect(completeVerifiedRegistration).not.toHaveBeenCalled();
		expect(goto).toHaveBeenCalledWith('/team');
	});

	it('redirects to /challenges after signup when userMode is enabled', async () => {
		authState.userMode = true;
		const user = userEvent.setup();

		renderWithProviders(Page);

		await user.type(screen.getByLabelText(/username/i), 'tester');
		await user.type(screen.getByLabelText(/^email$/i), 'tester@example.com');
		await user.type(screen.getByLabelText(/^password$/i), password);
		await user.type(screen.getByLabelText(/confirm password/i), password);
		await user.click(screen.getByRole('button', { name: /^sign up$/i }));

		await waitFor(() =>
			expect(register).toHaveBeenCalledWith('tester@example.com', password, 'tester')
		);

		expect(goto).toHaveBeenCalledWith('/challenges');
	});

	it('can recover a failed profile fetch without registering twice', async () => {
		loadUser.mockRejectedValueOnce(new Error('Offline'));
		const user = userEvent.setup();
		renderWithProviders(Page);
		await user.type(screen.getByLabelText(/username/i), 'tester');
		await user.type(screen.getByLabelText(/^email$/i), 'tester@example.com');
		await user.type(screen.getByLabelText(/^password$/i), password);
		await user.type(screen.getByLabelText(/confirm password/i), password);
		await user.click(screen.getByRole('button', { name: /^sign up$/i }));
		expect(await screen.findByRole('alert')).toHaveTextContent('Account created. Offline');
		expect(goto).not.toHaveBeenCalled();
		await user.click(screen.getByRole('button', { name: 'Retry loading account' }));
		expect(register).toHaveBeenCalledOnce();
		expect(loadUser).toHaveBeenCalledTimes(2);
		expect(goto).toHaveBeenCalledWith('/team');
	});

	it('shows backend signup errors to the user', async () => {
		vi.mocked(register).mockRejectedValue(new Error('Invalid user name'));
		const user = userEvent.setup();

		renderWithProviders(Page);

		await user.type(screen.getByLabelText(/username/i), 'bad\u200bname');
		await user.type(screen.getByLabelText(/^email$/i), 'tester@example.com');
		await user.type(screen.getByLabelText(/^password$/i), password);
		await user.type(screen.getByLabelText(/confirm password/i), password);
		await user.click(screen.getByRole('button', { name: /^sign up$/i }));

		await waitFor(() => expect(screen.getByText('Invalid user name')).toBeInTheDocument());
		expect(screen.getByRole('alert')).toHaveTextContent('Invalid user name');
		expect(toast.error).not.toHaveBeenCalled();
	});
});
