export interface BrandTheme {
	primary: string;
	secondary: string;
	radius: number;
	font: 'system' | 'mono' | 'serif';
	preset: string;
}

export const defaultTheme: BrandTheme = {
	primary: '#14b8a6',
	secondary: '#6366f1',
	radius: 10,
	font: 'system',
	preset: 'TRX'
};

const fonts = {
	system: 'ui-sans-serif, system-ui, sans-serif',
	mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
	serif: 'Georgia, Cambria, "Times New Roman", serif'
};

function color(value: unknown, fallback: string): string {
	return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
}

export function normalizeTheme(value: unknown): BrandTheme {
	const theme = value && typeof value === 'object' ? (value as Partial<BrandTheme>) : {};
	return {
		primary: color(theme.primary, defaultTheme.primary),
		secondary: color(theme.secondary, defaultTheme.secondary),
		radius:
			typeof theme.radius === 'number' && Number.isFinite(theme.radius)
				? Math.min(32, Math.max(0, theme.radius))
				: defaultTheme.radius,
		font: theme.font === 'mono' || theme.font === 'serif' ? theme.font : 'system',
		preset:
			typeof theme.preset === 'string' && theme.preset.trim() ? theme.preset : defaultTheme.preset
	};
}

function channels(hex: string): number[] {
	return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function luminance(hex: string) {
	const [r, g, b] = channels(hex).map((value) => {
		const v = value / 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
	const x = luminance(a);
	const y = luminance(b);
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// Keep the chosen hue wherever possible. Leave some headroom for tinted surfaces.
function readable(primary: string, dark: boolean) {
	const surface = dark ? '#18181b' : '#fafafa';
	const ink = dark ? 255 : 0;
	const rgb = channels(primary);
	let result = primary;
	for (let step = 1; step <= 20 && contrastRatio(result, surface) < 5; step++) {
		result =
			'#' +
			rgb
				.map((c) =>
					Math.round(c + ((ink - c) * step) / 20)
						.toString(16)
						.padStart(2, '0')
				)
				.join('');
	}
	return result;
}

// Shared by the exported pre-paint script and the live preview. Both sets of
// colors are emitted together so a mode change only needs to toggle .dark.
export function themeVariables(theme: BrandTheme): Record<string, string> {
	const { primary, secondary, radius, font } = normalizeTheme(theme);
	return {
		'--brand-primary': primary,
		'--brand-secondary': secondary,
		'--brand-radius': radius + 'px',
		'--brand-font': fonts[font],
		'--brand-ink-light': readable(primary, false),
		'--brand-ink-dark': readable(primary, true)
	};
}

export function applyTheme(theme: BrandTheme, root: HTMLElement = document.documentElement): void {
	const vars = themeVariables(theme);
	for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
	root.toggleAttribute(
		'data-brand-colors',
		vars['--brand-primary'] !== defaultTheme.primary ||
			vars['--brand-secondary'] !== defaultTheme.secondary
	);
}
