import { fireEvent, screen } from '@testing-library/svelte';
import { renderWithProviders } from '../../render';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Scoreboard from '../../../../src/routes/scoreboard/+page.svelte';
import { authState } from '$lib/stores/auth';
import { get } from 'svelte/store';
import { siteContent } from '$lib/site-content';
import { createQuery } from '@tanstack/svelte-query';

// Mock the scoreboard API functions
vi.mock('$lib/scoreboard', () => ({
	getScoreboard: vi.fn(() => Promise.resolve({ data: [], pagination: { total: 0 } })),
	getGraphData: vi.fn(() => Promise.resolve([]))
}));

// Mock svelte-query
vi.mock('@tanstack/svelte-query', async (importOriginal) => {
	const actual = await importOriginal<typeof import('@tanstack/svelte-query')>();
	return {
		...actual,
		createQuery: vi.fn(() => ({
			data: { data: [], pagination: { total: 0 } },
			isPending: false,
			error: null
		}))
	};
});

describe('Scoreboard Page', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		// Reset authState defaults
		authState.ready = true;
		authState.startTime = null;
		authState.endTime = null;
		authState.userMode = true;
		authState.user = { id: 1, name: 'Test User', role: 'Player' } as any;
	});

	it.each([
		{ solo: false, heading: 'Team', href: '/team/7' },
		{ solo: true, heading: 'Player', href: '/account/7' }
	])(
		'shows scores before enabling $heading links and event status',
		async ({ solo, heading, href }) => {
			authState.ready = false;
			authState.userMode = !solo;
			authState.endTime = new Date(Date.now() - 1000).toISOString();
			vi.mocked(createQuery)
				.mockReturnValueOnce({
					data: { data: [{ id: 7, name: 'Luna', score: 100 }] },
					isPending: false
				} as any)
				.mockReturnValueOnce({ data: [], isPending: false } as any);
			renderWithProviders(Scoreboard);

			expect(screen.getByText('1 participant')).toBeInTheDocument();
			expect(screen.getByRole('columnheader', { name: 'Name' })).toBeVisible();
			expect(screen.getByText('Luna')).toBeVisible();
			expect(screen.getByText('100 pts')).toBeVisible();
			expect(screen.queryByRole('link', { name: 'Luna' })).toBeNull();
			expect(screen.queryByText('Final')).toBeNull();

			authState.userMode = solo;
			authState.ready = true;
			expect(await screen.findByRole('link', { name: 'Luna' })).toHaveAttribute('href', href);
			expect(screen.getByRole('columnheader', { name: heading })).toBeVisible();
			expect(screen.getByText('Final')).toBeInTheDocument();
		}
	);

	it('refreshes immediately when the event starts before the schedule arrives', async ({
		onTestFinished
	}) => {
		vi.useFakeTimers({ toFake: ['Date'] });
		onTestFinished(() => {
			vi.useRealTimers();
		});
		const start = Date.now() + 10_000;
		const refetch = vi.fn();
		vi.mocked(createQuery)
			.mockReturnValueOnce({ data: { data: [] }, refetch } as any)
			.mockReturnValueOnce({ data: [], refetch } as any);
		authState.ready = false;
		renderWithProviders(Scoreboard);
		vi.setSystemTime(start + 1_000);
		authState.startTime = new Date(start).toISOString();
		authState.ready = true;
		expect(await screen.findByText('Live')).toBeInTheDocument();
		expect(refetch).toHaveBeenCalledTimes(2);
	});

	it('shows Scoreboard even if competition is upcoming', async () => {
		authState.startTime = new Date(Date.now() + 1000000).toISOString();

		renderWithProviders(Scoreboard);

		// Should NOT show WaitingPage, but the Scoreboard header
		expect(screen.getByText('Scoreboard')).toBeInTheDocument();
		expect(screen.queryByText('Starting soon')).not.toBeInTheDocument();
	});

	it('keeps rankings accessible without a competition status in training mode', ({
		onTestFinished
	}) => {
		const original = get(siteContent);
		onTestFinished(() => siteContent.set(original));
		siteContent.set({ ...original, features: { ...original.features, trainingMode: true } });
		authState.endTime = new Date(Date.now() - 10_000).toISOString();
		renderWithProviders(Scoreboard);
		expect(screen.getByRole('heading', { name: 'Scoreboard' })).toBeVisible();
		expect(screen.queryByText('Final')).not.toBeInTheDocument();
	});

	it('keeps the rankings visible while retrying unavailable score history', async () => {
		const refetch = vi.fn();
		vi.mocked(createQuery)
			.mockReturnValueOnce({
				data: { data: [{ id: 1, name: 'Team One', score: 100 }] },
				isPending: false
			} as any)
			.mockReturnValueOnce({ error: new Error('Try later'), refetch } as any);
		renderWithProviders(Scoreboard);
		expect(screen.getByText('Score history unavailable')).toBeInTheDocument();
		expect(screen.getByText('Team One')).toBeInTheDocument();
		expect(screen.getByText('100 pts')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
		expect(refetch).toHaveBeenCalledOnce();
	});

	it('does not hide the history panel if fetching the rankings fails', async () => {
		const refetch = vi.fn();
		vi.mocked(createQuery)
			.mockReturnValueOnce({ error: new Error('Unavailable'), refetch } as any)
			.mockReturnValueOnce({ isPending: true } as any);
		renderWithProviders(Scoreboard);
		expect(screen.getByRole('status', { name: 'Loading score history' })).toBeInTheDocument();
		expect(screen.getByRole('alert')).toHaveTextContent('Error loading scoreboard');
		await fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
		expect(refetch).toHaveBeenCalledOnce();
	});

	it('renders category badges and maps countries in the standings', async () => {
		const mockTeams = [
			{ id: 1, name: 'Team One', score: 1000, country: 'USA', badges: ['Web', 'Forensics'] },
			{ id: 2, name: 'Team Two', score: 800, country: 'ITA', badges: [] }
		];

		// Mock the query data
		vi.mocked(createQuery).mockReturnValue({
			data: { data: mockTeams, pagination: { total: 2 } },
			isPending: false,
			error: null
		} as any);

		renderWithProviders(Scoreboard);

		expect(screen.getByText('Team One')).toBeInTheDocument();
		expect(screen.queryByText(/History uses current challenge values/)).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Web' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Forensics' })).toBeInTheDocument();
		expect(screen.getByText('1,000 pts')).toBeInTheDocument();
		expect(screen.getByText('Team Two')).toBeInTheDocument();
		expect(screen.getByText('800 pts')).toBeInTheDocument();

		// Check if USA and ITA are mapped correctly via their ISO3 codes
		// The component uses getCountryIso2 which I optimized
		expect(screen.getByText('USA')).toBeInTheDocument();
		expect(screen.getByText('ITA')).toBeInTheDocument();
	});
});
