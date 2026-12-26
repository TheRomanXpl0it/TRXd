import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../render';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';
import { siteContent } from '$lib/site-content';
import Page from '../../../../src/routes/challenges/+page.svelte';
import { authState, loadUser } from '$lib/stores/auth';
import { uiStore } from '$lib/stores/ui.svelte';
import { createQuery } from '@tanstack/svelte-query';
import { getConfigs } from '$lib/config';
import { tick } from 'svelte';

// Mock dependencies
vi.mock('$lib/config', () => ({
	getConfigs: vi.fn().mockResolvedValue([])
}));
vi.mock('$lib/stores/auth', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/stores/auth')>()),
	loadUser: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('@tanstack/svelte-query', async (importOriginal) => {
	const actual = await importOriginal<typeof import('@tanstack/svelte-query')>();
	return {
		...actual,
		createQuery: vi.fn(),
		useQueryClient: vi.fn(() => ({
			setQueryData: vi.fn(),
			refetchQueries: vi.fn(),
			invalidateQueries: vi.fn()
		}))
	};
});

vi.mock('$lib/challenges', async (importOriginal) => {
	const actual = await importOriginal<typeof import('$lib/challenges')>();
	return {
		...actual,
		getChallenges: vi.fn(),
		deleteChallenge: vi.fn()
	};
});

vi.mock('$lib/categories', () => ({
	getCategories: vi.fn()
}));

describe('Challenges Page', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		authState.user = null;
		authState.ready = true;
		authState.userMode = true;
		authState.startTime = null;
		authState.endTime = null;

		// Default mock for queries
		(createQuery as any).mockReturnValue({
			data: [],
			isLoading: false,
			error: null
		});
	});

	it('blocks solo players without a personal team and retries account setup before fetching', async () => {
		const user = userEvent.setup();
		authState.user = { role: 'Player', team_id: null };
		vi.mocked(loadUser).mockImplementationOnce(async () => {
			authState.user = { role: 'Player', team_id: 17 };
		});
		renderWithProviders(Page);
		const query = vi.mocked(createQuery).mock.calls[0][0];
		expect(query().enabled).toBe(false);
		expect(screen.getByRole('alert')).toHaveTextContent(/contact the organizers/i);
		expect(screen.queryByRole('link', { name: 'Go to Team Page' })).not.toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Retry' }));
		expect(loadUser).toHaveBeenCalledWith(true);
		expect(query().enabled).toBe(true);
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});

	it('closes a cached challenge when the player loses their team', async () => {
		const user = userEvent.setup();
		authState.userMode = false;
		authState.user = { role: 'Player', team_id: 17 };
		vi.mocked(createQuery).mockReturnValueOnce({
			data: [{ id: 1, name: 'Paper Planes', category: 'Misc', points: 100 }]
		} as any);
		renderWithProviders(Page);
		await user.click(screen.getByRole('button', { name: /view details for paper planes/i }));
		expect(await screen.findByRole('button', { name: 'Submit flag' })).toBeVisible();
		authState.user = { role: 'Player', team_id: null };
		expect(await screen.findByRole('link', { name: 'Go to Team Page' })).toHaveAttribute(
			'href',
			'/team'
		);
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
		expect(screen.queryByText('Paper Planes')).not.toBeInTheDocument();
	});

	it('shows the WaitingPage when competition is upcoming', async () => {
		// Set authState to upcoming (which makes upcoming true for non-admins)
		authState.ready = true;
		authState.startTime = new Date(Date.now() + 100000).toISOString();
		authState.user = { role: 'Player' } as any;

		renderWithProviders(Page);

		// WaitingPage content should be visible (using actual subtitle)
		expect(await screen.findByText(/Prepare your horses/i)).toBeInTheDocument();
	});

	describe('scheduled challenge access', () => {
		const original = get(siteContent);

		beforeEach(() => {
			siteContent.set({ ...original, features: { ...original.features, trainingMode: true } });
			authState.user = { role: 'Player', team_id: 17 };
		});

		afterEach(() => {
			vi.useRealTimers();
			siteContent.set(original);
		});

		it.each([true, false])(
			'keeps challenges gated and refreshes once at opening with trainingMode %s',
			async (trainingMode) => {
				vi.useFakeTimers();
				siteContent.set({ ...original, features: { ...original.features, trainingMode } });
				authState.startTime = new Date(Date.now() + 2500).toISOString();
				renderWithProviders(Page);
				const query = vi.mocked(createQuery).mock.calls[0][0];
				expect(query().enabled).toBe(false);
				expect(!!screen.queryByText('Seconds')).toBe(!trainingMode);
				if (trainingMode) {
					expect(screen.getByRole('heading', { name: 'Training challenges' })).toBeVisible();
				}

				await vi.advanceTimersByTimeAsync(2499);
				expect(query().enabled).toBe(false);
				expect(loadUser).not.toHaveBeenCalled();
				await vi.advanceTimersByTimeAsync(1);
				expect(query().enabled).toBe(true);
				expect(screen.getByRole('heading', { name: 'Challenges' })).toBeVisible();
				await vi.advanceTimersByTimeAsync(2000);
				expect(loadUser).toHaveBeenCalledExactlyOnceWith(true);
			}
		);

		it('keeps team membership mandatory in training', () => {
			authState.userMode = false;
			authState.user = { role: 'Player', team_id: null };
			renderWithProviders(Page);
			expect(vi.mocked(createQuery).mock.calls[0][0]().enabled).toBe(false);
			expect(
				screen.getByText('Join or create a team to access the training challenges.')
			).toBeVisible();
			expect(screen.getByRole('link', { name: 'Go to Team Page' })).toHaveAttribute(
				'href',
				'/team'
			);
		});

		it('coalesces simultaneous expiries and continues until the last instance ends', async () => {
			vi.useFakeTimers();
			const refetch = vi.fn();
			const delays = [2, 4, 2, 0];
			vi.mocked(createQuery).mockReturnValueOnce({
				data: delays.map((delay, id) => ({
					id: id + 1,
					name: 'Puzzle ' + id,
					category: 'Web',
					points: 100,
					instanceExpiresAt: delay ? Date.now() + delay * 1000 : undefined
				})),
				refetch
			} as any);
			renderWithProviders(Page);
			const labels = () =>
				screen.queryAllByTitle('Time remaining').map((node) => node.textContent?.trim());
			expect(labels()).toEqual(['2', '4', '2']);
			await vi.advanceTimersByTimeAsync(2000);
			expect(labels()).toEqual(['2']);
			expect(refetch).toHaveBeenCalledTimes(1);
			await vi.advanceTimersByTimeAsync(2000);
			expect(labels()).toEqual([]);
			expect(refetch).toHaveBeenCalledTimes(2);
			await vi.advanceTimersByTimeAsync(5000);
			expect(refetch).toHaveBeenCalledTimes(2);
		});

		it('closes submissions on schedule while keeping the instance timer in training', async () => {
			vi.useFakeTimers();
			authState.endTime = new Date(Date.now() + 1000).toISOString();
			vi.mocked(createQuery).mockReturnValueOnce({
				data: [
					{
						id: 8,
						name: 'Paper Planes',
						category: 'Web',
						points: 100,
						instanceExpiresAt: Date.now() + 65_000
					}
				]
			} as any);
			renderWithProviders(Page);
			expect(screen.getByText('1:05')).toBeVisible();
			expect(screen.queryByText(/Flag submissions are closed/)).toBeNull();
			await vi.advanceTimersByTimeAsync(1000);
			expect(screen.getByText('1:04')).toBeVisible();
			expect(screen.getByText(/Flag submissions are closed/)).toBeVisible();
			expect(screen.queryByText(/post-CTF/)).toBeNull();
			expect(loadUser).not.toHaveBeenCalled();
		});
	});

	it('keeps the grid visible when a background refresh fails', () => {
		authState.user = { role: 'Player' } as any;
		vi.mocked(createQuery).mockReturnValueOnce({
			data: [{ id: 1, name: 'Paper Planes', category: 'Misc', points: 100 }],
			error: new Error('Temporarily offline')
		} as any);
		renderWithProviders(Page);
		expect(screen.getByText('Paper Planes')).toBeInTheDocument();
		expect(screen.queryByText('Error loading challenges')).not.toBeInTheDocument();
	});

	it('lets the player retry when the initial request fails', async () => {
		const user = userEvent.setup();
		const refetch = vi.fn();
		authState.user = { role: 'Player' } as any;
		vi.mocked(createQuery).mockReturnValueOnce({
			error: new Error('Temporarily offline'),
			refetch
		} as any);
		renderWithProviders(Page);
		expect(screen.getByRole('alert')).toHaveTextContent('Temporarily offline');
		await user.click(screen.getByRole('button', { name: 'Retry' }));
		expect(refetch).toHaveBeenCalledOnce();
	});

	it('shows challenges for Admins even if competition is upcoming', async () => {
		// Set authState to upcoming but user is Admin
		authState.ready = true;
		authState.startTime = new Date(Date.now() + 100000).toISOString();
		authState.user = { role: 'Admin' } as any;

		// Mock queries to return some data for admin
		(createQuery as any).mockReturnValue({
			data: [{ id: 1, name: 'Admin Chall', category: 'Web', points: 100 }],
			isLoading: false,
			error: null
		});

		renderWithProviders(Page);

		// Wait for dynamic imports of admin-only components
		await new Promise((resolve) => setTimeout(resolve, 0));

		// Should show the admin challenge
		expect(await screen.findByText('Admin Chall')).toBeInTheDocument();
		// Should NOT show WaitingPage
		expect(screen.queryByText(/Prepare your horses/i)).not.toBeInTheDocument();
	});

	it('keeps challenges visible after the competition ends for players', async () => {
		authState.ready = true;
		authState.startTime = new Date(Date.now() - 200000).toISOString();
		authState.endTime = new Date(Date.now() - 100000).toISOString();
		authState.user = { role: 'Player' } as any;

		(createQuery as any).mockReturnValueOnce({
			data: [{ id: 1, name: 'Post CTF Chall', category: 'Web', points: 100 }],
			isLoading: false,
			error: null
		});

		renderWithProviders(Page);

		expect(await screen.findByText('Post CTF Chall')).toBeInTheDocument();
		expect(screen.getByText(/flag submissions are closed/i)).toBeInTheDocument();
		expect(screen.queryByText(/the final flag has been submitted/i)).not.toBeInTheDocument();
	});

	it('does not auto-open a challenge from the URL hash', async () => {
		window.location.hash = '#challenge-1';

		authState.ready = true;
		authState.startTime = new Date(Date.now() - 100000).toISOString();
		authState.user = { role: 'Player' } as any;

		(createQuery as any).mockReturnValue({
			data: [{ id: 1, name: 'Hash Chall', category: 'Web', points: 100 }],
			isLoading: false,
			error: null
		});

		renderWithProviders(Page);
		expect(await screen.findByText('Hash Chall')).toBeInTheDocument();
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
		expect(window.location.hash).toBe('#challenge-1');
	});

	it('reuses large board cards across searches while hiding nonmatches and empty categories', async () => {
		const user = userEvent.setup();
		authState.user = { role: 'Player' };
		uiStore.collapsedCategories = [];
		vi.mocked(createQuery).mockReturnValueOnce({
			data: Array.from({ length: 60 }, (_, i) => ({
				id: i + 1,
				name: `Puzzle ${i + 1}`,
				category: i < 30 ? 'Web' : 'Misc',
				tags: i === 59 ? ['rare'] : [],
				points: 100
			}))
		} as any);
		const { container } = renderWithProviders(Page);
		const cards = () => container.querySelectorAll('[data-challenge-card]');
		const first = cards()[0];
		const last = cards()[59];
		const search = screen.getByRole('textbox', { name: 'Search challenges' });
		await user.click(search);
		await user.paste('rare');
		expect(cards()).toHaveLength(1);
		expect(cards()[0]).toBe(last);
		expect(first).not.toBeVisible();
		expect(screen.queryByRole('button', { name: 'Toggle Web category' })).not.toBeInTheDocument();
		expect(
			screen.getByRole('button', { name: 'Toggle Misc category' })
		).toHaveAccessibleDescription('1 match');
		await user.keyboard('{Escape}');
		expect(search).toHaveFocus();
		expect(cards()).toHaveLength(60);
		expect(cards()[0]).toBe(first);
		expect(first).toBeVisible();
	});

	it('mounts a sole match immediately and releases filtered previews', async () => {
		const user = userEvent.setup();
		authState.user = { role: 'Player' };
		uiStore.collapsedCategories = [];
		vi.mocked(createQuery).mockReturnValueOnce({
			data: Array.from({ length: 60 }, (_, i) => ({
				id: i + 1,
				name: `Puzzle ${i + 1}`,
				category: i < 30 ? 'Web' : 'Misc',
				points: 100
			}))
		} as any);
		vi.stubGlobal(
			'IntersectionObserver',
			class {
				observe() {}
				unobserve() {}
				disconnect() {}
			}
		);
		try {
			const { container } = renderWithProviders(Page);
			const preview = () => container.querySelector('[data-challenge-card="45"] [data-preview]');
			const distant = preview();
			expect(distant).toBeVisible();
			expect(container.querySelector('[data-bookmark]')).toBeNull();

			const search = screen.getByRole('textbox', { name: 'Search challenges' });
			await user.click(search);
			await user.paste('Puzzle 60');
			expect(distant).not.toBeInTheDocument();
			expect(screen.getByRole('button', { name: 'View details for Puzzle 60' })).toBeVisible();
			expect(container.querySelectorAll('[data-bookmark]')).toHaveLength(1);

			await user.keyboard('{Escape}');
			expect(search).toHaveFocus();
			expect(preview()).toBeVisible();
			expect(container.querySelector('[data-bookmark]')).toBeNull();
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it.each(['Author', 'Admin', 'Player'])(
		'searches author tags only for privileged roles: %s',
		async (role) => {
			const user = userEvent.setup();
			authState.user = { role } as any;
			vi.mocked(createQuery).mockReturnValueOnce({
				data: [
					{
						id: 1,
						name: 'Web One',
						category: 'Web',
						tags: ['web'],
						author_tags: ['review'],
						points: 100
					},
					{ id: 2, name: 'Web Two', category: 'Web', tags: ['web'], points: 200 }
				],
				isLoading: false,
				error: null
			} as any);
			renderWithProviders(Page);

			await user.type(screen.getByRole('textbox', { name: 'Search challenges' }), 'review');
			await waitFor(() => {
				expect(screen.queryByText('Web Two')).not.toBeInTheDocument();
				if (role === 'Player') {
					expect(screen.queryByText('Web One')).not.toBeInTheDocument();
				} else {
					expect(screen.getByText('Web One')).toBeInTheDocument();
				}
			});
		}
	);

	it.each(['Author', 'Player'])(
		'offers private tags in the tag filter only to authors: %s',
		async (role) => {
			const user = userEvent.setup();
			authState.user = { role } as any;
			vi.mocked(createQuery).mockReturnValueOnce({
				data: [
					{
						id: 1,
						name: 'Web One',
						category: 'Web',
						tags: ['web'],
						author_tags: ['review'],
						points: 100
					},
					{ id: 2, name: 'Web Two', category: 'Web', tags: ['web'], points: 200 }
				],
				isLoading: false,
				error: null
			} as any);
			renderWithProviders(Page);

			await user.click(screen.getByRole('button', { name: 'Filter by tags' }));
			expect(await screen.findByLabelText('Filter by web')).toBeInTheDocument();
			if (role === 'Author') {
				await user.click(screen.getByLabelText('Filter by review').parentElement!);
				await waitFor(() => expect(screen.queryByText('Web Two')).not.toBeInTheDocument());
				expect(screen.getByText('Web One')).toBeInTheDocument();
			} else {
				expect(screen.queryByLabelText('Filter by review')).not.toBeInTheDocument();
			}
		}
	);

	it('does not render toggle for hidden challenges for players', async () => {
		authState.user = { role: 'Player' } as any;
		vi.mocked(createQuery).mockReturnValueOnce({
			data: [{ id: 1, name: 'Normal Chall', category: 'Web', points: 100, hidden: false }],
			isLoading: false,
			error: null
		} as any);

		renderWithProviders(Page);

		expect(await screen.findByText('Normal Chall')).toBeInTheDocument();
		expect(screen.queryByTestId('toggle-hidden-challenges')).not.toBeInTheDocument();
	});

	it('renders toggle for hidden challenges for admins and filters hidden challenges on click', async () => {
		const user = userEvent.setup();
		authState.user = { role: 'Admin' } as any;
		vi.mocked(createQuery).mockReturnValueOnce({
			data: [
				{ id: 1, name: 'Public Chall', category: 'Web', points: 100, hidden: false },
				{ id: 2, name: 'Secret Hidden Chall', category: 'Web', points: 200, hidden: true }
			],
			isLoading: false,
			error: null
		} as any);

		renderWithProviders(Page);

		expect(await screen.findByText('Public Chall')).toBeInTheDocument();
		expect(screen.getByText('Secret Hidden Chall')).toBeInTheDocument();

		await waitFor(() =>
			expect(screen.getByTestId('toggle-hidden-challenges')).toHaveAttribute('data-state', 'closed')
		);
		const toggleButton = screen.getByTestId('toggle-hidden-challenges');
		expect(toggleButton).toBeInTheDocument();
		expect(toggleButton).toHaveAttribute('aria-label', 'Hide hidden challenges');

		// Click to hide hidden challenges
		await user.click(toggleButton);

		await waitFor(() => {
			expect(screen.queryByText('Secret Hidden Chall')).not.toBeInTheDocument();
			expect(screen.getByText('Public Chall')).toBeInTheDocument();
		});
		expect(toggleButton).toHaveAttribute('aria-label', 'Show hidden challenges');

		// Click again to restore hidden challenges
		await user.click(toggleButton);

		await waitFor(() => {
			expect(screen.getByText('Secret Hidden Chall')).toBeInTheDocument();
			expect(screen.getByText('Public Chall')).toBeInTheDocument();
		});
		expect(toggleButton).toHaveAttribute('aria-label', 'Hide hidden challenges');
	});

	it('collapses category challenges on click and persists to localStorage', async () => {
		const user = userEvent.setup();
		authState.user = { role: 'Player' } as any;
		uiStore.collapsedCategories = [];
		localStorage.clear();

		vi.mocked(createQuery).mockReturnValueOnce({
			data: [
				{ id: 1, name: 'Web Chall 1', category: 'Web', points: 100 },
				{ id: 2, name: 'Crypto Chall 1', category: 'Crypto', points: 100 }
			],
			isLoading: false,
			error: null
		} as any);

		renderWithProviders(Page);

		expect(await screen.findByText('Web Chall 1')).toBeInTheDocument();
		expect(screen.getByText('Crypto Chall 1')).toBeInTheDocument();

		const webToggle = screen.getByRole('button', { name: 'Toggle Web category' });
		expect(webToggle).toHaveAttribute('aria-expanded', 'true');

		await user.click(webToggle);

		await waitFor(() => {
			expect(screen.queryByText('Web Chall 1')).not.toBeInTheDocument();
			expect(screen.getByText('Crypto Chall 1')).toBeInTheDocument();
		});
		expect(webToggle).toHaveAttribute('aria-expanded', 'false');

		const stored = JSON.parse(localStorage.getItem('collapsed-categories') || '[]');
		expect(stored).toContain('Web');

		await user.click(webToggle);

		await waitFor(() => {
			expect(screen.getByText('Web Chall 1')).toBeInTheDocument();
		});
		expect(webToggle).toHaveAttribute('aria-expanded', 'true');

		const storedAfter = JSON.parse(localStorage.getItem('collapsed-categories') || '[]');
		expect(storedAfter).not.toContain('Web');
	});

	it('preserves the server order of challenges instead of re-sorting by points', async () => {
		authState.user = { role: 'Player' } as any;

		vi.mocked(createQuery).mockReturnValueOnce({
			data: [
				{ id: 1, name: 'Hard Chall (Order 1)', category: 'Web', points: 500 },
				{ id: 2, name: 'Easy Chall (Order 2)', category: 'Web', points: 100 },
				{ id: 3, name: 'Medium Chall (Order 3)', category: 'Web', points: 250 }
			],
			isLoading: false,
			error: null
		} as any);

		renderWithProviders(Page);

		const cards = await screen.findAllByRole('heading', { level: 3 });
		const titles = cards.map((c) => c.textContent?.trim());
		expect(titles).toEqual([
			'Hard Chall (Order 1)',
			'Easy Chall (Order 2)',
			'Medium Chall (Order 3)'
		]);
	});

	it('renders three horizontal dots drag handle for Admins when chall-fixed-order is enabled in grid view', async () => {
		authState.user = { role: 'Admin' } as any;
		vi.mocked(getConfigs).mockResolvedValue([{ key: 'chall-fixed-order', value: 'true' }] as any);

		vi.mocked(createQuery).mockReturnValue({
			data: [
				{ id: 10, name: 'Web One', category: 'Web', points: 100, sort_order: 1 },
				{ id: 11, name: 'Web Two', category: 'Web', points: 200, sort_order: 2 }
			],
			isLoading: false,
			error: null
		} as any);

		renderWithProviders(Page);

		const handle = await screen.findByRole('button', { name: 'Drag to reorder Web One' });
		expect(handle).toBeInTheDocument();
		expect(handle).toHaveAttribute('draggable', 'true');
	});

	it('does NOT render drag handle for Authors or Players even if fixed order is enabled', async () => {
		authState.user = { role: 'Author' } as any;
		vi.mocked(getConfigs).mockResolvedValue([{ key: 'chall-fixed-order', value: 'true' }] as any);

		vi.mocked(createQuery).mockReturnValue({
			data: [{ id: 10, name: 'Web One', category: 'Web', points: 100, sort_order: 1 }],
			isLoading: false,
			error: null
		} as any);

		renderWithProviders(Page);

		await screen.findByText('Web One');
		expect(
			screen.queryByRole('button', { name: 'Drag to reorder Web One' })
		).not.toBeInTheDocument();
	});

	it('does NOT render drag handle for Admins when chall-fixed-order is false', async () => {
		authState.user = { role: 'Admin' } as any;
		vi.mocked(getConfigs).mockResolvedValue([{ key: 'chall-fixed-order', value: 'false' }] as any);

		vi.mocked(createQuery).mockReturnValue({
			data: [{ id: 10, name: 'Web One', category: 'Web', points: 100, sort_order: 1 }],
			isLoading: false,
			error: null
		} as any);

		renderWithProviders(Page);

		await screen.findByText('Web One');
		expect(
			screen.queryByRole('button', { name: 'Drag to reorder Web One' })
		).not.toBeInTheDocument();
	});
});
