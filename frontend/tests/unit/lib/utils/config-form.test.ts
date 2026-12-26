import { describe, expect, it } from 'vitest';
import { configUpdate, groupConfigs, hasChanged, validationMessage } from '$lib/utils/config-form';

describe('configuration values', () => {
	it('combines equivalent categories without sorting the server entries', () => {
		const groups = groupConfigs([
			{ key: 'sender', category: ' Email_server ', name: '  Sender address ' },
			{ key: 'domain', category: null },
			{ key: 'port', category: 'email-server' },
			{ key: 'registration', category: '' }
		]);
		expect(groups.map((group) => group.label)).toEqual(['Email server', 'General']);
		expect(groups[0].fields.map((field) => field.name)).toEqual(['Sender address', 'port']);
		expect(groups[1].fields.map((field) => field.key)).toEqual(['domain', 'registration']);
	});

	it('preserves strings, custom types, line breaks and cleared values in the server payload', () => {
		const passphrase = ' ' + crypto.randomUUID() + ' ';
		const [group] = groupConfigs([
			{ key: 'registry-password', type: 'string', secret: true, value: passphrase },
			{ key: 'template', type: 'text', value: 'Hello\n\n{{DOMAIN}}' },
			{ key: 'domain', type: 'remote', value: 'registry.example.org:5050' },
			{ key: 'event-format', type: 'custom', value: '  Jeopardy  ' },
			{ key: 'allow-register', type: 'bool', value: true },
			{ key: 'end-time', type: 'date', value: null },
			{ key: 'cpu', type: 'float64', value: '1.50' }
		]);
		expect(group.fields.map(configUpdate)).toEqual([
			{ key: 'registry-password', value: passphrase },
			{ key: 'template', value: 'Hello\n\n{{DOMAIN}}' },
			{ key: 'domain', value: 'registry.example.org:5050' },
			{ key: 'event-format', value: '  Jeopardy  ' },
			{ key: 'allow-register', value: 'true' },
			{ key: 'end-time', value: '' },
			{ key: 'cpu', value: '1.5' }
		]);
		expect(group.fields.some(hasChanged)).toBe(false);
	});

	it.each([
		['port', '1', '0'],
		['port', '65535', '65536'],
		['duration', '60', '0.1'],
		['int', '0', '-1'],
		['float', '0.25', 'Infinity'],
		['date', '2028-02-29T14:00', '2027-02-29T14:00'],
		['date', '2026-03-19T23:59', '2026-03-19T24:00'],
		['url', 'https://ctf.example.org', 'not a URL']
	])('validates %s values including %s and %s', (type, valid, invalid) => {
		expect(validationMessage(type, valid)).toBe('');
		expect(validationMessage(type, invalid)).toBeTruthy();
		expect(validationMessage(type, '')).toBe('');
	});

	it('compares edited numeric values by their payload and keeps invalid edits pending', () => {
		const [
			{
				fields: [field]
			}
		] = groupConfigs([{ key: 'amount', type: 'float', value: '1.50' }]);
		expect(hasChanged(field)).toBe(false);
		field.value = '1.5';
		expect(hasChanged(field)).toBe(false);
		field.value = '1.51';
		expect(hasChanged(field)).toBe(true);
		field.value = field.saved;
		field.problem = 'Incomplete number';
		expect(hasChanged(field)).toBe(true);
	});

	it('distinguishes unfinished number input from deliberately clearing a field', () => {
		expect(validationMessage('float', '', true)).toBeTruthy();
		expect(validationMessage('float', '')).toBe('');
	});

	it.each([
		['chall-min-points', 'int'],
		['chall-points-decay', 'int'],
		['scoreboard-top', 'int'],
		['instance-lifetime', 'duration'],
		['instance-max-memory', 'int']
	])('requires a non-negative 32-bit integer for %s', (key, type) => {
		for (const value of ['', ' ', '-1', '1.5', '2147483648']) {
			expect(validationMessage(type, value, false, key)).toBeTruthy();
		}
		for (const value of ['0', '2147483647']) {
			expect(validationMessage(type, value, false, key)).toBe('');
		}
		expect(validationMessage(type, '1', true, key)).toBeTruthy();
	});

	it('requires the instance CPU default and accepts fractional allocations', () => {
		for (const value of ['', ' ', '-1', '1000001']) {
			expect(validationMessage('float', value, false, 'instance-max-cpu')).toBeTruthy();
		}
		for (const value of ['0', '0.5', '1000000']) {
			expect(validationMessage('float', value, false, 'instance-max-cpu')).toBe('');
		}
	});
});
