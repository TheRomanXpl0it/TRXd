import { describe, expect, it } from 'vitest';

import { formatConnectionString, getChallengeConnectionString } from '$lib/utils/connection';

describe('static challenge connections', () => {
	it.each([
		['TCP', true, 0, 'ncat --ssl challenge.example 443'],
		['TCP', true, undefined, 'ncat --ssl challenge.example 443'],
		['TCP', false, 0, 'nc challenge.example'],
		['TCP', true, 1234, 'nc challenge.example 1234'],
		['HTTP', true, 0, 'http://challenge.example'],
		['HTTPS', true, 0, 'https://challenge.example']
	])('formats %s with hash_domain=%s and port %s', (conn_type, hash_domain, port, expected) => {
		expect(
			getChallengeConnectionString({
				instance_type: 'Static',
				host: 'challenge.example',
				conn_type,
				hash_domain,
				port
			})
		).toBe(expected);
	});
});

describe('formatConnectionString', () => {
	it('uses ssl on 443 when a tcp instance has no usable port', () => {
		expect(
			formatConnectionString({
				host: '7751f4b288a2.localhost',
				port: 0,
				connType: 'TCP',
				sslWithoutPort: true
			})
		).toBe('ncat --ssl 7751f4b288a2.localhost 443');

		expect(
			formatConnectionString({
				host: '7751f4b288a2.localhost',
				port: '0',
				connType: 'TCP',
				sslWithoutPort: true
			})
		).toBe('ncat --ssl 7751f4b288a2.localhost 443');
	});

	it('keeps plain tcp formatting when a real port exists', () => {
		expect(
			formatConnectionString({
				host: 'challenge.example',
				port: 31337,
				connType: 'TCP',
				sslWithoutPort: true
			})
		).toBe('nc challenge.example 31337');

		expect(
			formatConnectionString({
				host: 'challenge.example',
				port: 80,
				connType: 'TCP'
			})
		).toBe('nc challenge.example 80');
	});

	it('omits redundant default ports for http (80) and https (443)', () => {
		expect(
			formatConnectionString({
				host: 'web.example.com',
				port: 80,
				connType: 'HTTP'
			})
		).toBe('http://web.example.com');

		expect(
			formatConnectionString({
				host: 'web.example.com',
				port: '80',
				connType: 'HTTP'
			})
		).toBe('http://web.example.com');

		expect(
			formatConnectionString({
				host: 'secure.example.com',
				port: 443,
				connType: 'HTTPS'
			})
		).toBe('https://secure.example.com');

		expect(
			formatConnectionString({
				host: 'secure.example.com',
				port: '443',
				connType: 'HTTPS'
			})
		).toBe('https://secure.example.com');
	});

	it('preserves non-default ports for http and https', () => {
		expect(
			formatConnectionString({
				host: 'web.example.com',
				port: 8080,
				connType: 'HTTP'
			})
		).toBe('http://web.example.com:8080');

		expect(
			formatConnectionString({
				host: 'secure.example.com',
				port: 8443,
				connType: 'HTTPS'
			})
		).toBe('https://secure.example.com:8443');
	});
});
