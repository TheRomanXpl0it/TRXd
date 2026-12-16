import { replaceState } from '$app/navigation';

export const PENDING_SIGNUP_KEY = 'pending-signup';

export type PendingSignup = {
	email: string;
	name?: string;
	password?: string;
};

export function readPendingSignup(): PendingSignup | null {
	if (typeof window === 'undefined') return null;
	try {
		const raw = sessionStorage.getItem(PENDING_SIGNUP_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as Partial<PendingSignup>;
		if (typeof parsed.email !== 'string' || !parsed.email) return null;

		return {
			email: parsed.email,
			name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : undefined,
			password: typeof parsed.password === 'string' ? parsed.password : undefined
		};
	} catch {
		clearPendingSignup();
		return null;
	}
}

export function savePendingSignup({ email }: Pick<PendingSignup, 'email'>) {
	if (typeof window === 'undefined') return;
	try {
		sessionStorage.setItem(PENDING_SIGNUP_KEY, JSON.stringify({ email }));
	} catch {
		// The verification form still works without browser storage.
	}
}

export function clearPendingSignup() {
	if (typeof window === 'undefined') return;
	try {
		sessionStorage.removeItem(PENDING_SIGNUP_KEY);
	} catch {
		// Nothing to clear when browser storage is unavailable.
	}
}

export function clearVerificationTokenFromUrl() {
	if (typeof window === 'undefined') return;
	const nextUrl = new URL(window.location.href);
	if (!nextUrl.searchParams.has('token')) return;
	nextUrl.searchParams.delete('token');
	replaceState(nextUrl, {});
}
