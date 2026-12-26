import { render, screen, waitFor } from '@testing-library/svelte';
import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Harness from '../../fixtures/viewport-harness.svelte';

function mockObserver() {
	const start = vi.fn();
	const observe = vi.fn();
	const unobserve = vi.fn();
	const disconnect = vi.fn();
	let deliver: (entries: IntersectionObserverEntry[]) => void;
	vi.stubGlobal(
		'IntersectionObserver',
		class {
			constructor(callback: typeof deliver, options: IntersectionObserverInit) {
				deliver = callback;
				start(options);
			}
			observe = observe;
			unobserve = unobserve;
			disconnect = disconnect;
		}
	);
	function update(target: Element, isIntersecting: boolean, height = 0) {
		const entry = { target, isIntersecting, boundingClientRect: { height } };
		deliver([entry as IntersectionObserverEntry]);
	}
	return { start, observe, unobserve, disconnect, update };
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('Large board viewport', () => {
	it('shares the observer, remembers row heights and releases detached rows', async () => {
		const io = mockObserver();
		const { rerender, unmount } = render(Harness);
		const first = screen.getByTestId('row-1');
		const second = screen.getByTestId('row-2');
		expect(io.start).toHaveBeenCalledTimes(1);
		expect(io.start).toHaveBeenCalledWith({ rootMargin: '500px 0px' });
		expect(io.observe).toHaveBeenCalledWith(first);
		expect(io.observe).toHaveBeenCalledWith(second);
		io.update(first, true);
		await tick();
		expect(first).toHaveTextContent('First 1');
		expect(second).toHaveTextContent('Preview 2');
		io.update(first, false, 83.5);
		await tick();
		expect(first).toHaveTextContent('Preview 1');
		expect(first.style.getPropertyValue('--item-height')).toBe('83.5px');
		await rerender({ rows: [2] });
		expect(io.unobserve).toHaveBeenCalledWith(first);
		io.update(first, true);
		io.update(second, true);
		await tick();
		expect(second).toHaveTextContent('First 2');
		unmount();
		expect(io.unobserve).toHaveBeenCalledWith(second);
		expect(io.disconnect).toHaveBeenCalledTimes(1);
	});

	it('keeps focus within an offscreen item and ignores a pending release after reentry', async () => {
		const io = mockObserver();
		render(Harness);
		const row = screen.getByTestId('row-1');
		io.update(row, true);
		await tick();
		screen.getByText('First 1').focus();
		io.update(row, false);
		screen.getByText('Last 1').focus();
		await tick();
		expect(screen.getByText('Last 1')).toHaveFocus();
		screen.getByText('After').focus();
		io.update(row, true);
		await tick();
		expect(row).toHaveTextContent('First 1');
		screen.getByText('First 1').focus();
		io.update(row, false);
		screen.getByText('Before').focus();
		await waitFor(() => expect(row).toHaveTextContent('Preview 1'));
	});

	it('moves focus into the first or last visible control before the initial observer delivery', async () => {
		mockObserver();
		vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
			return { length: this.hasAttribute('hidden') ? 0 : 1 } as DOMRectList;
		});
		render(Harness);
		screen.getByText('Before').focus();
		screen.getByText('Preview 1').focus();
		await waitFor(() => expect(screen.getByText('First 1')).toHaveFocus());
		screen.getByText('After').focus();
		screen.getByText('Preview 2').focus();
		await waitFor(() => expect(screen.getByText('Last 2')).toHaveFocus());
	});

	it('renders all controls if IntersectionObserver is unavailable', () => {
		vi.stubGlobal('IntersectionObserver', undefined);
		render(Harness);
		expect(screen.getByText('First 1')).toBeInTheDocument();
		expect(screen.getByText('First 2')).toBeInTheDocument();
		expect(screen.queryByText(/Preview/)).not.toBeInTheDocument();
	});
});
