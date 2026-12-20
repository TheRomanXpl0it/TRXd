export function formatDate(iso?: string): string {
	if (!iso) return '-';
	const date = new Date(iso);
	return Number.isNaN(+date) ? '-' : date.toLocaleString();
}

export function formatTimeSince(iso?: string, now = Date.now()): string {
	if (!iso) return '-';
	const elapsed = now - Date.parse(iso);
	if (!Number.isFinite(elapsed)) return '-';
	const seconds = Math.max(0, Math.floor(elapsed / 1000));
	const minutes = Math.floor(seconds / 60);
	const hours = Math.floor(minutes / 60);
	const days = Math.floor(hours / 24);

	if (days) return `${days}d` + (hours % 24 ? ` ${hours % 24}h` : '');
	if (hours) return `${hours}h` + (minutes % 60 ? ` ${minutes % 60}m` : '');
	if (minutes) return `${minutes}m` + (seconds % 60 ? ` ${seconds % 60}s` : '');
	return `${seconds}s`;
}

export function formatNumber(value: any): number {
	return Number(value ?? 0);
}

export function truncateText(text: string, maxLength: number = 32): string {
	if (!text || text.length <= maxLength) return text;
	return text.slice(0, maxLength) + '...';
}

export function formatDateTime24h(iso?: string | number | Date): string {
	if (!iso) return '-';
	const d = new Date(iso);
	if (Number.isNaN(+d)) return '-';
	const pad = (n: number) => String(n).padStart(2, '0');
	const day = pad(d.getDate());
	const month = pad(d.getMonth() + 1);
	const year = d.getFullYear();
	const hours = pad(d.getHours());
	const minutes = pad(d.getMinutes());
	const seconds = pad(d.getSeconds());
	return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}
