export const MAX_INT32 = 2_147_483_647;
export const MAX_CPU = 1_000_000;

// Route IDs use the API's non-negative int32 range.
export function parseApiId(value: unknown): number | null {
	const key = String(value ?? '').trim();
	const id = Number(key);
	return /^\d+$/.test(key) && id <= MAX_INT32 ? id : null;
}
