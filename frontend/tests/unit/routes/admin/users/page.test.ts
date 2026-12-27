import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { renderWithProviders as render } from '../../../render';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authState } from '$lib/stores/auth';
import Page from '../../../../../src/routes/admin/users/+page.svelte';

const getUsersMock = vi.hoisted(() => vi.fn());
const getUserByNameMock = vi.hoisted(() => vi.fn());
const updateUserRoleMock = vi.hoisted(() => vi.fn());
const resetUserPasswordMock = vi.hoisted(() => vi.fn());
const showErrorMock = vi.hoisted(() => vi.fn());
const showSuccessMock = vi.hoisted(() => vi.fn());

vi.mock('$lib/user', () => ({
	getUsers: getUsersMock,
	getUserByName: getUserByNameMock,
	getUserByEmail: vi.fn(),
	resetUserPassword: resetUserPasswordMock,
	updateUserRole: updateUserRoleMock
}));

vi.mock('$lib/utils/toast', () => ({
	showSuccess: showSuccessMock,
	showError: showErrorMock
}));

describe('Admin users page', () => {
	beforeEach(() => {
		authState.ready = true;
		authState.userMode = false;
		authState.user = { id: 1, role: 'Admin' };
		getUsersMock.mockReset();
		getUserByNameMock.mockReset();
		updateUserRoleMock.mockReset();
		resetUserPasswordMock.mockReset();
		showErrorMock.mockReset();
		showSuccessMock.mockReset();
		getUsersMock.mockResolvedValue({
			success: true,
			data: [],
			pagination: { total: 0, page: 1, per_page: 20, pages: 0 }
		});
		getUserByNameMock.mockResolvedValue([
			{ id: 7, name: 'Alice Example', email: 'alice@ctf.io', role: 'Player' },
			{ id: 8, name: 'Alicia Example', email: 'alicia@ctf.io', role: 'Author' }
		]);
		updateUserRoleMock.mockResolvedValue({ success: true });
	});

	afterEach(() => {
		authState.ready = false;
		authState.user = null;
	});

	it('renders an initial paginated users table before searching and places Profile on the right', async () => {
		getUsersMock.mockResolvedValue({
			success: true,
			data: [{ id: 3, name: 'Bob Builder', role: 'Player' }],
			pagination: { total: 1, page: 1, per_page: 20, pages: 1 }
		});

		render(Page);

		expect(await screen.findByText('Bob Builder')).toBeInTheDocument();
		expect(screen.getByPlaceholderText('Name')).toBeInTheDocument();

		const resetBtn = screen.getByRole('button', { name: 'Reset' });
		const profileLink = screen.getByRole('link', { name: 'Profile' });
		expect(
			resetBtn.compareDocumentPosition(profileLink) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('shows authors roles only in search results and links only to accessible profiles', async () => {
		authState.user = { id: 1, role: 'Author' };
		getUsersMock.mockResolvedValue({
			data: [{ id: 2, name: 'Morgan' }]
		});
		render(Page);
		expect(await screen.findByText('Morgan')).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Users' })).toBeInTheDocument();
		expect(screen.queryByRole('columnheader', { name: 'Role' })).not.toBeInTheDocument();
		expect(screen.queryByText('N/A')).not.toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/account/2');
		expect(screen.queryByLabelText(/^Role for /)).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();

		await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'ali' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Search' }));
		expect(await screen.findByText('alice@ctf.io')).toBeInTheDocument();
		expect(screen.getByRole('columnheader', { name: 'Role' })).toBeInTheDocument();
		expect(screen.getByText('Author')).toBeInTheDocument();
		expect(screen.getByText('Private profile')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/account/7');
		expect(screen.queryByLabelText(/^Role for /)).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();
		await fireEvent.input(screen.getByRole('searchbox'), { target: { value: '' } });
		expect(await screen.findByText('Morgan')).toBeInTheDocument();
		expect(screen.queryByRole('columnheader', { name: 'Role' })).not.toBeInTheDocument();
	});

	it('keeps solo profiles public to authors without suggesting account changes', async () => {
		authState.user = { id: 1, role: 'Author' };
		authState.userMode = true;
		const player = { id: 5, name: 'Solo Author', role: 'Author' };
		getUsersMock.mockResolvedValue({ data: [player] });
		getUserByNameMock.mockResolvedValue([{ ...player, user_id: 43 }]);
		render(Page);
		expect(await screen.findByText('Solo Author')).toBeInTheDocument();
		expect(screen.getByText('Author')).toBeInTheDocument();
		expect(screen.queryByText(/change a role or reset a password/i)).not.toBeInTheDocument();
		await fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'Solo' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Search' }));
		expect(await screen.findByRole('link', { name: 'Profile' })).toHaveAttribute(
			'href',
			'/account/5'
		);
		expect(screen.queryByLabelText(/^Role for /)).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();
	});

	it('uses Name copy even in userMode and keeps initial Role disabled without user_id', async () => {
		authState.userMode = true;
		getUsersMock.mockResolvedValue({
			success: true,
			data: [{ id: 5, name: 'Solo Player', role: 'Player' }],
			pagination: { total: 1, page: 1, per_page: 20, pages: 1 }
		});

		render(Page);

		expect(await screen.findByText('Solo Player')).toBeInTheDocument();
		expect(screen.getByPlaceholderText('Name')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Team' })).not.toBeInTheDocument();
		expect(screen.getByLabelText('Role for Solo Player')).toBeDisabled();
		expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/account/5');
	});

	it('shows API search results with their ID and email, then lets an admin change a role', async () => {
		render(Page);

		await fireEvent.input(screen.getByPlaceholderText('Name'), {
			target: { value: 'alice' }
		});
		await fireEvent.click(screen.getByRole('button', { name: 'Search' }));

		expect(await screen.findByText('7')).toBeInTheDocument();
		expect(screen.getByText('Alice Example')).toBeInTheDocument();
		expect(screen.getByText('alice@ctf.io')).toBeInTheDocument();
		expect(screen.getByText('8')).toBeInTheDocument();
		expect(screen.getByText('alicia@ctf.io')).toBeInTheDocument();

		const roleSelect = await screen.findByLabelText('Role for Alice Example');
		expect(roleSelect).toBeEnabled();
		await fireEvent.keyDown(roleSelect, { key: 'ArrowDown' });
		await fireEvent.pointerUp(await screen.findByRole('option', { name: 'Author' }));

		await waitFor(() => expect(updateUserRoleMock).toHaveBeenCalledWith(7, 'Author'));
		expect(roleSelect).toHaveTextContent('Author');
		expect(showSuccessMock).toHaveBeenCalledWith('Role for Alice Example updated to Author.');
	});

	it('uses the account ID for solo actions and the public ID for profiles and list updates', async () => {
		authState.userMode = true;
		const player = { id: 5, name: 'Solo Player', role: 'Player' };
		getUsersMock.mockResolvedValue({ data: [player] });
		getUserByNameMock.mockResolvedValue([{ ...player, user_id: 43 }]);
		render(Page);
		const search = screen.getByRole('searchbox');
		await fireEvent.input(search, { target: { value: 'Solo' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Search' }));
		expect(await screen.findByRole('link', { name: 'Profile' })).toHaveAttribute(
			'href',
			'/account/5'
		);
		const role = screen.getByLabelText('Role for Solo Player');
		await fireEvent.keyDown(role, { key: 'ArrowDown' });
		await fireEvent.pointerUp(await screen.findByRole('option', { name: 'Author' }));
		await waitFor(() => expect(updateUserRoleMock).toHaveBeenCalledExactlyOnceWith(43, 'Author'));
		await fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
		const password = randomUUID();
		const input = screen.getByLabelText('New password');
		const submit = screen.getByRole('button', { name: 'Update password' });
		await fireEvent.input(input, { target: { value: password.slice(0, 7) } });
		expect(submit).toBeDisabled();
		await fireEvent.input(input, { target: { value: password } });
		await fireEvent.click(submit);
		expect(resetUserPasswordMock).toHaveBeenCalledExactlyOnceWith(43, password);
		await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
		await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'));
		await fireEvent.keyDown(search, { key: 'Escape' });
		expect(screen.getByLabelText('Role for Solo Player')).toBeDisabled();
		expect(screen.getByLabelText('Role for Solo Player')).toHaveTextContent('Author');
	});

	it('retains the saved role when an update fails', async () => {
		getUsersMock.mockResolvedValue({ data: [{ id: 5, name: 'Taylor', role: 'Player' }] });
		updateUserRoleMock.mockRejectedValueOnce(new Error('Role was not saved'));
		render(Page);
		const role = await screen.findByLabelText('Role for Taylor');
		await fireEvent.keyDown(role, { key: 'ArrowDown' });
		expect(screen.queryByRole('option', { name: 'Admin' })).not.toBeInTheDocument();
		await fireEvent.pointerUp(await screen.findByRole('option', { name: 'Author' }));
		await waitFor(() => expect(showErrorMock).toHaveBeenCalledOnce());
		expect(role).toHaveTextContent('Player');
		expect(role).toBeEnabled();
	});

	it('aborts superseded searches and paginates results without repeating the request', async () => {
		let resolveFirst!: (rows: unknown[]) => void;
		getUserByNameMock
			.mockReturnValueOnce(new Promise((resolve) => (resolveFirst = resolve)))
			.mockResolvedValueOnce(
				Array.from({ length: 21 }, (_, i) => ({
					id: i + 1,
					name: 'Participant ' + (i + 1),
					role: 'Player'
				}))
			);
		render(Page);
		const input = screen.getByPlaceholderText('Name');
		await fireEvent.input(input, { target: { value: 'Old' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Search' }));
		const signal = getUserByNameMock.mock.calls[0][1] as AbortSignal;
		expect(signal.aborted).toBe(false);
		await fireEvent.input(input, { target: { value: 'Participant' } });
		expect(signal.aborted).toBe(true);
		resolveFirst([{ id: 90, name: 'Old response', role: 'Player' }]);
		await fireEvent.click(screen.getByRole('button', { name: 'Search' }));
		expect(await screen.findByText('Participant 1')).toBeVisible();
		expect(screen.queryByText('Old response')).toBeNull();
		expect(screen.queryByText('Participant 21')).toBeNull();
		await fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
		expect(await screen.findByText('Participant 21')).toBeVisible();
		expect(getUserByNameMock).toHaveBeenCalledTimes(2);
		expect(getUsersMock).toHaveBeenCalledOnce();
	});

	it('shows an empty state instead of an invalid user row when the search has no results', async () => {
		getUserByNameMock.mockResolvedValue([]);
		render(Page);

		await fireEvent.input(screen.getByPlaceholderText('Name'), {
			target: { value: 'missing-user' }
		});
		await fireEvent.click(screen.getByRole('button', { name: 'Search' }));

		expect(await screen.findByText(/No user found with name/i)).toBeInTheDocument();
		expect(screen.queryByText('undefined')).not.toBeInTheDocument();
	});
});
