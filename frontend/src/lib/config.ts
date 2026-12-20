import { api } from '$lib/api';

export interface Config {
	key: string;
	value?: string | number | boolean | null;
	type?: string | null;
	category?: string | null;
	name?: string | null;
	description?: string | null;
	secret?: boolean | null;
}

export interface ConfigUpdate {
	key: string;
	value: string;
}

export function getConfigs() {
	return api<Config[]>('/configs');
}

export function updateConfigs({ key, value }: ConfigUpdate) {
	return api<unknown>('/configs', {
		headers: { 'content-type': 'application/json' },
		method: 'PATCH',
		body: JSON.stringify({ key, value })
	});
}
