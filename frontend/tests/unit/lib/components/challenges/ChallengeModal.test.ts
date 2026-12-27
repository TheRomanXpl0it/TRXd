import { cleanup, screen, waitFor } from '@testing-library/svelte';
import { renderWithProviders } from '../../../render';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import ChallengeModal from '$lib/components/challenges/ChallengeModal.svelte';
import { toast } from 'svelte-sonner';
import { getSolves } from '$lib/challenges';
import { QueryCache } from '@tanstack/svelte-query';
import { authState } from '$lib/stores/auth';

// Mock toast
vi.mock('svelte-sonner', () => ({
	toast: {
		success: vi.fn(),
		error: vi.fn()
	}
}));

// Mock API functions used by child components
vi.mock('$lib/challenges', () => ({
	submitFlag: vi.fn(),
	getSolves: vi.fn(() => Promise.resolve([]))
}));

vi.mock('$lib/instances', () => ({
	startInstance: vi.fn(),
	stopInstance: vi.fn()
}));

function createTestChallenge(overrides = {}) {
	return {
		id: 42,
		name: 'Challenge 42',
		description: 'This is a test challenge description',
		points: 100,
		tags: ['web', 'crypto'],
		difficulty: 'medium',
		solves: 0,
		authors: ['Author1', 'Author2'],
		attachments: [],
		instance: false,
		host: null,
		port: null,
		...overrides
	};
}

describe('ChallengeModal Component', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		// Mock clipboard
		Object.defineProperty(navigator, 'clipboard', {
			value: { writeText: vi.fn() },
			writable: true,
			configurable: true
		});
		Object.defineProperty(window, 'isSecureContext', {
			value: true,
			writable: true,
			configurable: true
		});
	});

	afterEach(async () => {
		cleanup();
		// Bits UI releases the scroll lock asynchronously after the dialog unmounts.
		await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'));
		authState.user = null;
		authState.userMode = true;
	});

	it.each(['Author', 'Admin'])(
		'lets a teamless %s check flags and links back to the challenge after team setup',
		async (role) => {
			authState.user = { role, team_id: null };
			authState.userMode = false;
			renderWithProviders(ChallengeModal, {
				open: true,
				challenge: createTestChallenge({ instance: true })
			});
			const link = await screen.findByRole('link', { name: 'Join or create a team' });
			expect(link).toHaveAttribute('href', '/team?redirect=%2Fchallenges%3Fid%3D42');
			expect(screen.queryByRole('button', { name: 'Start Instance' })).not.toBeInTheDocument();
			expect(screen.getByRole('button', { name: 'Check flag' })).toHaveAccessibleDescription(
				'Checks compare exact text without recording a solve.'
			);
		}
	);

	it.each(['Author', 'Admin'])(
		'keeps flag checks available to a solo %s missing their personal team',
		async (role) => {
			authState.user = { role, team_id: null };
			authState.userMode = true;
			renderWithProviders(ChallengeModal, {
				open: true,
				challenge: createTestChallenge({ instance: true })
			});
			expect(await screen.findByText(/contact the organizers to enable instances/i)).toBeVisible();
			expect(screen.queryByRole('link', { name: 'Join or create a team' })).not.toBeInTheDocument();
			expect(screen.queryByRole('button', { name: 'Start Instance' })).not.toBeInTheDocument();
			expect(screen.getByRole('button', { name: 'Check flag' })).toBeVisible();
		}
	);

	it.each([
		{ role: 'Player', team_id: 17, userMode: false, action: 'Submit flag' },
		{ role: 'Player', team_id: 17, userMode: true, action: 'Submit flag' },
		{ role: 'Author', team_id: 17, userMode: false, action: 'Check flag' },
		{ role: 'Admin', team_id: 17, userMode: true, action: 'Check flag' }
	])(
		'keeps instance controls for $role in user mode $userMode',
		async ({ role, team_id, userMode, action }) => {
			authState.user = { role, team_id };
			authState.userMode = userMode;
			renderWithProviders(ChallengeModal, {
				open: true,
				challenge: createTestChallenge({ instance: true })
			});
			expect(await screen.findByRole('button', { name: 'Start Instance' })).toBeVisible();
			expect(screen.getByRole('button', { name: action })).toBeVisible();
		}
	);

	it('allocates a solves cache entry only when opening that tab', async () => {
		const add = vi.spyOn(QueryCache.prototype, 'add');
		const solves = () => add.mock.calls.filter(([q]) => q.queryKey[0] === 'challenge-solves');
		try {
			const user = userEvent.setup();
			renderWithProviders(ChallengeModal, { open: true, challenge: createTestChallenge() });
			const tab = await screen.findByRole('tab', { name: 'Solves' });
			expect(solves()).toHaveLength(0);
			await user.click(tab);
			expect(await screen.findByText('No solves yet')).toBeVisible();
			await user.click(screen.getByRole('tab', { name: 'Details' }));
			const [query] = solves()[0];
			expect(query.getObserversCount()).toBe(1);
			expect(query.isActive()).toBe(false);
			expect(screen.queryByText('No solves yet')).not.toBeInTheDocument();
			await user.click(tab);
			expect(await screen.findByText('No solves yet')).toBeVisible();
			expect(solves()).toHaveLength(1);
			expect(getSolves).toHaveBeenCalledTimes(1);
		} finally {
			add.mockRestore();
		}
	});

	it('loads solves on demand and can retry a failed request', async () => {
		const user = userEvent.setup();
		vi.mocked(getSolves).mockRejectedValueOnce(new Error('Solves unavailable'));
		renderWithProviders(ChallengeModal, { open: true, challenge: createTestChallenge() });
		const tab = await screen.findByRole('tab', { name: 'Solves' });
		expect(getSolves).not.toHaveBeenCalled();
		await user.click(tab);
		expect(await screen.findByRole('alert')).toHaveTextContent('Solves unavailable');
		await user.click(screen.getByRole('button', { name: 'Try again' }));
		expect(await screen.findByText('No solves yet')).toBeInTheDocument();
		expect(getSolves).toHaveBeenCalledTimes(2);
		expect(getSolves).toHaveBeenLastCalledWith(42);
	});

	it('refreshes the solve list when new solves arrive without changing the selected tab', async () => {
		const user = userEvent.setup();
		const { rerender } = renderWithProviders(ChallengeModal, {
			open: true,
			challenge: createTestChallenge()
		});
		await user.click(await screen.findByRole('tab', { name: 'Solves' }));
		expect(await screen.findByText('No solves yet')).toBeInTheDocument();
		vi.mocked(getSolves).mockResolvedValueOnce([
			{ id: 1, name: 'First team', timestamp: new Date().toISOString() }
		]);
		await rerender({ open: true, challenge: createTestChallenge({ solves: 1 }) });
		expect(await screen.findByRole('link', { name: 'First team' })).toBeInTheDocument();
		expect(getSolves).toHaveBeenCalledTimes(2);
	});

	it('keeps the selected solve page visible across failed refreshes and retries', async () => {
		const user = userEvent.setup();
		const rows = Array.from({ length: 22 }, (_, i) => ({
			id: i + 1,
			name: `Team ${i + 1}`,
			timestamp: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()
		}));
		vi.mocked(getSolves)
			.mockResolvedValueOnce(rows.slice(0, 21))
			.mockRejectedValueOnce(new Error('Solves temporarily hidden'))
			.mockRejectedValueOnce(new Error('Please wait before retrying'))
			.mockResolvedValueOnce(rows);
		const { rerender } = renderWithProviders(ChallengeModal, {
			open: true,
			challenge: createTestChallenge({ solves: 21 })
		});
		await user.click(await screen.findByRole('tab', { name: 'Solves' }));
		await user.click(await screen.findByRole('button', { name: 'Next solves' }));
		expect(await screen.findByRole('link', { name: 'Team 21' })).toBeVisible();
		await rerender({ open: true, challenge: createTestChallenge({ solves: 22 }) });
		expect(await screen.findByRole('alert')).toHaveTextContent('Solves temporarily hidden');
		expect(screen.getByRole('link', { name: 'Team 21' })).toBeVisible();
		await user.click(screen.getByRole('button', { name: 'Try again' }));
		expect(await screen.findByText(/Please wait before retrying/)).toBeVisible();
		expect(screen.getByRole('link', { name: 'Team 21' })).toBeVisible();
		await user.click(screen.getByRole('button', { name: 'Try again' }));
		expect(await screen.findByRole('link', { name: 'Team 22' })).toBeVisible();
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
		expect(getSolves).toHaveBeenCalledTimes(4);
	});

	it('renders challenge name and description', async () => {
		const challenge = createTestChallenge({
			name: 'Test Challenge',
			description: 'Test description here'
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		expect(await screen.findByText('Test Challenge')).toBeInTheDocument();
		expect(await screen.findByText('Test description here')).toBeInTheDocument();
	});

	it('displays all tags', async () => {
		const challenge = createTestChallenge({
			tags: ['web', 'pwn', 'forensics']
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		expect(await screen.findByText('web')).toBeInTheDocument();
		expect(await screen.findByText('pwn')).toBeInTheDocument();
		expect(await screen.findByText('forensics')).toBeInTheDocument();
	});

	it('shows blood icon for unsolved challenges', async () => {
		const challenge = createTestChallenge({
			solves: 0
		});

		const { container } = renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		expect(await screen.findByText('0 solves')).toBeInTheDocument();
	});

	it('shows solves count as clickable button when solves > 0', async () => {
		const challenge = createTestChallenge({
			solves: 5
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		const solvesButton = await screen.findByRole('button', { name: /view 5 solves/i });
		expect(solvesButton).toBeInTheDocument();
	});

	it('opens the solves tab when solves button is clicked', async () => {
		const challenge = createTestChallenge({
			solves: 3
		});
		const user = userEvent.setup();

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		const solvesButton = screen.getByRole('button', { name: /view 3 solves/i });
		await user.click(solvesButton);

		expect(await screen.findByText(/no solves yet/i)).toBeInTheDocument();
	});

	it('displays challenge authors', async () => {
		const challenge = createTestChallenge({
			authors: ['Alice', 'Bob', 'Charlie']
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		expect(await screen.findByText(/by alice, bob, charlie/i)).toBeInTheDocument();
	});

	it('shows admin controls when isAdmin is true', async () => {
		const challenge = createTestChallenge();

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge,
				isAdmin: true
			}
		});

		expect(await screen.findByRole('button', { name: /edit challenge/i })).toBeInTheDocument();
		expect(await screen.findByRole('button', { name: /delete challenge/i })).toBeInTheDocument();
	});

	it('shows an edit link near the title when editing is allowed', async () => {
		const challenge = createTestChallenge({ id: 42, name: 'Editable Challenge' });

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge,
				canEdit: true
			}
		});

		const editLink = await screen.findByRole('link', { name: /edit challenge/i });
		expect(editLink).toHaveAttribute('href', '/admin/challenges/42/edit');
	});

	it('hides admin controls when isAdmin is false', () => {
		const challenge = createTestChallenge();

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge,
				isAdmin: false
			}
		});

		expect(screen.queryByRole('button', { name: /edit challenge/i })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /delete challenge/i })).not.toBeInTheDocument();
	});

	it('calls onEdit when edit button is clicked', async () => {
		const challenge = createTestChallenge();
		const onEdit = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge,
				isAdmin: true,
				onEdit
			}
		});

		const editButton = await screen.findByRole('button', { name: /edit challenge/i });
		await user.click(editButton);

		expect(onEdit).toHaveBeenCalledWith(challenge);
	});

	it('calls onDelete when delete button is clicked', async () => {
		const challenge = createTestChallenge();
		const onDelete = vi.fn();
		const user = userEvent.setup();

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge,
				isAdmin: true,
				onDelete
			}
		});

		const deleteButton = await screen.findByRole('button', { name: /delete challenge/i });
		await user.click(deleteButton);

		expect(onDelete).toHaveBeenCalledWith(challenge);
	});

	it('displays attachments section when attachments exist', async () => {
		const challenge = createTestChallenge({
			attachments: ['/files/challenge1.zip', '/files/challenge2.txt']
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		expect(await screen.findByText(/attachments/i)).toBeInTheDocument();
		expect(await screen.findByText('challenge1.zip')).toBeInTheDocument();
		expect(await screen.findByText('challenge2.txt')).toBeInTheDocument();
	});

	it('does not display attachments section when no attachments', () => {
		const challenge = createTestChallenge({
			attachments: []
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		expect(screen.queryByText(/attachments/i)).not.toBeInTheDocument();
	});

	it.each([
		{ role: 'Player', hidden: false },
		{ role: 'Author', hidden: false },
		{ role: 'Admin', hidden: true }
	])('allows $role to download attachments when hidden is $hidden', async ({ role, hidden }) => {
		authState.user = { role, team_id: 17 };
		const challenge = createTestChallenge({
			hidden,
			attachments: ['/files/test.zip']
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		const link = await screen.findByRole('link', { name: /download test.zip/i });
		expect(link).toHaveAttribute('href', `/attachments/${challenge.id}/files/test.zip`);
		expect(link).toHaveAttribute('target', '_blank');
		expect(link).toHaveAttribute('rel', 'noopener noreferrer');
	});

	it('shows authors hidden filenames and the edit link without offering unavailable downloads', async () => {
		authState.user = { role: 'Author', team_id: 17 };
		renderWithProviders(ChallengeModal, {
			open: true,
			canEdit: true,
			challenge: createTestChallenge({ hidden: true, attachments: ['/files/test.zip'] })
		});

		const files = await screen.findByRole('region', { name: 'Attachments' });
		expect(files).toHaveTextContent('Only admins can download files');
		expect(files).toHaveTextContent('test.zip');
		expect(files.querySelector('a')).toBeNull();
		expect(screen.getByRole('link', { name: 'Edit challenge' })).toHaveAttribute(
			'href',
			'/admin/challenges/42/edit'
		);
	});

	it('omits hidden attachment details for a player with stale challenge data', async () => {
		authState.user = { role: 'Player', team_id: 17 };
		renderWithProviders(ChallengeModal, {
			open: true,
			challenge: createTestChallenge({ hidden: true, attachments: ['/files/test.zip'] })
		});

		const dialog = await screen.findByRole('dialog');
		expect(dialog).not.toHaveTextContent('test.zip');
		expect(dialog.querySelector('a[href^="/attachments/"]')).toBeNull();
	});

	it('shows connection string for non-instance challenges with host', async () => {
		const challenge = createTestChallenge({
			instance: false,
			host: 'ctf.example.com',
			port: 1337
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		expect(await screen.findByText(/connection/i)).toBeInTheDocument();
		expect(await screen.findByText('ctf.example.com:1337')).toBeInTheDocument();
	});

	it('copies connection string to clipboard when clicked', async () => {
		const challenge = createTestChallenge({
			instance: false,
			host: 'ctf.example.com',
			port: 8080
		});
		const user = userEvent.setup();
		const mockToast = vi.mocked(toast);
		const mockClipboard = vi.fn().mockResolvedValueOnce(undefined);

		Object.defineProperty(navigator, 'clipboard', {
			value: { writeText: mockClipboard },
			writable: true,
			configurable: true
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		const connectionButton = await screen.findByRole('button', { name: /copy connection string/i });
		await user.click(connectionButton);

		expect(mockClipboard).toHaveBeenCalledWith('ctf.example.com:8080');
		await waitFor(() => {
			expect(mockToast.success).toHaveBeenCalledWith('Copied to clipboard!');
		});
	});

	it('does not show connection section for instance challenges', () => {
		const challenge = createTestChallenge({
			instance: true,
			host: 'ctf.example.com',
			port: 1337
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		// Should not show static connection info for instance challenges
		const connectionHeadings = screen.queryAllByText(/connection/i);
		// InstanceControls might have "connection" but not the static connection section
		expect(connectionHeadings.length).toBe(0);
	});

	it('handles connection string without port', async () => {
		const challenge = createTestChallenge({
			instance: false,
			host: 'ctf.example.com',
			port: null
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		expect(await screen.findByText('ctf.example.com')).toBeInTheDocument();
	});

	it('handles clipboard copy failure gracefully', async () => {
		const challenge = createTestChallenge({
			instance: false,
			host: 'ctf.example.com',
			port: 1337
		});
		const user = userEvent.setup();
		const mockToast = vi.mocked(toast);
		const mockClipboard = vi.fn().mockRejectedValueOnce(new Error('Clipboard denied'));

		Object.defineProperty(navigator, 'clipboard', {
			value: { writeText: mockClipboard },
			writable: true,
			configurable: true
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		const connectionButton = screen.getByRole('button', { name: /copy connection string/i });
		await user.click(connectionButton);

		await waitFor(() => {
			expect(mockToast.error).toHaveBeenCalledWith('Failed to copy to clipboard.');
		});
	});

	it('uses singular "solve" for solves count of 1', async () => {
		const challenge = createTestChallenge({
			solves: 1
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		expect(await screen.findByRole('button', { name: /view 1 solve$/i })).toBeInTheDocument();
	});

	it('uses plural "solves" for solves count > 1', async () => {
		const challenge = createTestChallenge({
			solves: 10
		});

		renderWithProviders(ChallengeModal, {
			props: {
				open: true,
				challenge
			}
		});

		expect(await screen.findByRole('button', { name: /view 10 solves/i })).toBeInTheDocument();
	});
});
