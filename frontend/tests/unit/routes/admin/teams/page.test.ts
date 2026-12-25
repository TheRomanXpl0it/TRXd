import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { renderWithProviders as render } from '../../../render';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authState } from '$lib/stores/auth';
import Page from '../../../../../src/routes/admin/teams/+page.svelte';

const getTeamByNameMock = vi.hoisted(() => vi.fn());
const getTeamByEmailMock = vi.hoisted(() => vi.fn());
const getTeamsMock = vi.hoisted(() => vi.fn());
const resetTeamPasswordMock = vi.hoisted(() => vi.fn());
const showSuccessMock = vi.hoisted(() => vi.fn());
const password = randomUUID();

vi.mock('$lib/team', () => ({
	getTeams: getTeamsMock,
	getTeamByName: getTeamByNameMock,
	getTeamByEmail: getTeamByEmailMock,
	resetTeamPassword: resetTeamPasswordMock
}));

vi.mock('$lib/utils/toast', () => ({
	showSuccess: showSuccessMock,
	showError: vi.fn()
}));

describe('Admin teams page', () => {
	beforeEach(() => {
		authState.ready = true;
		authState.userMode = false;
		authState.user = { id: 1, role: 'Admin' };
		getTeamsMock.mockReset().mockResolvedValue({
			data: [{ id: 9, name: 'Byte Club', country: 'ITA' }],
			pagination: { total: 1 }
		});
		getTeamByNameMock.mockReset();
		getTeamByEmailMock.mockReset();
		resetTeamPasswordMock.mockReset();
		showSuccessMock.mockReset();
		getTeamByNameMock.mockResolvedValue([
			{ id: 42, name: 'Team Alpha', email: 'alpha@example.com', country: 'ITA' }
		]);
		resetTeamPasswordMock.mockResolvedValue({ new_password: password });
	});

	afterEach(() => {
		authState.ready = false;
		authState.user = null;
	});

	it('browses teams on open and restores the list when search is cleared', async () => {
		render(Page);
		expect(await screen.findByText('Byte Club')).toBeInTheDocument();
		expect(getTeamsMock).toHaveBeenCalledExactlyOnceWith(1, 20);
		expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/team/9');
		expect(screen.getByAltText('IT flag')).toBeInTheDocument();

		const input = screen.getByRole('searchbox');
		await fireEvent.input(input, { target: { value: 'Alpha' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Search' }));
		expect(await screen.findByText('Team Alpha')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
		expect(getTeamByNameMock).toHaveBeenCalledTimes(2);
		await fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
		expect(screen.getByText('Byte Club')).toBeInTheDocument();
		expect(getTeamsMock).toHaveBeenCalledOnce();
		expect(input).toHaveFocus();
	});

	it('lets authors browse teams and search by email without offering password resets', async () => {
		authState.user = { id: 1, role: 'Author' };
		getTeamByEmailMock.mockResolvedValue([
			{ id: 42, name: 'Team Alpha', email: 'alpha@example.com', country: 'ITA' }
		]);
		render(Page);
		expect(await screen.findByText('Byte Club')).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Teams' })).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();

		await fireEvent.click(screen.getByRole('button', { name: 'Email' }));
		await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'alpha@' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Search' }));
		expect(await screen.findByText('alpha@example.com')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/team/42');
		expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
		expect(getTeamByEmailMock).toHaveBeenCalledTimes(2);
	});

	it('shows search results with team fields and lets admin reset password', async () => {
		render(Page);

		await fireEvent.input(screen.getByPlaceholderText('Team name'), {
			target: { value: 'Team Alpha' }
		});
		await fireEvent.click(screen.getByRole('button', { name: 'Search' }));

		expect(await screen.findByText('42')).toBeInTheDocument();
		expect(screen.getByText('Team Alpha')).toBeInTheDocument();
		expect(screen.getByText('alpha@example.com')).toBeInTheDocument();
		expect(screen.getByText('ITA')).toBeInTheDocument();

		await fireEvent.click(screen.getByRole('button', { name: /Reset/i }));
		await fireEvent.click(screen.getByRole('button', { name: /generate password/i }));

		expect(resetTeamPasswordMock).toHaveBeenCalledWith(42);
		expect(await screen.findByText(password)).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Close' }));
		await waitFor(() => expect(screen.queryByText(password)).not.toBeInTheDocument());
		await fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
		expect(screen.getByRole('dialog')).toHaveTextContent('Byte Club');
		expect(screen.queryByText(password)).not.toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Close' }));
		await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'));
	});
});
