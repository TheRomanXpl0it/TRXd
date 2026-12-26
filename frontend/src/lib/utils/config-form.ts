import type { Config, ConfigUpdate } from '$lib/config';
import { formatLocalDateTime, parseLocalDateTime } from './date-time';
import { MAX_CPU, MAX_INT32 } from './limits';

export interface ConfigField {
	key: string;
	name: string;
	type: string;
	description?: string | null;
	secret: boolean;
	saved: string;
	value: string;
	problem: string;
	saveError: string;
}

export interface ConfigGroup {
	key: string;
	label: string;
	fields: ConfigField[];
}

function formValue({ type, value }: Config): string {
	if (type === 'bool') return String(value) === 'true' ? 'true' : 'false';
	if (type === 'date') {
		const date = new Date(String(value ?? ''));
		return Number.isNaN(date.getTime()) ? '' : formatLocalDateTime(date);
	}
	return String(value ?? '');
}

// Keep the API's category and field order. Refresh replaces the saved values,
// but an unsaved edit still takes precedence over its corresponding value.
export function groupConfigs(configs: Config[], drafts: ConfigField[] = []): ConfigGroup[] {
	const groups = new Map<string, ConfigGroup>();
	const edits = new Map(drafts.map((field) => [field.key, field]));
	for (const config of configs) {
		const category = config.category?.trim().toLowerCase() || 'general';
		const key = category.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'general';
		if (!groups.has(key)) {
			const label =
				category
					.split(/[-_\s]+/)
					.filter(Boolean)
					.join(' ') || 'general';
			groups.set(key, { key, label: label[0].toUpperCase() + label.slice(1), fields: [] });
		}
		const saved = formValue(config);
		const type = config.type === 'float64' ? 'float' : config.type || 'string';
		const edit = edits.get(config.key);
		const draft = edit?.type === type ? edit : undefined;
		groups.get(key)!.fields.push({
			key: config.key,
			name: config.name?.trim() || config.key,
			type,
			secret: !!config.secret,
			description: config.description,
			saved,
			value: draft?.value ?? saved,
			problem: draft?.problem ?? '',
			saveError: ''
		});
	}
	return [...groups.values()];
}

export function isNumeric(type: string) {
	return type === 'int' || type === 'float' || type === 'port' || type === 'duration';
}

export function isScoringRule(key?: string) {
	return key === 'chall-min-points' || key === 'chall-points-decay';
}

export function validationMessage(type: string, value: string, badInput = false, key?: string) {
	if (type === 'int' && key === 'max-instances') {
		return !badInput && value.trim() && Number.isInteger(Number(value))
			? ''
			: 'Enter a whole number or select Unlimited.';
	}
	// Score and challenge queries cast these settings directly to numbers.
	const requiredInteger =
		isScoringRule(key) ||
		key === 'scoreboard-top' ||
		key === 'instance-lifetime' ||
		key === 'instance-max-memory';
	if ((requiredInteger || key === 'instance-max-cpu') && !value.trim()) return 'Enter a number.';
	if (!value && !badInput) return '';
	if (type === 'date' && !parseLocalDateTime(value)) return 'Enter a valid date and time.';
	if (type === 'url' && !URL.canParse(value)) return 'Enter a valid URL.';
	if (type === 'email' && badInput) return 'Enter a valid email address.';
	if (!isNumeric(type)) return '';

	const number = Number(value);
	const invalid = badInput || !Number.isFinite(number) || number < 0;
	if (requiredInteger && number > MAX_INT32)
		return 'Enter a whole number no greater than 2,147,483,647.';
	if (key === 'instance-max-cpu' && number > MAX_CPU)
		return 'Enter a number no greater than 1,000,000.';
	if (type === 'float') return invalid ? 'Enter a non-negative number.' : '';
	if (type === 'port') {
		return invalid || !Number.isInteger(number) || number < 1 || number > 65535
			? 'Enter a valid port between 1 and 65535.'
			: '';
	}
	return invalid || !Number.isInteger(number) ? 'Enter a non-negative whole number.' : '';
}

function serialize(type: string, value: string) {
	if (type === 'date') return parseLocalDateTime(value)?.toISOString() ?? '';
	if (isNumeric(type) && value !== '') return String(Number(value));
	return value;
}

export function hasChanged({ type, value, saved, problem }: ConfigField): boolean {
	return !!problem || (value !== saved && serialize(type, value) !== serialize(type, saved));
}

export function configUpdate({ key, type, value }: ConfigField): ConfigUpdate {
	return { key, value: serialize(type, value) };
}
