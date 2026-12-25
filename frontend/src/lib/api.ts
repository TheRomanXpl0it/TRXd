import { connectionMessage, httpErrorMessage, offlineMessage, userError } from './utils/errors';

const BASE = '/api';

function urlOf(path: string): string {
	if (/^https?:\/\//.test(path)) return path;
	return `${BASE}${path.startsWith('/') ? '' : '/'}${path}`;
}

async function parse<T>(res: Response): Promise<T> {
	if (res.status === 204) return undefined as unknown as T;

	const contentType = res.headers.get('content-type') || '';
	if (contentType.includes('application/json')) {
		try {
			return (await res.json()) as T;
		} catch (error) {
			if (!(error instanceof SyntaxError)) throw error;
			throw new Error('The server returned an unreadable response. Please try again.');
		}
	}
	return (await res.text()) as unknown as T;
}

function getCookie(name: string): string | null {
	if (typeof document === 'undefined') return null;
	const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
	return match ? decodeURIComponent(match[1]) : null;
}

async function errorBody(response: Response): Promise<unknown> {
	const text = await response.text();
	// Some endpoints and proxies send JSON without a JSON content type.
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
}

export class ApiError extends Error {
	status: number;
	response?: Response;
	data?: any;

	constructor(message: string, status: number, response?: Response, data?: any) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.response = response;
		this.data = data;
	}
}

export async function api<T>(
	path: string,
	init: RequestInit = {},
	fetcher: typeof fetch = fetch
): Promise<T> {
	const headers = new Headers(init.headers ?? {});

	let body = init.body;

	// Auto-detect JSON body
	if (body && !headers.has('content-type')) {
		const isPlainObject =
			typeof body === 'object' &&
			body !== null &&
			!(body instanceof FormData) &&
			!(body instanceof Blob) &&
			!(body instanceof URLSearchParams) &&
			!(body instanceof ArrayBuffer) &&
			!ArrayBuffer.isView(body);

		if (isPlainObject) {
			headers.set('content-type', 'application/json');
			body = JSON.stringify(body);
		}
	}

	// CSRF Protection
	const csrf = getCookie('csrf_');
	if (csrf && !headers.has('X-CSRF-Token')) {
		headers.set('X-CSRF-Token', csrf);
	}

	if (typeof navigator !== 'undefined' && navigator.onLine === false)
		throw new Error(offlineMessage);

	const method = (init.method || 'GET').toUpperCase();
	const signal = init.signal ?? (method === 'GET' ? AbortSignal.timeout?.(15_000) : undefined);
	let res: Response;
	let parsedData: unknown;
	try {
		res = await fetcher(urlOf(path), {
			credentials: 'include',
			mode: 'cors',
			...init,
			signal,
			headers,
			body
		});
		if (res.ok) return await parse<T>(res);
		parsedData = await errorBody(res);
	} catch (error) {
		if (signal?.aborted) {
			if (signal.reason?.name === 'TimeoutError') {
				throw new Error('The request timed out. Please try again.');
			}
			throw error;
		}
		throw new Error(userError(error, connectionMessage));
	}

	const errorMessage = httpErrorMessage(res.status, parsedData, path, res.statusText);
	if (
		res.status >= 500 &&
		method !== 'GET' &&
		typeof window !== 'undefined' &&
		(window.location.pathname.startsWith('/admin') || path.startsWith('/admin'))
	) {
		window.alert(`Server Error (${res.status}): ${errorMessage}`);
	}
	throw new ApiError(errorMessage, res.status, res, parsedData);
}
