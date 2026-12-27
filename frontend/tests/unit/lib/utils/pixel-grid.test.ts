import { afterEach, describe, expect, it, vi } from 'vitest';
import { advanceGrid, createGrid, stampPattern } from '$lib/utils/pixel-grid';

afterEach(() => {
	vi.restoreAllMocks();
});

describe('pixel background', () => {
	it('keeps the existing seed sequence and preserves the overlap on resize', () => {
		const random = vi.spyOn(Math, 'random').mockReturnValue(0.6);
		random.mockReturnValueOnce(0.02).mockReturnValueOnce(0.5);
		const original = createGrid(2, 2);
		expect(Array.from(original.alive)).toEqual([1, 0, 0, 0]);
		expect(Array.from(original.tint)).toEqual([0, 1, 1, 1]);
		expect(Array.from(original.next)).toEqual([1, 1, 1, 1]);
		expect(random).toHaveBeenCalledTimes(12);
		original.age[2] = 9;
		original.glow[2] = 0.123456789;

		random.mockClear();
		const wider = createGrid(3, 2, original);
		expect(random).toHaveBeenCalledTimes(10);
		expect(Array.from(wider.alive)).toEqual([1, 0, 0, 0, 0, 0]);
		expect(Array.from(wider.glow)).toEqual([1, 0, 0, 0.123456789, 0, 0]);
		expect(Array.from(wider.age)).toEqual([0, 0, 0, 9, 0, 0]);
		expect(Array.from(wider.tint)).toEqual([0, 1, 1, 1, 1, 1]);
		const smaller = createGrid(1, 2, wider);
		expect(Array.from(smaller.glow)).toEqual([1, 0.123456789]);
	});

	it('reuses both buffers and clamps the glow and age of a still life', () => {
		const grid = createGrid(6, 6);
		grid.alive.fill(0);
		grid.glow.fill(0);
		for (const i of [14, 15, 20, 21]) {
			grid.alive[i] = 1;
			grid.glow[i] = 1;
		}
		const first = grid.alive;
		const second = grid.next;
		for (let n = 0; n < 60; n++) expect(advanceGrid(grid)).toBe(0);
		expect(grid.alive).toBe(first);
		expect(grid.next).toBe(second);
		expect(grid.age[14]).toBe(14);
		expect(grid.glow[14]).toBe(0.18);
	});

	it.each([
		[1, 1],
		[1, 3],
		[3, 1],
		[2, 5],
		[11, 2],
		[11, 7],
		[2, 2],
		[5, 3],
		[7, 9]
	])('matches wrapped neighbors and fading edges on a %i by %i canvas', (cols, rows) => {
		const grid = createGrid(cols, rows);
		// A line straddling the horizontal boundary also reaches the top and bottom rows.
		grid.alive.fill(0);
		for (const i of [cols - 1, 0, 1 % cols]) grid.alive[i] = 1;
		// Interior and edge cells in the same row must not borrow a stale column.
		if (cols === 11) {
			grid.alive[cols + 2] = 1;
			grid.alive[cols + 3] = 1;
			grid.alive[grid.alive.length - 2] = 1;
		}
		grid.glow.set(grid.alive);
		const tints = grid.tint.slice();
		let cells = Array.from(grid.alive, (s) => ({ s, glow: s, age: 0 }));
		for (let tick = 0; tick < 60; tick++) {
			let flips = 0;
			cells = cells.map((cell, i) => {
				const x = i % cols;
				const y = Math.floor(i / cols);
				let neighbors = 0;
				for (let dy = -1; dy <= 1; dy++) {
					for (let dx = -1; dx <= 1; dx++) {
						if (dx || dy)
							neighbors += cells[((y + dy + rows) % rows) * cols + ((x + dx + cols) % cols)].s;
					}
				}
				const s = neighbors === 3 || (neighbors === 2 && cell.s) ? 1 : 0;
				if (s !== cell.s) flips++;
				return {
					s,
					age: cell.s && s ? Math.min(cell.age + 1, 14) : 0,
					glow: cell.s === s ? Math.max(s ? 0.18 : 0, cell.glow * 0.94) : s ? 1 : 0.35
				};
			});
			expect(advanceGrid(grid)).toBe(flips);
			expect(Array.from(grid.alive)).toEqual(cells.map((cell) => cell.s));
			expect(Array.from(grid.age)).toEqual(cells.map((cell) => cell.age));
			expect(Array.from(grid.glow)).toEqual(cells.map((cell) => cell.glow));
			expect(grid.tint).toEqual(tints);
		}
	});
});

describe('placing background patterns', () => {
	const pattern = ['100', '011'];
	const turns = [pattern, ['01', '10', '10'], ['110', '001'], ['01', '01', '10']];
	for (const [rotation, expected] of turns.entries()) {
		it.each([false, true])(
			`places turn ${rotation} with mirror %s and stable starting ages`,
			(mirror) => {
				const grid = createGrid(expected[0].length, expected.length);
				grid.alive.fill(0);
				grid.glow.fill(0);
				vi.spyOn(Math, 'random')
					.mockReturnValueOnce(rotation / 4)
					.mockReturnValueOnce(mirror ? 0.75 : 0.25)
					.mockReturnValueOnce(0)
					.mockReturnValueOnce(0)
					.mockReturnValueOnce(0.2)
					.mockReturnValueOnce(0.4)
					.mockReturnValueOnce(0.6);
				stampPattern(grid, pattern, true);
				const rows = mirror ? expected.map((r) => [...r].reverse().join('')) : expected;
				expect(Array.from(grid.alive).join('')).toBe(rows.join(''));
				expect(Array.from(grid.glow)).toEqual(Array.from(grid.alive));
				expect(Array.from(grid.age).filter(Boolean)).toEqual([1, 2, 3]);
			}
		);
	}
	it('clips larger patterns to very small viewports', () => {
		const grid = createGrid(2, 1);
		grid.alive.fill(0);
		const calls = vi.spyOn(Math, 'random').mockReturnValue(0);
		stampPattern(grid, pattern, true);
		expect(Array.from(grid.alive)).toEqual([1, 0]);
		expect(calls).toHaveBeenCalledTimes(5);
	});
});
