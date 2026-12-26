import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { preview } from './preview.mjs';

const repetitions = Number(process.env.RUNS ?? 5);
assert(Number.isInteger(repetitions) && repetitions > 0);
const allGroups = ['load', 'interact', 'frames', 'memory', 'coverage', 'diagnose'];
const groups = process.env.PROFILE_GROUPS?.split(',') ?? allGroups;
for (const name of groups) assert(allGroups.includes(name), 'Unknown profile group ' + name);
const emit = (row) => console.log(JSON.stringify(row));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const server = await preview();
const errors = [];

const ready = {
	home: 'main h1',
	signIn: 'main input#password',
	challenges: '[data-challenge-card="1"] button[aria-label^="View details"]',
	scoreboard: 'table[aria-label="Standings"] tbody tr:not([data-loading-row]) a'
};

// Observe the static shell and the first frame after useful content independently.
function instrument({ selector, chart }) {
	const data = (window.profile = { long: [], cls: 0 });
	for (const type of ['longtask', 'largest-contentful-paint', 'layout-shift']) {
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries()) {
				if (type === 'longtask') data.long.push(entry.duration);
				if (type === 'largest-contentful-paint') data.lcp = entry.startTime;
				if (type === 'layout-shift' && !entry.hadRecentInput) data.cls += entry.value;
			}
		}).observe({ type, buffered: true });
	}
	function check() {
		if (document.querySelector(selector) && (!chart || document.querySelector('[data-series]'))) {
			requestAnimationFrame(() => {
				data.ready = performance.now();
			});
		} else requestAnimationFrame(check);
	}
	requestAnimationFrame(check);
}

async function sample(options, run) {
	server.configure(options);
	const { route, mobile = false } = options;
	const context = await browser.newContext({
		viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
		isMobile: mobile,
		hasTouch: mobile,
		deviceScaleFactor: mobile ? 2 : 1,
		reducedMotion: 'no-preference',
		colorScheme: 'dark'
	});
	try {
		const page = await context.newPage();
		page.setDefaultTimeout(15000);
		page.on('pageerror', (error) => errors.push(String(error)));
		const cdp = await context.newCDPSession(page);
		await cdp.send('Performance.enable');
		if (mobile) {
			await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
			await cdp.send('Network.enable');
			await cdp.send('Network.emulateNetworkConditions', {
				offline: false,
				latency: 60,
				downloadThroughput: 1250000,
				uploadThroughput: 500000
			});
		}
		await page.addInitScript(instrument, { selector: ready[route], chart: route === 'scoreboard' });
		const load = async () => {
			await page.goto(server.origin + '/' + route, { waitUntil: 'domcontentloaded' });
			await page.waitForFunction(() => window.profile.ready > 0);
			if (options.delay)
				await page.waitForFunction(
					() => performance.getEntriesByName(location.origin + '/api/info').length > 0
				);
			await wait(450);
		};
		if (options.coverage) await page.coverage.startJSCoverage();
		await load();
		if (route === 'challenges')
			assert.equal(await page.locator('[data-challenge-card]').count(), options.cards ?? 60);
		if (route === 'scoreboard')
			assert.equal(await page.locator('[data-series]').count(), options.lines ?? 10);
		await run({ page, cdp, load });
		assert.deepEqual(errors, []);
		assert.deepEqual([...server.missing], []);
	} finally {
		await context.close();
	}
}

async function metrics(cdp) {
	const { metrics } = await cdp.send('Performance.getMetrics');
	return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
}

async function heap(cdp) {
	await cdp.send('HeapProfiler.collectGarbage');
	const m = await metrics(cdp);
	const { nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters');
	return { heapMiB: m.JSHeapUsedSize / 1048576, nodes, listeners: jsEventListeners };
}

async function startup({ page, cdp }, options, pass, cached) {
	const timing = await page.evaluate(() => {
		const { long, ready, lcp, cls } = window.profile;
		const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
		const resources = performance.getEntriesByType('resource');
		const info = resources.filter((r) => r.name.endsWith('/api/info'));
		const total = resources.reduce(
			(s, r) => s + r.transferSize,
			performance.getEntriesByType('navigation')[0].transferSize
		);
		const api = resources
			.filter((r) => r.name.includes('/api/'))
			.map((r) => [new URL(r.name).pathname, r.startTime, r.responseEnd]);
		return {
			fcp,
			lcp,
			cls,
			ready: Math.max(fcp, ready),
			transferKiB: total / 1024,
			api,
			infoCalls: info.length,
			longTasks: long.length,
			longest: Math.max(0, ...long),
			blockingMs: long.reduce((s, n) => s + n - 50, 0),
			elements: document.querySelectorAll('*').length
		};
	});
	assert.equal(timing.infoCalls, 1);
	if (options.route === 'challenges' || options.route === 'scoreboard') {
		const expected =
			options.route === 'challenges'
				? ['/api/challenges']
				: ['/api/scoreboard', '/api/scoreboard/graph'];
		assert.deepEqual(
			timing.api.map(([endpoint]) => endpoint).sort(),
			['/api/info', ...expected].sort()
		);
	}
	assert(timing.fcp > 0 && timing.ready > 0);
	emit({ group: 'load', ...options, pass, cached, ...timing, ...(await heap(cdp)) });
}

async function loads() {
	const routes = ['home', 'signIn', 'challenges', 'scoreboard'];
	const cases = [false, true].flatMap((mobile) => routes.map((route) => ({ route, mobile })));
	for (const mobile of [false, true])
		cases.push(
			{ route: 'challenges', mobile, cards: 300 },
			{ route: 'scoreboard', mobile, lines: 50 }
		);
	for (const route of ['home', 'challenges', 'scoreboard']) cases.push({ route, delay: 900 });
	for (let pass = 1; pass <= repetitions; pass++) {
		for (const options of pass % 2 ? cases : [...cases].reverse()) {
			await sample(options, async (run) => {
				await startup(run, options, pass, false);
				if (!options.delay && !options.cards && !options.lines) {
					await run.load();
					await startup(run, options, pass, true);
				}
			});
		}
	}
}

// Interaction costs are per action. Frame runs are normalized to ms of work per second.
function cost(before, after, divisor = 1) {
	const ms = (key) => ((after[key] - before[key]) * 1000) / divisor;
	return {
		scriptMs: ms('ScriptDuration'),
		layoutMs: ms('LayoutDuration') + ms('RecalcStyleDuration'),
		taskMs: ms('TaskDuration')
	};
}

// Collect V8 function coverage in a separate pass so instrumentation does not bias timings.
async function coverage() {
	const manifest = JSON.parse(
		readFileSync(
			new URL('../../.svelte-kit/output/client/.vite/manifest.json', import.meta.url),
			'utf8'
		)
	);
	const names = new Map(Object.values(manifest).map((v) => ['/' + v.file, v.name]));
	for (const route of ['home', 'challenges', 'scoreboard']) {
		await sample({ route, coverage: true }, async ({ page }) => {
			const entries = await page.coverage.stopJSCoverage();
			const resources = await page.evaluate(() =>
				performance
					.getEntriesByType('resource')
					.map((r) => [new URL(r.name).pathname, r.encodedBodySize])
			);
			const bytes = new Map(resources);
			for (const entry of entries) {
				if (!entry.url.startsWith(server.origin)) continue;
				const file = new URL(entry.url).pathname;
				if (!file.endsWith('.js') || !bytes.has(file)) continue;
				const called = entry.functions.filter((fn) => fn.ranges[0].count > 0).length;
				emit({
					group: 'coverage',
					route,
					chunk: names.get(file) ?? file,
					gzipKiB: bytes.get(file) / 1024,
					functions: entry.functions.length,
					called
				});
			}
		});
	}
}

async function interactions() {
	for (const mobile of [false, true])
		for (const cards of [60, 300])
			await sample({ route: 'challenges', mobile, cards }, async ({ page, cdp }) => {
				for (let pass = 0; pass <= repetitions; pass++) {
					for (const action of ['filter', 'clear']) {
						const before = await metrics(cdp);
						// A lightweight placeholder alone is not an interactive card.
						const { count, mounted, elapsed } = await page.evaluate(
							async ({ cards, action }) => {
								const input = document.querySelector('[aria-label="Search challenges"]');
								const frame = () => new Promise(requestAnimationFrame);
								await frame();
								const start = performance.now();
								input.value = action === 'filter' ? 'Challenge ' + cards : '';
								input.dispatchEvent(new Event('input', { bubbles: true }));
								await frame();
								const selector = '[data-challenge-card] button[aria-label^="View details"]';
								while (!document.querySelector(selector)) {
									if (performance.now() - start > 5000) throw new Error('No interactive cards');
									await frame();
								}
								await frame();
								const elapsed = performance.now() - start;
								return {
									count: document.querySelectorAll('[data-challenge-card]').length,
									mounted: document.querySelectorAll(selector).length,
									elapsed
								};
							},
							{ cards, action }
						);
						const after = await metrics(cdp);
						assert.equal(count, action === 'filter' ? 1 : cards);
						if (action === 'filter') assert.equal(mounted, 1);
						else assert(mounted > 0 && mounted < cards);
						if (pass)
							emit({
								group: 'interact',
								mobile,
								cards,
								mounted,
								pass,
								action,
								elapsed,
								...cost(before, after)
							});
						await wait(180);
					}
				}
			});
}

async function frames() {
	const cases = [
		{ route: 'challenges' },
		{ route: 'challenges', cards: 300 },
		{ route: 'scoreboard' },
		{ route: 'scoreboard', lines: 50 },
		{ route: 'challenges', mobile: true },
		{ route: 'scoreboard', mobile: true }
	];
	for (const options of cases) {
		await sample(options, async ({ page, cdp }) => {
			const board = options.route === 'scoreboard';
			for (let pass = 1; pass <= repetitions; pass++) {
				// Alternate order so each motion setting runs first in some trials.
				for (const still of pass % 2 ? [false, true] : [true, false]) {
					await page.emulateMedia({ reducedMotion: still ? 'reduce' : 'no-preference' });
					await wait(300);
					const actions = ['idle', 'scroll'];
					if (board) actions.push('replay');
					if (options.lines && !still) actions.push('no-legend');
					for (const action of actions) {
						const replay = action === 'replay' || action === 'no-legend';
						if (action === 'no-legend')
							await page.locator('button[aria-label="Hide legend"]').click();
						if (replay) {
							await page.locator('button[aria-label="Replay"]').click();
							await page.locator('button[aria-label="Pause"]').waitFor();
						}
						const before = await metrics(cdp);
						const intervals = await page.evaluate(async (action) => {
							const distance = Math.min(document.documentElement.scrollHeight - innerHeight, 2000);
							if (action === 'scroll' && distance <= 0) throw new Error('Empty scroll range');
							const deltas = [];
							let start, last;
							await new Promise((resolve) => {
								function step() {
									const now = performance.now();
									start ??= now;
									if (last != null) deltas.push(now - last);
									last = now;
									const fraction = (now - start) / 2000;
									if (action === 'scroll')
										scrollTo(0, distance * Math.sin(Math.PI * Math.min(fraction, 1)));
									if (fraction < 1) requestAnimationFrame(step);
									else resolve();
								}
								requestAnimationFrame(step);
							});
							return deltas;
						}, action);
						const after = await metrics(cdp);
						const seconds = intervals.reduce((a, b) => a + b, 0) / 1000;
						intervals.sort((a, b) => a - b);
						emit({
							group: 'frames',
							...options,
							pass,
							action,
							still,
							frames: intervals.length,
							fps: intervals.length / seconds,
							p95: intervals[Math.ceil(intervals.length * 0.95) - 1],
							over25: intervals.filter((d) => d > 25).length,
							...cost(before, after, seconds)
						});
						if (replay) {
							await page.locator('button[aria-label="Return to latest scores"]').click();
							await page.locator('button[aria-label="Replay"]').waitFor();
							if (action === 'no-legend')
								await page.locator('button[aria-label="Show legend"]').click();
						}
					}
				}
			}
		});
	}
}

async function visitDialog(page, scenario) {
	const card = '[data-challenge-card="1"] button[aria-label^="View details"]';
	if (scenario === 'native') {
		// Avoid Playwright's locator actions and keyboard events in this control.
		await page.evaluate(async (card) => {
			async function until(test) {
				const start = performance.now();
				while (!test()) {
					if (performance.now() - start > 5000) throw new Error('Dialog did not settle');
					await new Promise(requestAnimationFrame);
				}
			}
			document.querySelector(card).click();
			await until(() => document.querySelector('[role="dialog"] .markdown-content strong'));
			const dialog = document.querySelector('[role="dialog"]');
			const tabs = [...dialog.querySelectorAll('[role="tab"]')];
			tabs.find((tab) => tab.textContent.includes('Solves')).click();
			await until(() => dialog.querySelectorAll('tbody tr a').length === 20);
			dialog.querySelector('[aria-label="Close"]').click();
			await until(() => !dialog.isConnected);
		}, card);
		return;
	}
	await page.locator(card).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByText('Paper planes', { exact: true }).waitFor();
	if (scenario !== 'details') {
		await dialog.getByRole('tab', { name: 'Solves' }).click();
		await dialog.getByRole('link', { name: 'Team 1', exact: true }).waitFor();
		assert.equal(await dialog.locator('tbody tr').count(), 20);
	}
	if (scenario === 'button')
		await dialog.getByRole('button', { name: 'Close', exact: true }).click();
	else await page.keyboard.press('Escape');
	await dialog.waitFor({ state: 'detached' });
}

async function documentListeners(cdp) {
	const { result } = await cdp.send('Runtime.evaluate', {
		expression: 'document',
		objectGroup: 'profile'
	});
	try {
		const { listeners } = await cdp.send('DOMDebugger.getEventListeners', {
			objectId: result.objectId,
			depth: 1
		});
		const counts = {};
		for (const { type } of listeners) counts[type] = (counts[type] ?? 0) + 1;
		return counts;
	} finally {
		await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'profile' });
	}
}

async function memory(scenario = 'combined') {
	await sample({ route: 'challenges' }, async ({ page, cdp }) => {
		const origin = await page.evaluate(() => performance.timeOrigin);
		const nav = page.getByRole('navigation', { name: 'Main navigation' });
		const stops = [];
		if (scenario === 'combined' || scenario === 'scoreboard')
			stops.push(['Scoreboard', '[data-series]']);
		if (scenario === 'combined' || scenario === 'teams')
			stops.push(['Teams', '#directory-table a[href="/team/1"]']);
		if (stops.length) stops.push(['Challenges', ready.challenges]);
		const cycles = scenario === 'combined' ? 10 : 4;
		const before = await documentListeners(cdp);
		for (let cycle = 0; cycle <= cycles; cycle++) {
			if (scenario === 'combined' || !stops.length) await visitDialog(page, scenario);
			for (const [name, selector] of stops) {
				await nav.getByRole('link', { name, exact: true }).click();
				await page.locator(selector).first().waitFor();
				assert.equal(await page.locator('canvas#pixel-bg').count(), name === 'Teams' ? 0 : 1);
			}
			assert.equal(await page.evaluate(() => performance.timeOrigin), origin);
			await wait(400);
			emit({
				group: 'memory',
				scenario,
				cycle,
				...(await heap(cdp)),
				elements: await page.locator('*').count()
			});
		}
		if (scenario === 'combined') {
			await wait(10000);
			emit({
				group: 'settled',
				scenario,
				...(await heap(cdp)),
				elements: await page.locator('*').count()
			});
		} else {
			// Inspect only after sampling so the inspector does not keep measured nodes alive.
			await cdp.send('DOM.enable');
			const { detachedNodes } = await cdp.send('DOM.getDetachedDomNodes');
			const counts = new Map();
			for (const { treeNode } of detachedNodes) {
				const attrs = treeNode.attributes ?? [];
				const key =
					treeNode.nodeName +
					' ' +
					(attrs.includes('data-slot') ? attrs[attrs.indexOf('data-slot') + 1] : '');
				counts.set(key, (counts.get(key) ?? 0) + 1);
			}
			const after = await documentListeners(cdp);
			const added = Object.fromEntries(
				Object.entries(after)
					.map(([k, v]) => [k, v - (before[k] ?? 0)])
					.filter(([, n]) => n > 0)
			);
			emit({
				group: 'detached',
				scenario,
				added,
				roots: [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8)
			});
			// A browser event can still reference the last dialog, but previous
			// visits must be collectible even without another navigation.
			assert((counts.get('DIV dialog-content') ?? 0) <= 1, scenario + ' retained old dialogs');
		}
	});
}

try {
	emit({ group: 'version', chromium: browser.version(), repetitions });
	if (groups.includes('load')) await loads();
	if (groups.includes('interact')) await interactions();
	if (groups.includes('frames')) await frames();
	if (groups.includes('memory')) await memory();
	if (groups.includes('coverage')) await coverage();
	if (groups.includes('diagnose')) {
		for (const scenario of ['scoreboard', 'teams', 'solves', 'details', 'button', 'native'])
			await memory(scenario);
	}
} finally {
	await browser.close();
	server.close();
}
