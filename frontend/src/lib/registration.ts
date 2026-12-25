import { replaceState } from '$app/navigation';

export const PENDING_SIGNUP_KEY = 'pending-signup';
const verificationLifetime = 30 * 60 * 1000;

export type PendingSignup = {
	email: string;
	redirect?: string;
	expiresAt?: number;
	name?: string;
	password?: string;
};

// Keep only the route and parameter needed to resume the original action.
function signupDestination(target: unknown) {
	if (typeof target !== 'string') return;
	if (/^\/challenges(?:\?(?:id|challenge)=[1-9]\d*)?$/.test(target)) return target;
	if (!target.startsWith('/join?')) return;
	const token = new URL(target, window.location.origin).searchParams.get('token');
	if (token) return '/join?token=' + encodeURIComponent(token);
}

export function readPendingSignup(): PendingSignup | null {
	if (typeof window === 'undefined') return null;
	try {
		const raw = sessionStorage.getItem(PENDING_SIGNUP_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as Partial<PendingSignup>;
		const { expiresAt } = parsed;
		if (
			typeof parsed.email !== 'string' ||
			!parsed.email.trim() ||
			(expiresAt !== undefined &&
				(!Number.isSafeInteger(expiresAt) ||
					expiresAt <= Date.now() ||
					expiresAt > Date.now() + verificationLifetime))
		) {
			clearPendingSignup();
			return null;
		}

		return {
			email: parsed.email,
			expiresAt,
			redirect: expiresAt ? signupDestination(parsed.redirect) : undefined,
			name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : undefined,
			password: typeof parsed.password === 'string' ? parsed.password : undefined
		};
	} catch {
		clearPendingSignup();
		return null;
	}
}

export function savePendingSignup(email: string, target: string | null): PendingSignup {
	const pending = {
		email,
		expiresAt: Date.now() + verificationLifetime,
		redirect: signupDestination(target)
	};
	try {
		sessionStorage.setItem(PENDING_SIGNUP_KEY, JSON.stringify(pending));
	} catch {
		// The verification form still works without browser storage.
	}
	return pending;
}

// Each tab retains its own private URL. Exchange only readiness and the new account ID.
export function registrationChannel() {
	try {
		return new BroadcastChannel('registration');
	} catch {
		return null;
	}
}

export function announceRegistration(channel: BroadcastChannel, id: number) {
	return new Promise<boolean>((resolve) => {
		// The signup tab might have closed while the user was filling out the form.
		const timeout = setTimeout(() => finish(false), 3000);
		function finish(resumed: boolean) {
			clearTimeout(timeout);
			channel.removeEventListener('message', onMessage);
			resolve(resumed);
		}
		function onMessage({ data }: MessageEvent) {
			if (data?.resumed === id) finish(true);
		}
		channel.addEventListener('message', onMessage);
		channel.postMessage({ registered: id });
	});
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
