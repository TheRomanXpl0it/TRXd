<script lang="ts">
	import { onMount } from 'svelte';
	import type { PixelBackgroundTheme } from '$lib/stores/pixel-background';

	let {
		opacity = 0.34,
		overlayOpacity = 0.28,
		blurAmount = 4,
		edgeOverlayOpacity = 0.92,
		darkEdgeOverlayOpacity = 0.84,
		theme = 'default'
	}: {
		opacity?: number;
		overlayOpacity?: number;
		blurAmount?: number;
		edgeOverlayOpacity?: number;
		darkEdgeOverlayOpacity?: number;
		theme?: PixelBackgroundTheme;
	} = $props();

	let canvas: HTMLCanvasElement;
	let ctx = $state.raw<CanvasRenderingContext2D | null>(null);

	// Game of Life Logic constants
	const TARGET_CELL_SIZE = 16;
	// Only the soft edges need more than one sample per cell, even on high-DPI screens.
	const TILE_SIZE = 8;
	const FPS = 8;
	const MAX_AGE = 14;

	let COLS = 0;
	let ROWS = 0;
	type Cell = ReturnType<typeof createCell>;
	let grid: Cell[][] = [];
	let nextGrid: Cell[][] = [];
	let recentActivity: number[] = [];
	let isDarkTheme = $state(false);

	const PATTERNS = [
		{
			name: 'glider',
			weight: 14,
			cells: [
				[0, 1, 0],
				[0, 0, 1],
				[1, 1, 1]
			]
		},
		{
			name: 'lwss',
			weight: 8,
			cells: [
				[0, 1, 1, 1, 1],
				[1, 0, 0, 0, 1],
				[0, 0, 0, 0, 1],
				[1, 0, 0, 1, 0]
			]
		},
		{
			name: 'mwss',
			weight: 5,
			cells: [
				[0, 0, 1, 1, 1, 1],
				[1, 1, 0, 0, 0, 1],
				[0, 0, 0, 0, 0, 1],
				[1, 0, 0, 0, 1, 0],
				[0, 1, 0, 0, 0, 0]
			]
		},
		{
			name: 'pulsar',
			weight: 2,
			cells: [
				[0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0],
				[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
				[1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1],
				[1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1],
				[1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1],
				[0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0],
				[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
				[0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0],
				[1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1],
				[1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1],
				[1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1],
				[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
				[0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0]
			]
		},
		{
			name: 'gosper',
			weight: 1,
			cells: [
				[
					0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0,
					0, 0, 0, 0, 0, 0
				],
				[
					0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0,
					0, 0, 0, 0, 0, 0
				],
				[
					0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0,
					0, 0, 0, 0, 1, 1
				],
				[
					0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0,
					0, 0, 0, 0, 1, 1
				],
				[
					1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0,
					0, 0, 0, 0, 0, 0
				],
				[
					1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0,
					0, 0, 0, 0, 0, 0
				],
				[
					0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0,
					0, 0, 0, 0, 0, 0
				],
				[
					0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
					0, 0, 0, 0, 0, 0
				],
				[
					0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
					0, 0, 0, 0, 0, 0
				]
			]
		}
	];

	function getThemeColorsByTheme(t: string) {
		if (t === 'finished') {
			if (isDarkTheme) {
				return {
					alive: '#a1a1aa', // zinc-400
					aliveLight: '#d4d4d8', // zinc-300
					aliveDark: '#52525b' // zinc-600
				};
			}
			return {
				alive: '#71717a', // zinc-500
				aliveLight: '#a1a1aa', // zinc-400
				aliveDark: '#3f3f46' // zinc-700
			};
		}

		// Success/Teal theme (default)
		if (isDarkTheme) {
			return {
				alive: '#14b8a6', // teal-500
				aliveLight: '#2dd4bf', // teal-400
				aliveDark: '#0f766e' // teal-700
			};
		}
		return {
			alive: '#10b981', // emerald-500
			aliveLight: '#34d399', // emerald-400
			aliveDark: '#065f46' // emerald-700
		};
	}

	function createCell(state = 0, age = 0, glow = 0) {
		return {
			s: state,
			a: age,
			g: glow,
			t: Math.random() > 0.5 ? 1 : 0 // 0: teal, 1: gray
		};
	}

	function randomCell(probability = 0.035) {
		const alive = Math.random() < probability ? 1 : 0;
		return createCell(alive, 0, alive ? 1 : 0);
	}

	function rotatePattern(pattern: number[][]) {
		return pattern[0].map((_, x) => pattern.map((row) => row[x]).reverse());
	}

	function transformPattern(pattern: number[][]) {
		let p = pattern;
		const rotations = Math.floor(Math.random() * 4);
		for (let i = 0; i < rotations; i++) p = rotatePattern(p);
		if (Math.random() > 0.5) p = p.map((row) => [...row].reverse());
		return p;
	}

	function pickPattern() {
		const total = PATTERNS.reduce((sum, p) => sum + p.weight, 0);
		let r = Math.random() * total;
		for (const pattern of PATTERNS) {
			r -= pattern.weight;
			if (r <= 0) return pattern;
		}
		return PATTERNS[0];
	}

	function resizeCanvas() {
		const cols = Math.max(1, Math.ceil(window.innerWidth / TARGET_CELL_SIZE));
		const rows = Math.max(1, Math.ceil(window.innerHeight / TARGET_CELL_SIZE));
		if (cols === COLS && rows === ROWS) return;

		// Keep the pattern in place when the phone address bar changes the viewport.
		const previous = grid;
		COLS = cols;
		ROWS = rows;
		grid = Array.from({ length: rows }, (_, y) =>
			Array.from({ length: cols }, (_, x) => previous[y]?.[x] ?? randomCell(0.03))
		);
		nextGrid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => createCell()));
		if (!previous.length) seedInitialPatterns();
		recentActivity = [];

		canvas.width = cols * TILE_SIZE;
		canvas.height = rows * TILE_SIZE;
		canvas.style.width = cols * TARGET_CELL_SIZE + 'px';
		canvas.style.height = rows * TARGET_CELL_SIZE + 'px';
		if (previous.length) drawGrid();
	}

	function seedInitialPatterns() {
		const travelers = Math.max(10, Math.floor((COLS * ROWS) / 140));
		const bigPatterns = Math.max(1, Math.floor((COLS * ROWS) / 1200));

		for (let i = 0; i < travelers; i++) {
			injectSpecificPattern(grid, i % 3 === 0 ? 'lwss' : 'glider', true);
		}

		for (let i = 0; i < bigPatterns; i++) {
			if (Math.random() > 0.65) injectSpecificPattern(grid, 'pulsar', true);
		}

		if (COLS > 60 && ROWS > 35 && Math.random() > 0.45) {
			injectSpecificPattern(grid, 'gosper', true);
		}
	}

	function nextGeneration() {
		let flips = 0;
		for (let y = 0; y < ROWS; y++) {
			const above = grid[y === 0 ? ROWS - 1 : y - 1];
			const row = grid[y];
			const below = grid[y === ROWS - 1 ? 0 : y + 1];
			for (let x = 0; x < COLS; x++) {
				const left = x === 0 ? COLS - 1 : x - 1;
				const right = x === COLS - 1 ? 0 : x + 1;
				const neighbors =
					above[left].s +
					above[x].s +
					above[right].s +
					row[left].s +
					row[right].s +
					below[left].s +
					below[x].s +
					below[right].s;
				const cell = row[x];
				const next = nextGrid[y][x];
				next.t = cell.t;
				next.s = neighbors === 3 || (cell.s && neighbors === 2) ? 1 : 0;
				next.a = next.s && cell.s ? Math.min(MAX_AGE, cell.a + 1) : 0;
				if (cell.s !== next.s) {
					next.g = next.s ? 1 : 0.35;
					flips++;
				} else {
					next.g = Math.max(next.s ? 0.18 : 0, cell.g * 0.94);
				}
			}
		}

		recentActivity.push(flips);
		if (recentActivity.length > 40) recentActivity.shift();

		const avgActivity = recentActivity.length
			? recentActivity.reduce((a, b) => a + b, 0) / recentActivity.length
			: 0;

		if (avgActivity < Math.max(3, COLS * ROWS * 0.004)) {
			if (Math.random() > 0.45) injectSpecificPattern(nextGrid, 'glider');
			if (Math.random() > 0.65) injectSpecificPattern(nextGrid, 'lwss');
			if (Math.random() > 0.88) injectSpecificPattern(nextGrid, 'mwss');
		}

		if (Math.random() > 0.992) {
			injectWeightedPattern(nextGrid);
		}

		if (Math.random() > 0.997 && COLS > 60 && ROWS > 35) {
			injectSpecificPattern(nextGrid, 'gosper');
		}

		const temp = grid;
		grid = nextGrid;
		nextGrid = temp;
	}

	function injectWeightedPattern(targetGrid: Cell[][], gentle = false) {
		const chosen = pickPattern();
		injectPatternObject(targetGrid, chosen, gentle);
	}

	function injectSpecificPattern(targetGrid: Cell[][], name: string, gentle = false) {
		const chosen = PATTERNS.find((p) => p.name === name);
		if (chosen) injectPatternObject(targetGrid, chosen, gentle);
	}

	function injectPatternObject(
		targetGrid: Cell[][],
		patternObj: (typeof PATTERNS)[number],
		gentle = false
	) {
		const pattern = transformPattern(patternObj.cells);
		const ph = pattern.length;
		const pw = pattern[0].length;
		const startX = Math.floor(Math.random() * Math.max(1, COLS - pw));
		const startY = Math.floor(Math.random() * Math.max(1, ROWS - ph));

		for (let y = 0; y < ph; y++) {
			for (let x = 0; x < pw; x++) {
				if (!pattern[y][x]) continue;
				const gx = startX + x;
				const gy = startY + y;
				if (gx >= 0 && gx < COLS && gy >= 0 && gy < ROWS) {
					targetGrid[gy][gx].s = 1;
					targetGrid[gy][gx].a = gentle ? Math.floor(Math.random() * 5) : 0;
					targetGrid[gy][gx].g = 1;
				}
			}
		}
	}

	// Blur a small square once per color. A CSS blur on a fixed, viewport-sized
	// canvas makes the browser filter the entire background during scrolling.
	function createTile(color: string, radius: number, padding: number) {
		const tile = document.createElement('canvas');
		tile.width = tile.height = TILE_SIZE + 2 * padding;
		const brush = tile.getContext('2d')!;
		brush.fillStyle = color;
		if (radius > 0 && typeof brush.filter !== 'string') {
			// Older canvas implementations can draw the soft square as a shadow.
			brush.shadowColor = color;
			brush.shadowBlur = 2 * radius;
			brush.shadowOffsetX = tile.width;
			brush.fillRect(padding - tile.width, padding, TILE_SIZE, TILE_SIZE);
		} else {
			brush.filter = 'blur(' + radius + 'px) saturate(0.9)';
			brush.fillRect(padding, padding, TILE_SIZE, TILE_SIZE);
		}
		return tile;
	}

	function createPalette(name: PixelBackgroundTheme) {
		const colors = getThemeColorsByTheme(name);
		const radius = (blurAmount * TILE_SIZE) / TARGET_CELL_SIZE;
		const padding = Math.ceil(3 * radius);
		return {
			padding,
			alive: createTile(colors.alive, radius, padding),
			aliveLight: createTile(colors.aliveLight, radius, padding),
			aliveDark: createTile(colors.aliveDark, radius, padding)
		};
	}

	const teal = $derived(createPalette('default'));
	const gray = $derived(createPalette('finished'));

	function drawGrid() {
		if (!ctx || !COLS || !ROWS) return;
		const primary = theme === 'finished' ? gray : teal;
		const secondary = theme === 'mixed' ? gray : primary;
		const padding = primary.padding;
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		// Adjacent squares contribute to the same softened edge.
		ctx.globalCompositeOperation = 'lighter';
		for (let y = 0; y < ROWS; y++) {
			for (let x = 0; x < COLS; x++) {
				const cell = grid[y][x];
				if (!cell.s && cell.g < 0.04) continue;
				const palette = cell.t ? secondary : primary;
				let tile = palette.alive;
				if (cell.s && cell.a < 2) tile = palette.aliveLight;
				else if (cell.s && cell.a > 8) tile = palette.aliveDark;
				ctx.globalAlpha = cell.s ? 0.11 + cell.g * 0.22 : cell.g * 0.06;
				ctx.drawImage(tile, x * TILE_SIZE - padding, y * TILE_SIZE - padding);
			}
		}
	}

	// Update the palette on route and theme changes even with motion disabled.
	$effect(() => {
		drawGrid();
	});

	onMount(() => {
		ctx = canvas.getContext('2d');
		if (!ctx) return;
		const media = window.matchMedia('(prefers-reduced-motion: reduce)');
		let timer: ReturnType<typeof setInterval> | undefined;
		function syncPlayback() {
			clearInterval(timer);
			if (document.hidden || media.matches) return;
			timer = setInterval(() => {
				nextGeneration();
				drawGrid();
			}, 1000 / FPS);
		}

		function syncTheme() {
			isDarkTheme = document.documentElement.classList.contains('dark');
		}
		const observer = new MutationObserver(syncTheme);
		observer.observe(document.documentElement, { attributeFilter: ['class'] });
		syncTheme();
		resizeCanvas();
		syncPlayback();
		media.addEventListener('change', syncPlayback);
		window.addEventListener('resize', resizeCanvas);
		document.addEventListener('visibilitychange', syncPlayback);

		return () => {
			clearInterval(timer);
			observer.disconnect();
			media.removeEventListener('change', syncPlayback);
			window.removeEventListener('resize', resizeCanvas);
			document.removeEventListener('visibilitychange', syncPlayback);
		};
	});
</script>

<canvas bind:this={canvas} id="pixel-bg" aria-hidden="true" style:opacity></canvas>
<div
	id="bg-overlay"
	style="--overlay-opacity: {overlayOpacity}; --edge-overlay-opacity: {edgeOverlayOpacity}; --dark-edge-overlay-opacity: {darkEdgeOverlayOpacity}"
></div>

<style>
	#pixel-bg {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		z-index: 1;
		pointer-events: none;
		transform: scale(1.03);
		background: transparent;
	}

	#bg-overlay {
		position: fixed;
		inset: 0;
		z-index: 2;
		pointer-events: none;
		background:
			radial-gradient(
				circle at 50% 50%,
				transparent 0,
				transparent 10rem,
				rgb(247 247 248 / calc(var(--overlay-opacity) * 1)) 24rem,
				rgb(247 247 248 / var(--edge-overlay-opacity, 0.92)) 44rem
			),
			linear-gradient(
				to bottom,
				rgb(247 247 248 / var(--edge-overlay-opacity, 0.92)) 0%,
				transparent 22%,
				transparent 78%,
				rgb(247 247 248 / var(--edge-overlay-opacity, 0.92)) 100%
			);
	}

	:global(.dark) #bg-overlay {
		background:
			radial-gradient(
				circle at 50% 50%,
				transparent 0,
				transparent 10rem,
				rgb(5 5 5 / calc(var(--overlay-opacity) * 0.71)) 24rem,
				rgb(5 5 5 / var(--dark-edge-overlay-opacity, 0.84)) 44rem
			),
			linear-gradient(
				to bottom,
				rgb(5 5 5 / var(--dark-edge-overlay-opacity, 0.84)) 0%,
				transparent 22%,
				transparent 78%,
				rgb(5 5 5 / var(--dark-edge-overlay-opacity, 0.84)) 100%
			);
	}
</style>
