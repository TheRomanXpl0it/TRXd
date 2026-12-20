import { fireEvent, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { siteContent } from '$lib/site-content';
import { copyToClipboard } from '$lib/utils/clipboard';

import { renderWithProviders } from '../../render';
import Page from '../../../../src/routes/forgot/+page.svelte';

vi.mock('$lib/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));
const original = get(siteContent);

describe('Forgot Password Page', () => {
	afterEach(() => siteContent.set(original));

	it('shows only a configured public contact, preferring the support email', async () => {
		const brand = { ...original.brand, discordUrl: 'https://discord.example.org/event' };
		siteContent.set({
			...original,
			brand,
			auth: { ...original.auth, supportEmail: 'help@example.org' }
		});
		renderWithProviders(Page);
		expect(screen.getByRole('link', { name: 'help@example.org' }).getAttribute('href')).toMatch(
			/^mailto:help@example\.org\?subject=Account%20recovery/
		);
		expect(screen.queryByText('Open event Discord')).not.toBeInTheDocument();
		siteContent.set({ ...original, brand, auth: { ...original.auth, supportEmail: '' } });
		expect(await screen.findByRole('link', { name: 'Open event Discord' })).toHaveAttribute(
			'href',
			brand.discordUrl
		);
	});

	it('offers a generic request if the organizer has not published a contact', async () => {
		siteContent.set({
			...original,
			brand: { ...original.brand, discordUrl: '' },
			auth: { ...original.auth, supportEmail: '' }
		});
		renderWithProviders(Page);
		await fireEvent.click(screen.getByRole('button', { name: 'Copy support request' }));
		expect(copyToClipboard).toHaveBeenCalledWith(expect.stringContaining('verify ownership'));
		expect(await screen.findByRole('status')).toHaveTextContent('Request copied');
	});

	it('renders the recovery notice and navigation links', () => {
		renderWithProviders(Page);

		expect(screen.getByText('Forgot your password?')).toBeInTheDocument();
		expect(
			screen.getByText('Automatic password recovery is not available yet.')
		).toBeInTheDocument();
		expect(
			screen.getByText(/contact the event organizer or platform administrator/i)
		).toBeInTheDocument();

		expect(screen.getByRole('link', { name: /back to sign in/i })).toHaveAttribute(
			'href',
			'/signIn'
		);
		expect(screen.getByRole('link', { name: /create account/i })).toHaveAttribute(
			'href',
			'/signUp'
		);
	});
});
