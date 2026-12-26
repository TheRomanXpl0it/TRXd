import { screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import { renderWithProviders } from '../../../render';
import { describe, it, expect, vi } from 'vitest';
import WaitingPage from '$lib/components/challenges/WaitingPage.svelte';

describe('WaitingPage', () => {
	it('shows a local opening date in training without a ticking countdown', () => {
		const startTime = '2031-04-15T12:30:00.000Z';
		const interval = vi.spyOn(globalThis, 'setInterval');
		try {
			const { container } = renderWithProviders(WaitingPage, { startTime, trainingMode: true });
			expect(screen.getByRole('heading', { name: 'Training challenges' })).toBeVisible();
			const date = container.querySelector('time');
			expect(date).toHaveAttribute('datetime', startTime);
			expect(date).toHaveTextContent(/April 2031/);
			expect(screen.queryByText(/CTF|Prepare your horses|Days|Hours|Minutes|Seconds/)).toBeNull();
			expect(interval).not.toHaveBeenCalled();
		} finally {
			interval.mockRestore();
		}
	});

	it('renders the title and formatted start time', () => {
		// Mock a start time in the future
		const startTime = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(); // 1 day from now

		renderWithProviders(WaitingPage, {
			props: {
				startTime,
				title: 'Starting soon'
			}
		});

		// Check for title
		expect(screen.getByText('Starting soon')).toBeInTheDocument();

		// Check for subtitle (actual text in component)
		expect(screen.getByText('Prepare your horses')).toBeInTheDocument();

		// Check if countdown labels are present
		expect(screen.getByText('Days')).toBeInTheDocument();
		expect(screen.getByText('Hours')).toBeInTheDocument();
		expect(screen.getByText('Minutes')).toBeInTheDocument();
		expect(screen.getByText('Seconds')).toBeInTheDocument();
	});

	it('renders "To be announced" if no startTime is provided', () => {
		renderWithProviders(WaitingPage, {
			props: {
				startTime: null,
				title: 'TBD'
			}
		});

		expect(screen.getByText('TBD')).toBeInTheDocument();
		expect(screen.getByText('To be announced')).toBeInTheDocument();
	});
});

it('stops rendering while hidden and resumes at wall time without moving the start', async () => {
	vi.useFakeTimers();
	const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
	const setHidden = async (value: boolean) => {
		hidden.mockReturnValue(value);
		document.dispatchEvent(new Event('visibilitychange'));
		await tick();
	};
	try {
		const startTime = new Date(Date.now() + 86_400_000 + 3_600_000 + 60_000 + 4500).toISOString();
		const { unmount } = renderWithProviders(WaitingPage, { startTime });
		const digits = () =>
			['Days', 'Hours', 'Minutes', 'Seconds'].map((name) =>
				screen.getByText(name).previousElementSibling?.textContent?.trim()
			);
		expect(digits()).toEqual(['01', '01', '01', '04']);
		await vi.advanceTimersByTimeAsync(1000);
		expect(digits()).toEqual(['01', '01', '01', '03']);
		await setHidden(true);
		await vi.advanceTimersByTimeAsync(65_000);
		expect(digits()).toEqual(['01', '01', '01', '03']);
		await setHidden(false);
		expect(digits()).toEqual(['01', '00', '59', '58']);
		await vi.advanceTimersByTimeAsync(1000);
		expect(digits()).toEqual(['01', '00', '59', '57']);
		unmount();
		const active = vi.getTimerCount();
		await setHidden(false);
		expect(vi.getTimerCount()).toBe(active);
	} finally {
		hidden.mockRestore();
		vi.useRealTimers();
	}
});
