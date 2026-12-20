import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import DirectorySearch from '$lib/components/admin/DirectorySearch.svelte';

describe('Admin directory search', () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	});

	afterEach(() => vi.useRealTimers());

	function setup() {
		const byName = vi
			.fn<(name: string, signal: AbortSignal) => Promise<unknown[]>>()
			.mockResolvedValue([]);
		const byEmail = vi
			.fn<(email: string, signal: AbortSignal) => Promise<unknown[]>>()
			.mockResolvedValue([]);
		const { unmount } = render(DirectorySearch, { entity: 'team', byName, byEmail, results: [] });
		const input = screen.getByRole('searchbox', { name: 'Search teams by name' });
		const submit = screen.getByRole('button', { name: 'Search' });
		return { byName, byEmail, input, submit, unmount };
	}

	it('runs a manually submitted search once and cancels pending work on unmount', async () => {
		const { byName, input, submit, unmount } = setup();
		await fireEvent.input(input, { target: { value: '  Paper Lantern  ' } });
		await fireEvent.click(submit);
		expect(byName).toHaveBeenCalledExactlyOnceWith('Paper Lantern', expect.any(AbortSignal));
		await vi.advanceTimersByTimeAsync(500);
		expect(byName).toHaveBeenCalledOnce();
		await fireEvent.input(input, { target: { value: 'Byte Club' } });
		unmount();
		await vi.advanceTimersByTimeAsync(500);
		expect(byName).toHaveBeenCalledOnce();
	});

	it('ignores a stale response while the next search is waiting to run', async () => {
		const { byName, input } = setup();
		let resolve!: (rows: unknown[]) => void;
		byName.mockReturnValueOnce(new Promise((done) => (resolve = done)));
		await fireEvent.input(input, { target: { value: 'Paper' } });
		await vi.advanceTimersByTimeAsync(400);
		const signal = byName.mock.calls[0][1];
		expect(signal.aborted).toBe(false);
		await fireEvent.input(input, { target: { value: 'Paper Lantern' } });
		expect(signal.aborted).toBe(true);
		resolve([{ name: 'Paper' }]);
		await tick();
		expect(input).toHaveAttribute('aria-busy', 'true');
		await vi.advanceTimersByTimeAsync(400);
		expect(screen.getByRole('status')).toHaveTextContent('No team found with name "Paper Lantern"');
	});

	it('aborts an in-flight request on unmount', async () => {
		const { byName, input, unmount } = setup();
		byName.mockImplementationOnce(
			(_, signal) =>
				new Promise((_, reject) => {
					signal.addEventListener('abort', () => reject(new Error('Cancelled')));
				})
		);
		await fireEvent.input(input, { target: { value: 'Paper' } });
		await vi.advanceTimersByTimeAsync(400);
		const signal = byName.mock.calls[0][1];
		expect(signal.aborted).toBe(false);
		unmount();
		expect(signal.aborted).toBe(true);
	});

	it('keeps existing results in place until a repeated search completes', async () => {
		const { byName, input, submit } = setup();
		byName.mockResolvedValueOnce([{ name: 'Byte Club' }]);
		await fireEvent.input(input, { target: { value: 'Byte Club' } });
		await vi.advanceTimersByTimeAsync(400);

		let reject!: (error: Error) => void;
		byName.mockReturnValueOnce(new Promise((_, fail) => (reject = fail)));
		await fireEvent.click(submit);
		expect(submit).toBeDisabled();
		expect(input).toHaveAttribute('aria-busy', 'true');
		reject(new Error('Team not found'));
		await vi.advanceTimersByTimeAsync(0);
		expect(screen.getByRole('status')).toHaveTextContent('No team found');
	});

	it('clears the previous field and offers a retry after a failed search', async () => {
		const { byName, byEmail, input, submit } = setup();
		await fireEvent.input(input, { target: { value: 'Byte' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Email' }));
		expect(input).toHaveValue('');
		expect(submit).toBeDisabled();
		byEmail.mockRejectedValueOnce(new Error('Please try later'));
		await fireEvent.input(input, { target: { value: 'club@example.org' } });
		await vi.advanceTimersByTimeAsync(400);
		expect(screen.getByRole('alert')).toHaveTextContent('Please try later');
		await fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
		expect(byEmail).toHaveBeenCalledTimes(2);
		expect(byName).not.toHaveBeenCalled();
	});
});
