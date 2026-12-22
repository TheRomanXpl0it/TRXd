import { describe, expect, it } from 'vitest';
import type { Challenge, Flag } from '$lib/types';
import {
	challengePayload,
	createChallengeDraft,
	flagChanges,
	snapshotFlags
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
		expect(snapshotFlags(draft.flags)).toEqual([]);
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

	it('preserves and clears the hash domain setting when editing a static challenge', () => {
		const draft = createChallengeDraft({
			...challenge,
			instance_type: 'Static',
			hash_domain: true
		});
		expect(challengePayload(draft, true)).toMatchObject({ hash_domain: true });
		draft.hashDomain = false;
		expect(challengePayload(draft, true)).toMatchObject({ hash_domain: false });
		expect(challengePayload(draft, true)).not.toHaveProperty('renewable');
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

	it('distinguishes an edited row from a new one after a removal', () => {
		const rows: Flag[] = Array.from({ length: 3 }, () => ({
			flag: crypto.randomUUID(),
			regex: false
		}));
		const saved = snapshotFlags(rows);
		const renamed = crypto.randomUUID();
		rows[0].flag = ' ' + renamed + ' ';
		rows[0].regex = true;
		rows[1].flag = ' ' + rows[1].flag + ' ';
		const added = { flag: crypto.randomUUID(), regex: false };
		const { remove, add, update } = flagChanges(saved, [
			rows[0],
			rows[1],
			added,
			{ flag: ' ', regex: false }
		]);
		expect(remove).toEqual([saved[2]]);
		expect(add).toEqual([{ row: added, value: added }]);
		expect(update).toEqual([
			{ previous: saved[0], next: { row: rows[0], value: { flag: renamed, regex: true } } }
		]);
	});

	it('reuses existing flag texts when two rows are swapped', () => {
		const first = { flag: crypto.randomUUID(), regex: true };
		const second = { flag: crypto.randomUUID(), regex: false };
		const saved = snapshotFlags([first, second]);
		[first.flag, second.flag] = [second.flag, first.flag];
		const { remove, add, update } = flagChanges(saved, [first, second]);
		expect(remove).toEqual([]);
		expect(add).toEqual([]);
		expect(update.map(({ previous, next }) => [previous.value.flag, next.value])).toEqual([
			[first.flag, first],
			[second.flag, second]
		]);
	});
});
