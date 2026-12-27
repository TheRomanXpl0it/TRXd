const MAX_AGE = 14;

export interface PixelGrid {
	cols: number;
	rows: number;
	alive: Uint8Array;
	next: Uint8Array;
	age: Uint8Array;
	tint: Uint8Array;
	glow: Float64Array;
}

export function createGrid(cols: number, rows: number, previous?: PixelGrid): PixelGrid {
	const size = cols * rows;
	const alive = new Uint8Array(size);
	const age = new Uint8Array(size);
	const tint = new Uint8Array(size);
	const glow = new Float64Array(size);

	for (let y = 0; y < rows; y++) {
		for (let x = 0; x < cols; x++) {
			const i = y * cols + x;
			if (previous && y < previous.rows && x < previous.cols) {
				const source = y * previous.cols + x;
				alive[i] = previous.alive[source];
				age[i] = previous.age[source];
				tint[i] = previous.tint[source];
				glow[i] = previous.glow[source];
			} else {
				alive[i] = Math.random() < 0.03 ? 1 : 0;
				glow[i] = alive[i];
				tint[i] = Math.random() > 0.5 ? 1 : 0;
			}
		}
	}

	// Seed the scratch buffer with the old second grid's tints to keep
	// pattern placement identical. The first generation overwrites it.
	const next = new Uint8Array(size);
	for (let i = 0; i < size; i++) next[i] = Math.random() > 0.5 ? 1 : 0;
	return { cols, rows, alive, next, age, tint, glow };
}

export function advanceGrid(grid: PixelGrid) {
	const { cols, rows, alive, next, age, glow } = grid;
	let flips = 0;
	for (let y = 0; y < rows; y++) {
		const row = y * cols;
		const above = y === 0 ? (rows - 1) * cols : row - cols;
		const below = y === rows - 1 ? 0 : row + cols;
		// Slide a three-column window across the row. Only the entering
		// column needs fresh reads, including when it wraps at the right edge.
		let left = alive[above + cols - 1] + alive[row + cols - 1] + alive[below + cols - 1];
		let middle = alive[above] + alive[row] + alive[below];
		for (let x = 0; x < cols; x++) {
			const entering = x === cols - 1 ? 0 : x + 1;
			const right = alive[above + entering] + alive[row + entering] + alive[below + entering];
			const i = row + x;
			const neighbors = left + middle + right - alive[i];
			left = middle;
			middle = right;
			const state = neighbors === 3 || (alive[i] && neighbors === 2) ? 1 : 0;
			next[i] = state;
			// Only the live state is read by neighboring cells. Age and glow
			// can be updated in place, keeping the original glow precision.
			age[i] = state && alive[i] ? Math.min(MAX_AGE, age[i] + 1) : 0;
			if (alive[i] !== state) {
				glow[i] = state ? 1 : 0.35;
				flips++;
			} else {
				glow[i] = Math.max(state ? 0.18 : 0, glow[i] * 0.94);
			}
		}
	}
	grid.alive = next;
	grid.next = alive;
	return flips;
}

// Read the rotated pattern in output order without allocating, reversing
// and transposing a new matrix for every placement.
export function stampPattern(grid: PixelGrid, pattern: string[], gentle = false) {
	const rotation = Math.floor(Math.random() * 4);
	const mirror = Math.random() > 0.5;
	const sideways = rotation % 2 === 1;
	const height = pattern.length;
	const width = pattern[0].length;
	const cols = sideways ? height : width;
	const rows = sideways ? width : height;
	const startX = Math.floor(Math.random() * Math.max(1, grid.cols - cols));
	const startY = Math.floor(Math.random() * Math.max(1, grid.rows - rows));

	for (let y = 0; y < rows && startY + y < grid.rows; y++) {
		for (let x = 0; x < cols && startX + x < grid.cols; x++) {
			const column = mirror ? cols - 1 - x : x;
			const px = sideways ? y : column;
			const py = sideways ? column : y;
			const sx = rotation >= 2 ? width - 1 - px : px;
			const sy = rotation === 1 || rotation === 2 ? height - 1 - py : py;
			if (pattern[sy][sx] !== '1') continue;
			const i = (startY + y) * grid.cols + startX + x;
			grid.alive[i] = 1;
			grid.age[i] = gentle ? Math.floor(Math.random() * 5) : 0;
			grid.glow[i] = 1;
		}
	}
}
