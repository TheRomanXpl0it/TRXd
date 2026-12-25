import { api } from '$lib/api';

async function sessionRequest<T>(endpoint: '/info' | '/logout'): Promise<T> {
	// Neither startup nor sign-out should leave someone waiting indefinitely.
	const controller = new AbortController();
	const timeout = setTimeout(
		() => controller.abort(new DOMException('The request timed out.', 'TimeoutError')),
		10_000
	);
	try {
		return await api<T>(endpoint, {
			method: endpoint === '/logout' ? 'POST' : 'GET',
			signal: controller.signal
		});
	} finally {
		clearTimeout(timeout);
	}
}

export function getInfo(): Promise<any | null> {
	return sessionRequest('/info');
}

export async function login(email: string, password: string): Promise<any> {
	return api<any>('/login', {
		headers: { 'content-type': 'application/json' },
		method: 'POST',
		body: JSON.stringify({ email, password })
	});
}

export async function register(email: string, password: string, name: string): Promise<void> {
	await api<void>('/register', {
		headers: { 'content-type': 'application/json' },
		method: 'POST',
		body: JSON.stringify({ email, password, name })
	});
}

export async function requestRegistrationVerification(email: string): Promise<void> {
	await api<void>('/register', {
		headers: { 'content-type': 'application/json' },
		method: 'POST',
		body: JSON.stringify({ email })
	});
}

export async function completeVerifiedRegistration(
	token: string,
	name: string,
	password: string
): Promise<void> {
	await api<void>('/register', {
		headers: { 'content-type': 'application/json' },
		method: 'POST',
		body: JSON.stringify({ token, name, password })
	});
}

export async function logout(): Promise<void> {
	return sessionRequest<void>('/logout');
}
