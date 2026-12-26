import { onDestroy, tick } from 'svelte';

export const LARGE_BOARD = 48;

export type ViewportItem = {
	readonly near: boolean;
	observe: (node: HTMLElement) => void | (() => void);
	reveal: (event: FocusEvent) => Promise<void>;
};

// Keep a lightweight, keyed element in the grid/table so scrolling, drag targets,
// browser find and keyboard navigation still work across distant items.
export function createViewport(): () => ViewportItem {
	const items = new WeakMap<Element, Item>();
	let observer: IntersectionObserver | undefined;
	onDestroy(() => observer?.disconnect());

	function release(node: HTMLElement, item: Item) {
		if (item.root !== node || item.inside) return;
		// Don't remove the focused control while the user scrolls.
		if (node.contains(document.activeElement)) {
			node.addEventListener('focusout', afterFocus, { once: true });
		} else {
			item.near = false;
		}
	}

	function afterFocus(event: FocusEvent) {
		const node = event.currentTarget as HTMLElement;
		const item = items.get(node);
		if (item) queueMicrotask(() => release(node, item));
	}

	function update(entries: IntersectionObserverEntry[]) {
		for (const { target, isIntersecting, boundingClientRect } of entries) {
			const item = items.get(target);
			if (!item?.root) continue;
			item.inside = isIntersecting;
			if (isIntersecting) item.near = true;
			else if (item.near) {
				if (boundingClientRect.height) {
					item.root.style.setProperty('--item-height', `${boundingClientRect.height}px`);
				}
				release(item.root, item);
			}
		}
	}

	// A tab from outside the list can land before the observer's first delivery.
	async function reveal(item: Item, event: FocusEvent) {
		const previous = event.relatedTarget;
		const backwards =
			previous instanceof Node &&
			item.root &&
			item.root.compareDocumentPosition(previous) & Node.DOCUMENT_POSITION_FOLLOWING;
		item.near = true;
		await tick();
		const controls = item.root?.querySelectorAll<HTMLElement>(
			'button:not(:disabled), a[href], [tabindex="0"]'
		);
		if (!controls) return;
		const visible = Array.from(controls).filter((control) => control.getClientRects().length);
		visible.at(backwards ? -1 : 0)?.focus();
	}

	// Svelte passes both callbacks detached. Keep their item reference while
	// sharing the observer and focus handlers across the whole list.
	class Item {
		near = $state(typeof IntersectionObserver === 'undefined');
		root?: HTMLElement;
		inside = false;

		observe = (node: HTMLElement) => {
			if (typeof IntersectionObserver === 'undefined') return;
			observer ??= new IntersectionObserver(update, { rootMargin: '500px 0px' });
			this.root = node;
			this.inside = false;
			items.set(node, this);
			observer.observe(node);
			return () => {
				this.root = undefined;
				node.removeEventListener('focusout', afterFocus);
				items.delete(node);
				observer?.unobserve(node);
			};
		};

		reveal = (event: FocusEvent) => reveal(this, event);
	}

	return () => new Item();
}
