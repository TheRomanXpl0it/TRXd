import { describe, expect, it } from 'vitest';
import type { Challenge } from '$lib/types';
import {
	challengePayload,
	createChallengeDraft,
	flagChanges,
	normalizeFlags
} from '$lib/utils/challenge-draft';

const challenge: Challenge = {
	id: 42,
	name: 'Paper Planes',
	category: 'Web',
	description: '',
	instance: false,
	score_type: 'Static',
	points: 100,
	max_points: 500,
	authors: ['Alice', 'Alex'],
	tags: ['intro'],
	author_tags: ['review'],
	attachments: ['/uploads/planes.txt']
};

describe('challenge editor draft', () => {
	it('starts hidden with dynamic points and no static deployment data', () => {
		const draft = createChallengeDraft();
		const data = challengePayload(draft, false);
		expect(data).toMatchObject({
			hidden: true,
			score_type: 'Dynamic',
			max_points: 500,
			instance_type: 'Static'
		});
		expect(data).not.toHaveProperty('port');
		expect(data).not.toHaveProperty('image');
		expect(data).not.toHaveProperty('envs');
		expect(normalizeFlags(draft.flags)).toEqual([]);
	});

	it('copies nested arrays and flags without mutating the loaded challenge', () => {
		const flag = crypto.randomUUID();
		const source = { ...challenge, flags: [{ flag, regex: false }] };
		const draft = createChallengeDraft(source);
		expect(draft.points).toBe(500);
		expect(draft.authorsCsv).toBe('Alice, Alex');
		draft.flags[0].regex = true;
		draft.tags.pop();
		draft.authorTags.push('draft');
		draft.existingAttachments.pop();
		expect(source.flags).toEqual([{ flag, regex: false }]);
		expect(source.tags).toEqual(['intro']);
		expect(source.author_tags).toEqual(['review']);
		expect(source.attachments).toEqual(['/uploads/planes.txt']);
	});

	it('clears the port on edit and keeps the selected deployment fields only', () => {
		const draft = createChallengeDraft({
			...challenge,
			port: 1234,
			instance_type: 'Container',
			image: 'app:latest',
			envs: JSON.stringify({ PORT: 1234 }),
			hash_domain: true,
			renewable: false,
			max_cpu: '1.25'
		});
		draft.port = undefined;
		draft.authorsCsv = ' Alice, , Alex, ';
		draft.composeFile = 'services: {}';
		draft.envVars.push({ name: ' ', value: 'ignored' }, { name: ' MODE ', value: 'test' });
		expect(challengePayload(draft, true)).toMatchObject({
			port: 0,
			image: 'app:latest',
			compose: '',
			authors: ['Alice', 'Alex'],
			hash_domain: true,
			renewable: false,
			max_cpu: '1.25',
			envs: JSON.stringify({ PORT: '1234', MODE: 'test' })
		});
		draft.instanceType = 'Compose';
		expect(challengePayload(draft, true)).toMatchObject({ image: '', compose: 'services: {}' });
		draft.instanceType = 'Static';
		expect(challengePayload(draft, true)).not.toHaveProperty('compose');
		expect(challengePayload(draft, true)).not.toHaveProperty('envs');
	});

	it.each(['invalid', 'null', '[]'])(
		'opens a challenge with malformed environment data (%s)',
		(envs) => {
			expect(createChallengeDraft({ ...challenge, envs }).envVars).toEqual([]);
		}
	);

	it('trims flag text and replaces only removed and changed flags', () => {
		const saved = Array.from({ length: 3 }, () => ({ flag: crypto.randomUUID(), regex: false }));
		const replacement = { ...saved[0], regex: true };
		const added = { flag: crypto.randomUUID(), regex: false };
		const current = [replacement, saved[1], added];
		expect(
			flagChanges(saved, [
				replacement,
				{ ...saved[1], flag: ' ' + saved[1].flag + ' ' },
				added,
				{ flag: ' ', regex: false }
			])
		).toEqual({
			current,
			remove: [saved[0], saved[2]],
			add: [replacement, added]
		});
	});
});
