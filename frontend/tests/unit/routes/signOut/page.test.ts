import { fireEvent, screen } from '@testing-library/svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../render';
import Page from '../../../../src/routes/signOut/+page.svelte';

const { logout, clearUser } = vi.hoisted(() => ({ logout: vi.fn(), clearUser: vi.fn() }));
vi.mock('$lib/auth', () => ({ logout }));
vi.mock('$lib/stores/auth', () => ({ clearUser }));

describe('Sign out', () => {
	beforeEach(() => {
		vi.resetAllMocks();
	});

	it('shows the reason, keeps the account and permits just one retry at a time', async () => {
		let reject!: (error: Error) => void;
		logout
			.mockRejectedValueOnce(new Error('Error destroying session'))
			.mockImplementationOnce(() => new Promise((_, fail) => (reject = fail)));
		renderWithProviders(Page);
		const alert = await screen.findByRole('alert');
		expect(alert).toHaveTextContent('Error destroying session');
		expect(alert).toHaveTextContent('You may still be signed in.');
		expect(clearUser).not.toHaveBeenCalled();
		expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/home');
		const retry = screen.getByRole('button', { name: 'Retry sign-out' });
		await fireEvent.click(retry);
		expect(retry).toBeDisabled();
		await fireEvent.click(retry);
		expect(logout).toHaveBeenCalledTimes(2);
		reject(new Error('Connection interrupted'));
		expect(await screen.findByText('Connection interrupted')).toBeVisible();
		expect(retry).toBeEnabled();
		expect(clearUser).not.toHaveBeenCalled();
	});

	it('does not imply success when failure has no usable detail', async () => {
		logout.mockRejectedValueOnce(new Error('   '));
		renderWithProviders(Page);
		expect(await screen.findByRole('alert')).toHaveTextContent('No confirmation was received');
		expect(clearUser).not.toHaveBeenCalled();
	});
});
