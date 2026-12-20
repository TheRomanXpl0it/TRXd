export function parseLocalDateTime(raw: string): Date | null {
	const match = String(raw ?? '')
		.trim()
		.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);

	if (!match) return null;

	const [, year, month, day, hours, minutes] = match;
	const date = new Date(
		Number(year),
		Number(month) - 1,
		Number(day),
		Number(hours),
		Number(minutes)
	);

	if (Number.isNaN(date.getTime())) return null;

	if (
		date.getFullYear() !== Number(year) ||
		date.getMonth() !== Number(month) - 1 ||
		date.getDate() !== Number(day) ||
		date.getHours() !== Number(hours) ||
		date.getMinutes() !== Number(minutes)
	) {
		return null;
	}

	return date;
}

export function formatLocalDateTime(date: Date): string {
	const year = String(date.getFullYear());
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	const hours = String(date.getHours()).padStart(2, '0');
	const minutes = String(date.getMinutes()).padStart(2, '0');

	return `${year}-${month}-${day}T${hours}:${minutes}`;
}
