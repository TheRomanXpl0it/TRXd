import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../render';
import Page from '../../../../src/routes/signIn/+page.svelte';
import { get } from 'svelte/store';
import { siteContent } from '$lib/site-content';

const { login, loadUser, authState, goto } = vi.hoisted(() => ({
	login: vi.fn(),
	loadUser: vi.fn(),
	goto: vi.fn(),
	authState: {
		user: { team_id: null as number | null },
		emailVerification: true,
		userMode: false
	}
}));
vi.mock('$lib/auth', () => ({ login }));
vi.mock('$lib/stores/auth', () => ({ authState, loadUser }));
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn() } }));

const email = 'player@example.org';
const rememberKey = 'trxd_remember_email';

describe('Sign in', () => {
	beforeEach(() => {
		vi.resetAllMocks();
		localStorage.clear();
		login.mockResolvedValue('OK');
		authState.user = { team_id: null };
		authState.userMode = false;
		authState.emailVerification = true;
	});
	afterEach(() => {
		vi.restoreAllMocks();
		localStorage.clear();
	});

	it('restores a remembered email and lets the player forget it on the next login', async () => {
		const user = userEvent.setup();
		localStorage.setItem(rememberKey, email);
		renderWithProviders(Page);
		expect(screen.getByLabelText('Email')).toHaveValue(email);
		expect(screen.getByLabelText('Password')).toHaveValue('');
		const checkbox = screen.getByRole('checkbox', { name: 'Remember my email' });
		expect(checkbox).toBeChecked();
		await user.click(checkbox);
		await user.type(screen.getByLabelText('Password'), crypto.randomUUID());
		await user.click(screen.getByRole('button', { name: 'Sign in' }));
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/team'));
		expect(localStorage.getItem(rememberKey)).toBeNull();
	});

	it('keeps form input after an error and remembers only the email on success', async () => {
		login.mockRejectedValueOnce(new Error('Please try again.'));
		authState.user.team_id = 1;
		const user = userEvent.setup();
		renderWithProviders(Page);
		expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute(
			'href',
			'/forgot'
		);
		await user.type(screen.getByLabelText('Email'), email);
		const password = crypto.randomUUID();
		const field = screen.getByLabelText('Password');
		await user.type(field, password);
		await user.click(screen.getByRole('checkbox'));
		await user.click(screen.getByRole('button', { name: 'Sign in' }));
		expect(screen.getByRole('alert')).toHaveTextContent('Please try again.');
		expect(localStorage.getItem(rememberKey)).toBeNull();
		expect(field).toHaveValue(password);
		await user.click(screen.getByRole('button', { name: 'Show password' }));
		expect(field).toHaveAttribute('type', 'text');
		await user.click(screen.getByRole('button', { name: 'Hide password' }));
		expect(field).toHaveAttribute('type', 'password');
		await user.click(screen.getByRole('button', { name: 'Sign in' }));
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/challenges'));
		expect(localStorage.getItem(rememberKey)).toBe(email);
		expect(JSON.stringify(localStorage)).not.toContain(password);
		expect(login).toHaveBeenCalledWith(email, password);
	});

	it('retries account loading without resending the password after sign in succeeds', async () => {
		loadUser.mockRejectedValueOnce(new Error('Offline'));
		const user = userEvent.setup();
		renderWithProviders(Page);
		await user.type(screen.getByLabelText('Email'), email);
		await user.type(screen.getByLabelText('Password'), crypto.randomUUID());
		await user.click(screen.getByRole('button', { name: 'Sign in' }));
		expect(await screen.findByRole('alert')).toHaveTextContent(/Sign-in succeeded.*Offline/);
		expect(goto).not.toHaveBeenCalled();
		await user.click(screen.getByRole('button', { name: 'Retry loading account' }));
		expect(login).toHaveBeenCalledOnce();
		expect(loadUser).toHaveBeenCalledTimes(2);
		expect(goto).toHaveBeenCalledWith('/team');
	});

	it('shows configured support when registration email verification is disabled', () => {
		authState.emailVerification = false;
		const previous = get(siteContent);
		try {
			siteContent.set({
				...previous,
				auth: { ...previous.auth, supportEmail: 'help@example.org' }
			});
			renderWithProviders(Page);
			expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute(
				'href',
				'/forgot'
			);
		} finally {
			siteContent.set(previous);
		}
	});

	it('still signs in when storage is disabled and omits unavailable recovery', async () => {
		authState.userMode = true;
		authState.emailVerification = false;
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('Unavailable');
		});
		vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
			throw new Error('Unavailable');
		});
		renderWithProviders(Page);
		expect(screen.queryByText('Forgot password?')).not.toBeInTheDocument();
		await fireEvent.input(screen.getByLabelText('Email'), { target: { value: email } });
		await fireEvent.input(screen.getByLabelText('Password'), {
			target: { value: crypto.randomUUID() }
		});
		await fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/challenges'));
	});
});
