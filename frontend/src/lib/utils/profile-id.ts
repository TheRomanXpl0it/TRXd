export function profileId(value: unknown): number | null {
	const key = String(value ?? '').trim();
	const id = Number(key);
	return /^\d+$/.test(key) && Number.isSafeInteger(id) && id > 0 ? id : null;
}
