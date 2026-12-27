import { parseApiId } from './limits';

export function profileId(value: unknown): number | null {
	return parseApiId(value) || null;
}
