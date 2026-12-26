import { onDestroy, tick } from 'svelte';

export const LARGE_BOARD = 48;

// Keep a lightweight, keyed element in the grid/table so scrolling, drag targets,
// browser find and keyboard navigation still work across distant items.
export function createViewport() {
	const updates = new WeakMap<Element, (entry: IntersectionObserverEntry) => void>();
	let observer: IntersectionObserver | undefined;
	onDestroy(() => observer?.disconnect());

	return function item() {
		let near = $state(typeof IntersectionObserver === 'undefined');
		let root: HTMLElement | undefined;

		function observe(node: HTMLElement) {
			if (typeof IntersectionObserver === 'undefined') return;
			observer ??= new IntersectionObserver(
				(entries) => {
					for (const entry of entries) updates.get(entry.target)?.(entry);
				},
				{ rootMargin: '500px 0px' }
			);
			root = node;
			let inside = false;

			function release() {
				if (inside || !root) return;
				// Don't remove the focused control while the user scrolls.
				if (node.contains(document.activeElement)) {
					node.addEventListener('focusout', afterFocus, { once: true });
				} else {
					near = false;
				}
			}
			function afterFocus() {
				queueMicrotask(release);
			}

			updates.set(node, ({ isIntersecting, boundingClientRect }) => {
				inside = isIntersecting;
				if (inside) near = true;
				else if (near) {
					if (boundingClientRect.height) {
						node.style.setProperty('--item-height', `${boundingClientRect.height}px`);
					}
					release();
				}
			});
			observer.observe(node);
			return () => {
				root = undefined;
				node.removeEventListener('focusout', afterFocus);
				updates.delete(node);
				observer?.unobserve(node);
			};
		}

		// A tab from outside the list can land before the observer's first delivery.
		async function reveal(event: FocusEvent) {
			const previous = event.relatedTarget;
			const backwards =
				previous instanceof Node &&
				root &&
				root.compareDocumentPosition(previous) & Node.DOCUMENT_POSITION_FOLLOWING;
			near = true;
			await tick();
			const controls = root?.querySelectorAll<HTMLElement>(
				'button:not(:disabled), a[href], [tabindex="0"]'
			);
			if (!controls) return;
			const visible = Array.from(controls).filter((control) => control.getClientRects().length);
			visible.at(backwards ? -1 : 0)?.focus();
		}

		return {
			observe,
			reveal,
			get near() {
				return near;
			}
		};
	};
}

export type ViewportItem = ReturnType<ReturnType<typeof createViewport>>;
