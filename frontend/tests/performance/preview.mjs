// Serve only the built files and read-only fixtures, in process, without a backend.
// Real HTTP caching is important here. Intercepting requests in Playwright disables it.
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { once } from 'node:events';

const types = {
	html: 'text/html',
	js: 'text/javascript',
	css: 'text/css',
	json: 'application/json',
	svg: 'image/svg+xml',
	ico: 'image/x-icon',
	txt: 'text/plain'
};
const categories = ['Web', 'Crypto', 'Forensics', 'Pwn', 'Reverse', 'Misc'];
// A finished event keeps scheduled refreshes out of timed samples.
const start = Date.UTC(2026, 2, 20, 10);
const time = (hours) => new Date(start + 3600000 * hours).toISOString();
const list = (n, item) => Array.from({ length: n }, (_, i) => item(i + 1));

function fixtures({ route, cards = 60, lines = 10, points = 60 }) {
	const info = {
		user_mode: false,
		email_verification: true,
		start_time: time(0),
		end_time: time(24),
		...(route === 'signIn' || route === 'home'
			? {}
			: { id: 5, team_id: 1, name: 'Luna', role: 'Player' })
	};
	const teams = list(100, (id) => ({
		id,
		name: 'Team ' + id,
		country: ['ITA', 'FRA', 'DEU', 'ESP'][id % 4],
		score: (110 - id) * points,
		badges: id % 3 ? [] : ['Web']
	}));
	const solves = list(1000, (id) => ({ id, name: 'Team ' + id, timestamp: time(id / 50) }));
	const challenges = list(cards, (id) => ({
		id,
		name: 'Challenge ' + id,
		category: categories[(id - 1) % categories.length],
		points: 100 + 50 * (id % 7),
		tags: ['intro', id % 2 ? 'logic' : 'tools'],
		solved: id % 5 === 0,
		solves: solves.length,
		description: '**Paper planes**\n\nFind the flag for challenge ' + id + '.'
	}));
	const graph = teams.slice(0, lines).map(({ id, name }) => ({
		team_id: id,
		team_name: name,
		submissions: list(points, (i) => ({
			timestamp: time((23 * (i + id / 110)) / (points + 1)),
			score: (110 - id) * i,
			first_blood: i % lines === id - 1
		}))
	}));
	return {
		'/api/info': info,
		'/api/challenges': challenges,
		'/api/challenges/1/solves': solves,
		'/api/scoreboard': { total: teams.length, teams: teams.slice(0, 20) },
		'/api/teams': { total: teams.length, teams: teams.slice(0, 20) },
		'/api/scoreboard/graph': graph
	};
}

function asset(type, data) {
	const bytes = gzipSync(data, { level: 6 });
	return {
		bytes,
		headers: { 'Content-Type': type, 'Content-Encoding': 'gzip', 'Content-Length': bytes.length }
	};
}

export async function preview() {
	const root = new URL('../../build/', import.meta.url);
	const assets = new Map();
	for (const file of readdirSync(root, { recursive: true })) {
		const type = types[file.split('.').at(-1)];
		if (type) assets.set('/' + file, asset(type, readFileSync(new URL(file, root))));
	}
	let api;
	let delay;
	const missing = new Set();
	const server = createServer((req, res) => {
		const url = req.url.split('?')[0];
		const file = url.startsWith('/api/')
			? api.get(url)
			: (assets.get(url) ?? (!url.includes('.') && assets.get('/index.html')));
		if (!file || req.method !== 'GET') {
			missing.add(req.method + ' ' + url);
			res.writeHead(404).end();
			return;
		}
		const send = () => {
			res.writeHead(200, {
				...file.headers,
				'Cache-Control': url.startsWith('/_app/immutable/')
					? 'max-age=31536000, immutable'
					: 'no-store'
			});
			res.end(file.bytes);
		};
		if (url === '/api/info' && delay) setTimeout(send, delay);
		else send();
	});
	server.listen(0, '127.0.0.1');
	await once(server, 'listening');
	return {
		origin: 'http://127.0.0.1:' + server.address().port,
		configure(options) {
			api = new Map(
				Object.entries(fixtures(options)).map(([key, data]) => [
					key,
					asset(types.json, JSON.stringify(data))
				])
			);
			delay = options.delay ?? 0;
		},
		missing,
		close: () => server.close()
	};
}
