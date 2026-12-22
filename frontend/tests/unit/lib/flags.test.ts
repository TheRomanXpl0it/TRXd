import { describe, expect, it, vi } from 'vitest';
import { updateFlag } from '$lib/flags';

const api = vi.hoisted(() => vi.fn());
vi.mock('$lib/api', () => ({ api }));

describe('flag updates', () => {
	it('sends only changed fields while preserving an explicit false regex value', async () => {
		const flag = crypto.randomUUID();
		const renamed = crypto.randomUUID();
		const previous = { flag, regex: true };
		await updateFlag(previous, { flag, regex: false }, 42);
		await updateFlag(previous, { flag: renamed, regex: true }, 42);
		await updateFlag(previous, { flag: renamed, regex: false }, 42);

		const requests = api.mock.calls.map(([url, request]) => [
			url,
			request.method,
			JSON.parse(request.body)
		]);
		expect(requests).toEqual([
			['/flags', 'PATCH', { chall_id: 42, flag, regex: false }],
			['/flags', 'PATCH', { chall_id: 42, flag, new_flag: renamed }],
			['/flags', 'PATCH', { chall_id: 42, flag, new_flag: renamed, regex: false }]
		]);
	});
});
