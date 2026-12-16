<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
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
	let ctx: CanvasRenderingContext2D | null;

	// Game of Life Logic constants
	const TARGET_CELL_SIZE = 16;
	const FPS = 8;
	const MAX_AGE = 14;

	let COLS = 0;
	let ROWS = 0;
	let viewportW = 0;
	let viewportH = 0;
	let isDarkTheme = false;
	let prefersReducedMotion = false;
	let grid: any[] = [];
	let nextGrid: any[] = [];
	let recentActivity: number[] = [];
	let lastTime = 0;
	let animationFrame: number | null = null;
	let themeObserver: MutationObserver | null = null;
	let motionMedia: MediaQueryList | null = null;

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
		if (!canvas) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		viewportW = window.innerWidth;
		viewportH = window.innerHeight;

		canvas.style.width = viewportW + 'px';
		canvas.style.height = viewportH + 'px';
		canvas.width = Math.floor(viewportW * dpr);
		canvas.height = Math.floor(viewportH * dpr);

		if (!ctx) ctx = canvas.getContext('2d', { alpha: true });
		if (!ctx) return;

		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.scale(dpr, dpr);

		const newCols = Math.ceil(viewportW / TARGET_CELL_SIZE);
		const newRows = Math.ceil(viewportH / TARGET_CELL_SIZE);

		if (newCols !== COLS || newRows !== ROWS || !grid.length) {
			COLS = newCols;
			ROWS = newRows;
			grid = Array.from({ length: ROWS }, () =>
				Array.from({ length: COLS }, () => randomCell(0.03))
			);
			nextGrid = Array.from({ length: ROWS }, () =>
				Array.from({ length: COLS }, () => createCell(0, 0, 0))
			);
			seedInitialPatterns();
			recentActivity = [];
		}

		// Resizing clears the canvas, including when reduced motion stops the animation.
		drawGrid();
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

	function countNeighbors(x: number, y: number) {
		let sum = 0;
		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				if (dx === 0 && dy === 0) continue;
				const nx = (x + dx + COLS) % COLS;
				const ny = (y + dy + ROWS) % ROWS;
				sum += grid[ny][nx].s;
			}
		}
		return sum;
	}

	function nextGeneration() {
		if (!grid.length || !nextGrid.length) return;

		for (let y = 0; y < ROWS; y++) {
			for (let x = 0; x < COLS; x++) {
				const cell = grid[y][x];
				const nCell = nextGrid[y][x];
				nCell.s = cell.s;
				nCell.a = cell.a;
				nCell.g = Math.max(0, cell.g * 0.94);
				nCell.t = cell.t;
			}
		}

		let flips = 0;

		for (let y = 0; y < ROWS; y++) {
			for (let x = 0; x < COLS; x++) {
				const cell = grid[y][x];
				const neighbors = countNeighbors(x, y);

				if (cell.s === 0 && neighbors === 3) {
					nextGrid[y][x].s = 1;
					nextGrid[y][x].a = 0;
					nextGrid[y][x].g = 1;
					flips++;
				} else if (cell.s === 1 && (neighbors < 2 || neighbors > 3)) {
					nextGrid[y][x].s = 0;
					nextGrid[y][x].a = 0;
					nextGrid[y][x].g = 0.35;
					flips++;
				} else if (cell.s === 1) {
					nextGrid[y][x].a = Math.min(MAX_AGE, cell.a + 1);
					nextGrid[y][x].g = Math.max(nextGrid[y][x].g, 0.18);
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

	function injectWeightedPattern(targetGrid: any[][], gentle = false) {
		const chosen = pickPattern();
		injectPatternObject(targetGrid, chosen, gentle);
	}

	function injectSpecificPattern(targetGrid: any[][], name: string, gentle = false) {
		const chosen = PATTERNS.find((p) => p.name === name);
		if (chosen) injectPatternObject(targetGrid, chosen, gentle);
	}

	function injectPatternObject(targetGrid: any[][], patternObj: any, gentle = false) {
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

	function drawGrid() {
		if (!ctx || !COLS || !ROWS) return;

		const tealColors = getThemeColorsByTheme('default');
		const grayColors = getThemeColorsByTheme('finished');

		const cellW = Math.ceil(viewportW / COLS);
		const cellH = Math.ceil(viewportH / ROWS);

		ctx.clearRect(0, 0, viewportW, viewportH);

		for (let y = 0; y < ROWS; y++) {
			for (let x = 0; x < COLS; x++) {
				const cell = grid[y][x];
				if (!cell.s && cell.g < 0.04) continue;

				let alpha = 0;

				// Decide color palette
				let palette;
				if (theme === 'mixed') {
					palette = cell.t === 0 ? tealColors : grayColors;
				} else if (theme === 'finished') {
					palette = grayColors;
				} else {
					palette = tealColors;
				}

				let fill = palette.alive;

				if (cell.s) {
					if (cell.a < 2) fill = palette.aliveLight;
					else if (cell.a > 8) fill = palette.aliveDark;
					else fill = palette.alive;

					alpha = 0.11 + Math.min(cell.g * 0.22, 0.22);
				} else {
					fill = palette.alive;
					alpha = cell.g * 0.06;
				}

				const px = x * cellW;
				const py = y * cellH;

				ctx.fillStyle = hexToRgba(fill, alpha);
				ctx.fillRect(px, py, cellW, cellH);
			}
		}
	}

	const rgbCache = new Map<string, string>();
	function hexToRgba(hex: string, alpha: number) {
		let prefix = rgbCache.get(hex);
		if (!prefix) {
			const clean = hex.replace('#', '');
			const full =
				clean.length === 3
					? clean
							.split('')
							.map((c) => c + c)
							.join('')
					: clean;
			const bigint = parseInt(full, 16);
			const r = (bigint >> 16) & 255;
			const g = (bigint >> 8) & 255;
			const b = bigint & 255;
			prefix = `${r}, ${g}, ${b}`;
			rgbCache.set(hex, prefix);
		}
		return `rgba(${prefix}, ${alpha})`;
	}

	function animate(time: number) {
		if (document.hidden || prefersReducedMotion) {
			animationFrame = null;
			return;
		}
		const interval = 1000 / FPS;
		const delta = time - lastTime;
		if (delta >= interval) {
			drawGrid();
			nextGeneration();
			lastTime = time - (delta % interval);
		}
		animationFrame = requestAnimationFrame(animate);
	}

	function startAnimation() {
		if (document.hidden || prefersReducedMotion || animationFrame !== null) return;
		lastTime = performance.now();
		animationFrame = requestAnimationFrame(animate);
	}

	function stopAnimation() {
		if (animationFrame !== null) {
			cancelAnimationFrame(animationFrame);
			animationFrame = null;
		}
	}

	function handleVisibilityChange() {
		if (document.hidden) {
			stopAnimation();
		} else {
			startAnimation();
		}
	}

	function handleMotionChange(e: MediaQueryListEvent) {
		prefersReducedMotion = e.matches;
		if (prefersReducedMotion) {
			stopAnimation();
			drawGrid();
		} else {
			startAnimation();
		}
	}

	onMount(() => {
		isDarkTheme = document.documentElement.classList.contains('dark');
		themeObserver = new MutationObserver(() => {
			isDarkTheme = document.documentElement.classList.contains('dark');
			drawGrid();
		});
		themeObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['class']
		});

		motionMedia = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
		prefersReducedMotion = motionMedia?.matches ?? false;
		motionMedia?.addEventListener?.('change', handleMotionChange);

		resizeCanvas();
		startAnimation();
		window.addEventListener('resize', resizeCanvas);
		document.addEventListener('visibilitychange', handleVisibilityChange);
	});

	onDestroy(() => {
		if (typeof window !== 'undefined') {
			window.removeEventListener('resize', resizeCanvas);
			document.removeEventListener('visibilitychange', handleVisibilityChange);
			motionMedia?.removeEventListener?.('change', handleMotionChange);
			themeObserver?.disconnect();
			stopAnimation();
		}
	});
</script>

<canvas
	bind:this={canvas}
	id="pixel-bg"
	aria-hidden="true"
	style="opacity: {opacity}; --bg-blur: {blurAmount}px"
></canvas>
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
		image-rendering: pixelated;
		pointer-events: none;
		transform: scale(1.03);
		filter: blur(var(--bg-blur, 4px)) saturate(0.9);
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
