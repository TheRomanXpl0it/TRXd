import { describe, expect, it, vi } from 'vitest';
import { ChallengeReorder } from '$lib/utils/challenge-order.svelte';
import type { Challenge } from '$lib/types';

const items = [
	{ id: 21, category: 'Web' },
	{ id: 34, category: 'Web' },
	{ id: 55, category: 'Logic' }
] as Challenge[];

function board(rows: boolean) {
	const move = vi.fn(async () => {});
	const reorder = new ChallengeReorder(() => true, move);
	const root = document.createElement(rows ? 'tbody' : 'div');
	const handlers = reorder.targets(items);
	for (const [key, fn] of Object.entries(handlers)) {
		root.addEventListener(key.slice(2), (event) => fn(event as DragEvent));
	}
	const targets = items.map(({ id }) => {
		const row = document.createElement(rows ? 'tr' : 'div');
		if (rows) row.id = 'challenge-row-' + id;
		else row.dataset.challengeCard = String(id);
		const child = document.createElement(rows ? 'td' : 'button');
		row.append(child);
		root.append(row);
		return child;
	});
	return { reorder, targets, move, root };
}

function send(target: Element, type: string, relatedTarget?: Node) {
	const event = new MouseEvent(type, { bubbles: true, cancelable: true, relatedTarget });
	target.dispatchEvent(event);
	return event.defaultPrevented;
}

describe.each([true, false])('delegating drag events (table = %s)', (rows) => {
	it('keeps the active row on nested movement and commits one valid drop', () => {
		const { reorder, targets, move } = board(rows);
		reorder.source = items[0];
		expect(send(targets[0], 'dragover')).toBe(false);
		expect(send(targets[1], 'dragover')).toBe(true);
		expect(reorder.targetId).toBe(34);
		send(targets[1], 'dragleave', targets[1].parentNode!);
		expect(reorder.targetId).toBe(34);
		send(targets[1], 'dragleave', targets[2]);
		expect(reorder.targetId).toBeNull();
		expect(send(targets[1], 'drop')).toBe(true);
		expect(move).toHaveBeenCalledExactlyOnceWith(21, 34, items);
		expect(reorder.source).toBeNull();
	});

	it('prevents external drops onto cards, ignores gaps and rejects other categories', () => {
		const { reorder, targets, move, root } = board(rows);
		expect(send(targets[1], 'drop')).toBe(true);
		expect(send(root, 'drop')).toBe(false);
		reorder.source = items[0];
		expect(send(targets[2], 'dragover')).toBe(false);
		expect(send(targets[2], 'drop')).toBe(true);
		expect(reorder.source).toBeNull();
		expect(reorder.targetId).toBeNull();
		expect(move).not.toHaveBeenCalled();
	});
});
