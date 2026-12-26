<script lang="ts">
	import { onMount } from 'svelte';
	import { createGrid, advanceGrid, stampPattern } from '$lib/utils/pixel-grid';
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

	let grid = createGrid(0, 0);
	let recentActivity: number[] = [];
	let isDarkTheme = $state(false);

	const PATTERNS = [
		{
			name: 'glider',
			weight: 14,
			cells: ['010', '001', '111']
		},
		{
			name: 'lwss',
			weight: 8,
			cells: ['01111', '10001', '00001', '10010']
		},
		{
			name: 'mwss',
			weight: 5,
			cells: ['001111', '110001', '000001', '100010', '010000']
		},
		{
			name: 'pulsar',
			weight: 2,
			cells: [
				'0011100001110',
				'0000000000000',
				'1000010100001',
				'1000010100001',
				'1000010100001',
				'0011100001110',
				'0000000000000',
				'0011100001110',
				'1000010100001',
				'1000010100001',
				'1000010100001',
				'0000000000000',
				'0011100001110'
			]
		},
		{
			name: 'gosper',
			weight: 1,
			cells: [
				'000000000000000000000000100000000000',
				'000000000000000000000010100000000000',
				'000000000000110000001100000000000011',
				'000000000001000100001100000000000011',
				'110000000010000010001100000000000000',
				'110000000010001011000010100000000000',
				'000000000010000010000000100000000000',
				'000000000001000100000000000000000000',
				'000000000000110000000000000000000000'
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
		if (cols === grid.cols && rows === grid.rows) return;

		// Keep the pattern in place when the phone address bar changes the viewport.
		const previous = grid;
		grid = createGrid(cols, rows, previous);
		if (!previous.rows) seedInitialPatterns();
		recentActivity = [];

		canvas.width = cols * TILE_SIZE;
		canvas.height = rows * TILE_SIZE;
		canvas.style.width = cols * TARGET_CELL_SIZE + 'px';
		canvas.style.height = rows * TARGET_CELL_SIZE + 'px';
		if (previous.rows) drawGrid();
	}

	function seedInitialPatterns() {
		const travelers = Math.max(10, Math.floor((grid.cols * grid.rows) / 140));
		const bigPatterns = Math.max(1, Math.floor((grid.cols * grid.rows) / 1200));

		for (let i = 0; i < travelers; i++) {
			injectSpecificPattern(i % 3 === 0 ? 'lwss' : 'glider', true);
		}

		for (let i = 0; i < bigPatterns; i++) {
			if (Math.random() > 0.65) injectSpecificPattern('pulsar', true);
		}

		if (grid.cols > 60 && grid.rows > 35 && Math.random() > 0.45) {
			injectSpecificPattern('gosper', true);
		}
	}

	function nextGeneration() {
		const flips = advanceGrid(grid);
		recentActivity.push(flips);
		if (recentActivity.length > 40) recentActivity.shift();

		const avgActivity = recentActivity.length
			? recentActivity.reduce((a, b) => a + b, 0) / recentActivity.length
			: 0;

		if (avgActivity < Math.max(3, grid.cols * grid.rows * 0.004)) {
			if (Math.random() > 0.45) injectSpecificPattern('glider');
			if (Math.random() > 0.65) injectSpecificPattern('lwss');
			if (Math.random() > 0.88) injectSpecificPattern('mwss');
		}

		if (Math.random() > 0.992) {
			stampPattern(grid, pickPattern().cells);
		}

		if (Math.random() > 0.997 && grid.cols > 60 && grid.rows > 35) {
			injectSpecificPattern('gosper');
		}
	}

	function injectSpecificPattern(name: string, gentle = false) {
		const chosen = PATTERNS.find((p) => p.name === name);
		if (chosen) stampPattern(grid, chosen.cells, gentle);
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
		const context = ctx;
		const { cols, rows, alive, age, glow, tint } = grid;
		if (!context || !cols || !rows) return;
		const primary = theme === 'finished' ? gray : teal;
		const secondary = theme === 'mixed' ? gray : primary;
		const padding = primary.padding;
		context.clearRect(0, 0, canvas.width, canvas.height);
		// Adjacent squares contribute to the same softened edge.
		context.globalCompositeOperation = 'lighter';
		for (let y = 0; y < rows; y++) {
			for (let x = 0; x < cols; x++) {
				const i = y * cols + x;
				if (!alive[i] && glow[i] < 0.04) continue;
				const palette = tint[i] ? secondary : primary;
				let tile = palette.alive;
				if (alive[i] && age[i] < 2) tile = palette.aliveLight;
				else if (alive[i] && age[i] > 8) tile = palette.aliveDark;
				context.globalAlpha = alive[i] ? 0.11 + glow[i] * 0.22 : glow[i] * 0.06;
				context.drawImage(tile, x * TILE_SIZE - padding, y * TILE_SIZE - padding);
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
