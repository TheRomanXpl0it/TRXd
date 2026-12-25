import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { api, ApiError } from '$lib/api';

describe('api transport client', () => {
	const originalFetch = globalThis.fetch;
	let mockFetch: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		mockFetch = vi.fn();
		globalThis.fetch = mockFetch as any;
		// Clear cookies
		document.cookie = 'csrf_=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
	});

	afterEach(() => {
		globalThis.fetch = originalFetch;
	});

	it('prefixes relative paths with /api and parses json response', async () => {
		mockFetch.mockResolvedValueOnce(
			new Response(JSON.stringify({ ok: true, data: 123 }), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);

		const result = await api<{ ok: boolean; data: number }>('/test-route');
		expect(mockFetch).toHaveBeenCalledWith(
			'/api/test-route',
			expect.objectContaining({
				credentials: 'include',
				mode: 'cors'
			})
		);
		expect(result).toEqual({ ok: true, data: 123 });
	});

	it('uses the supplied route fetcher for a page load', async () => {
		const routeFetch = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(Response.json({ name: 'Paper Planes' }));
		const result = await api('/challenges/42', {}, routeFetch);
		expect(result).toEqual({ name: 'Paper Planes' });
		expect(routeFetch).toHaveBeenCalledWith('/api/challenges/42', expect.any(Object));
		expect(mockFetch).not.toHaveBeenCalled();
	});

	it('leaves absolute urls intact without prepending /api', async () => {
		mockFetch.mockResolvedValueOnce(
			new Response(JSON.stringify({}), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);

		await api('https://external.example.com/api/data');
		expect(mockFetch).toHaveBeenCalledWith(
			'https://external.example.com/api/data',
			expect.anything()
		);
	});

	it('automatically sets json content-type header and stringifies plain object body', async () => {
		mockFetch.mockResolvedValueOnce(
			new Response(JSON.stringify({ saved: true }), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);

		await api('/submit', {
			method: 'POST',
			body: { flag: 'TRX{test}' } as any
		});

		expect(mockFetch).toHaveBeenCalledWith(
			'/api/submit',
			expect.objectContaining({
				method: 'POST',
				body: JSON.stringify({ flag: 'TRX{test}' }),
				headers: expect.any(Headers)
			})
		);

		const sentHeaders = mockFetch.mock.calls[0][1].headers as Headers;
		expect(sentHeaders.get('content-type')).toBe('application/json');
	});

	it('attaches X-CSRF-Token header from document cookie if present', async () => {
		document.cookie = 'csrf_=secret-csrf-token-123; path=/';

		mockFetch.mockResolvedValueOnce(new Response(null, { status: 204 }));

		await api('/logout', { method: 'POST' });

		const sentHeaders = mockFetch.mock.calls[0][1].headers as Headers;
		expect(sentHeaders.get('X-CSRF-Token')).toBe('secret-csrf-token-123');
	});

	it('returns undefined for 204 No Content responses', async () => {
		mockFetch.mockResolvedValueOnce(new Response(null, { status: 204 }));

		const res = await api('/delete-item', { method: 'DELETE' });
		expect(res).toBeUndefined();
	});

	it('extracts error message from response json on non-ok status', async () => {
		mockFetch.mockResolvedValueOnce(
			new Response(JSON.stringify({ error: 'Invalid challenge ID' }), {
				status: 400,
				statusText: 'Bad Request',
				headers: { 'content-type': 'application/json' }
			})
		);

		await expect(api('/bad-req')).rejects.toThrow('Invalid challenge ID');
	});

	it('extracts message property or errors array from error response', async () => {
		mockFetch.mockResolvedValueOnce(
			new Response(JSON.stringify({ errors: ['First validation error', 'Second'] }), {
				status: 422,
				statusText: 'Unprocessable Entity',
				headers: { 'content-type': 'application/json' }
			})
		);

		await expect(api('/validation')).rejects.toThrow('First validation error');
	});

	it('distinguishes a server outage from a lost connection', async () => {
		mockFetch.mockResolvedValueOnce(
			new Response('Bad Gateway', {
				status: 502,
				statusText: 'Bad Gateway',
				headers: { 'content-type': 'text/plain' }
			})
		);

		await expect(api('/down')).rejects.toThrow('The server could not reach the application.');
	});

	it('handles network failure gracefully', async () => {
		mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

		await expect(api('/offline')).rejects.toThrow(
			'Cannot connect to server. Please check your connection.'
		);
	});

	it('throws ApiError with status and invokes window.alert on 500 for non-GET in admin', async () => {
		const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
		const originalPath = window.location.pathname;
		window.history.pushState({}, '', '/admin/challenges');

		mockFetch.mockResolvedValueOnce(
			new Response(JSON.stringify({ error: 'Database transaction crashed' }), {
				status: 500,
				statusText: 'Internal Server Error',
				headers: { 'content-type': 'application/json' }
			})
		);

		let thrownErr: any;
		try {
			await api('/challenges/order', {
				method: 'PATCH',
				body: JSON.stringify({ chall_id: 1, new_order: 2 })
			});
		} catch (err) {
			thrownErr = err;
		}

		expect(thrownErr).toBeInstanceOf(ApiError);
		expect(thrownErr.status).toBe(500);
		expect(thrownErr.message).toBe('Database transaction crashed');

		expect(alertSpy).toHaveBeenCalledWith(
			expect.stringContaining('Server Error (500): Database transaction crashed')
		);

		window.history.pushState({}, '', originalPath);
		alertSpy.mockRestore();
	});

	it('does NOT invoke window.alert on 500 for GET requests in admin', async () => {
		const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
		const originalPath = window.location.pathname;
		window.history.pushState({}, '', '/admin/challenges');

		mockFetch.mockResolvedValueOnce(
			new Response(JSON.stringify({ error: 'Server error' }), {
				status: 500,
				statusText: 'Internal Server Error',
				headers: { 'content-type': 'application/json' }
			})
		);

		await expect(api('/challenges')).rejects.toThrow('Server error');
		expect(alertSpy).not.toHaveBeenCalled();

		window.history.pushState({}, '', originalPath);
		alertSpy.mockRestore();
	});

	it.each([
		[403, 'The team is suspended', 'The team is suspended'],
		[403, '{"error":"Forbidden","message":"Registration is closed"}', 'Registration is closed'],
		[503, '{"detail":"Scoreboard maintenance"}', 'Scoreboard maintenance'],
		[404, '{"error":"Team not found"}', 'Team not found'],
		[500, '{"error":"Error fetching user"}', 'Error fetching user'],
		[403, '<html><body>Proxy</body></html>', 'do not have permission'],
		[403, '{"error":', 'do not have permission'],
		[403, '403', 'do not have permission']
	] as const)('uses the best available error detail for %s %s', async (status, body, expected) => {
		mockFetch.mockResolvedValueOnce(new Response(body, { status }));
		await expect(api('/info')).rejects.toMatchObject({
			name: 'ApiError',
			status,
			message: expect.stringContaining(expected)
		});
	});

	it('keeps parsed error data and the HTTP status for conflict handling', async () => {
		const data = { error: 'Maximum number of instances reached' };
		mockFetch.mockResolvedValueOnce(Response.json(data, { status: 409 }));
		await expect(api('/instances', { method: 'POST' })).rejects.toMatchObject({
			status: 409,
			data,
			message: data.error
		});
	});

	it('fails fast offline without queueing or sending a write', async () => {
		const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
		try {
			await expect(api('/submissions', { method: 'POST' })).rejects.toThrow("You're offline");
			expect(mockFetch).not.toHaveBeenCalled();
		} finally {
			online.mockRestore();
		}
	});

	it('distinguishes a timeout from an intentional cancellation', async () => {
		for (const name of ['TimeoutError', 'AbortError']) {
			const reason = new DOMException('Aborted', name);
			mockFetch.mockRejectedValueOnce(reason);
			const request = api('/info', { signal: AbortSignal.abort(reason) });
			if (name === 'TimeoutError') await expect(request).rejects.toThrow('timed out');
			else await expect(request).rejects.toBe(reason);
		}
	});
});
