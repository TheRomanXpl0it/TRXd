export const offlineMessage = "You're offline. Reconnect and try again.";
export const connectionMessage = 'Cannot connect to server. Please check your connection.';

const statusMessages: Record<number, string> = {
	400: 'The server rejected the request. Check the information you entered.',
	401: 'Please sign in again to continue.',
	403: 'You do not have permission to do this. Check which account you are signed in with.',
	404: 'The requested item could not be found. Check the link or refresh the page.',
	405: 'This action is unavailable. Refresh the page and try again.',
	408: 'The request timed out. Please try again.',
	409: 'This conflicts with the current data. Refresh the page and check for changes.',
	410: 'This item is no longer available.',
	413: 'The upload is too large. Try a smaller file.',
	422: 'Some information is invalid. Check the fields and try again.',
	429: 'Too many requests. Wait a moment before trying again.',
	500: 'The server could not complete the request. Please try again later.',
	502: 'The server could not reach the application. Please try again later.',
	503: 'The service is temporarily unavailable. Please try again later.',
	504: 'The server took too long to respond. Please try again.'
};

const genericStatus =
	/^(?:(?:http(?: error)?\s*)?\d{3}\s*[-:]?\s*)?(?:bad request|unauthorized|forbidden|not found|method not allowed|request timeout|conflict|gone|(?:request entity|content|payload) too large|unprocessable (?:entity|content)|too many requests|internal (?:server )?error|bad gateway|service unavailable|gateway (?:time-out|timeout)|error)?[.!]?$/i;

function detail(value: unknown): string {
	if (typeof value !== 'string') return '';
	const text = value.trim();
	// Avoid printing proxy pages, broken JSON and diagnostic dumps as user-facing text.
	if (!text || genericStatus.test(text) || /^(?:<|\{|\[)|\n\s*at |^traceback \(/i.test(text))
		return '';
	return text.length > 500 ? text.slice(0, 499) + '…' : text;
}

function reason(value: unknown, depth = 0): string {
	if (depth > 3) return '';
	if (Array.isArray(value)) {
		const messages = [];
		for (const entry of value) {
			const message = reason(entry, depth + 1);
			if (message) messages.push(message);
			if (messages.length === 3) break;
		}
		return detail(messages.join(' '));
	}
	if (!value || typeof value !== 'object') return detail(value);
	const data = value as Record<string, unknown>;
	for (const key of ['detail', 'message', 'error', 'errors']) {
		const message = reason(data[key], depth + 1);
		if (message) return message;
	}
	if (data.errors && typeof data.errors === 'object' && !Array.isArray(data.errors)) {
		for (const [field, error] of Object.entries(data.errors)) {
			const message = reason(error, depth + 1);
			if (message) return detail(`${field}: ${message}`);
		}
	}
	return detail(data.title);
}

export function httpErrorMessage(status: number, data?: unknown, endpoint = '', statusText = '') {
	const message = reason(data) || detail(statusText);
	if (message) return message;
	if (status === 403) {
		switch (endpoint.split('?')[0]) {
			case '/submissions':
				return 'You cannot submit a flag here. Check your team membership and the event schedule.';
			case '/challenges':
				return 'You cannot view challenges right now. Check your team membership and the event schedule.';
			case '/instances':
				return 'You cannot manage this instance. Check your team membership and the event schedule.';
		}
	}
	return statusMessages[status] || 'The request could not be completed. Please try again.';
}

export function isNetworkError(message: string) {
	return (
		message === connectionMessage ||
		message === offlineMessage ||
		/^(failed to fetch|fetch failed|load failed|networkerror when attempting to fetch resource\.?|network request failed|connection refused|econnrefused)$/i.test(
			message
		)
	);
}

export function userError(error: unknown, fallback: string): string {
	const message = reason(error);
	if (isNetworkError(message))
		return typeof navigator !== 'undefined' && navigator.onLine === false
			? offlineMessage
			: connectionMessage;
	if (message) return message;
	if (error && typeof error === 'object' && 'status' in error && typeof error.status === 'number') {
		return httpErrorMessage(error.status);
	}
	return fallback;
}

export function errorTitle(status: number) {
	switch (status) {
		case 401:
			return 'Sign in required';
		case 403:
			return 'Access denied';
		case 404:
			return 'Page not found';
		case 408:
		case 504:
			return 'Request timed out';
		case 429:
			return 'Too many requests';
		case 502:
		case 503:
			return 'Service unavailable';
		default:
			return 'Something went wrong';
	}
}
