import { describe, expect, it } from 'vitest';
import type { Challenge, Flag } from '$lib/types';
import {
	challengePayload,
	createChallengeDraft,
	deploymentError,
	flagChanges,
	metadataErrors,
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
	it('deduplicates old and edited lists independently without losing order or case', () => {
		const draft = createChallengeDraft({
			...challenge,
			authors: ['Alice', 'Alice', 'Alex'],
			tags: ['intro', 'intro', 'Intro'],
			author_tags: ['intro', 'review', ' review ']
		});
		expect(draft.tags).toEqual(['intro', 'Intro']);
		expect(draft.authorTags).toEqual(['intro', 'review']);
		expect(draft.authorsCsv).toBe('Alice, Alex');
		draft.authorsCsv = ' Alice, Alex, Alice , , alice ';
		draft.tags.push(' intro ', '');
		draft.authorTags.push('review');
		expect(challengePayload(draft, true)).toMatchObject({
			authors: ['Alice', 'Alex', 'alice'],
			tags: ['intro', 'Intro'],
			author_tags: ['intro', 'review']
		});
	});

	it('counts Unicode code points and validates each author and tag separately', () => {
		const unit = '🪐';
		const draft = createChallengeDraft({
			...challenge,
			name: unit.repeat(128),
			description: unit.repeat(10240),
			authors: [unit.repeat(64), 'Alex'],
			tags: [unit.repeat(32)],
			author_tags: [unit.repeat(32)]
		});
		expect(metadataErrors(draft, 0)).toEqual({});
		draft.name += unit;
		draft.description += unit;
		draft.authorsCsv += ', ' + unit.repeat(65);
		draft.tags[0] += unit;
		draft.authorTags[0] += unit;
		expect(Object.keys(metadataErrors(draft, 0))).toEqual([
			'name',
			'description',
			'authors',
			'challenge-tags',
			'author-tags'
		]);
	});

	it('validates static and dynamic ports before creating a challenge', () => {
		const draft = createChallengeDraft(challenge);
		for (const type of ['Static', 'Container', 'Compose'] as const) {
			draft.instanceType = type;
			for (const port of [0, 65535, undefined]) {
				draft.port = port;
				expect(deploymentError(draft)).toBeUndefined();
			}
			for (const port of [-1, 0.5, 65536]) {
				draft.port = port;
				expect(deploymentError(draft)?.id).toBe('port');
			}
		}
	});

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
			envs: { PORT: '1234' },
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
			envs: { PORT: '1234', MODE: 'test' }
		});
		draft.instanceType = 'Compose';
		expect(challengePayload(draft, true)).toMatchObject({ image: '', compose: 'services: {}' });
		draft.instanceType = 'Static';
		expect(challengePayload(draft, true)).not.toHaveProperty('compose');
		expect(challengePayload(draft, true)).not.toHaveProperty('envs');
	});

	it('reads legacy JSON variables and sends an empty object when the last one is deleted', () => {
		const draft = createChallengeDraft({
			...challenge,
			instance_type: 'Compose',
			envs: JSON.stringify({ PORT: 8080 })
		});
		expect(draft.envVars).toEqual([{ name: 'PORT', value: '8080' }]);
		draft.envVars.pop();
		expect(challengePayload(draft, true)).toMatchObject({ envs: {} });
	});

	it('uses event defaults for blank limits and keeps environment values verbatim', () => {
		const draft = createChallengeDraft();
		draft.instanceType = 'Compose';
		draft.envVars.push({ name: ' MODE ', value: ' test ' }, { name: 'EMPTY', value: '' });
		expect(deploymentError(draft)).toBeUndefined();
		expect(challengePayload(draft, false)).toMatchObject({
			envs: { MODE: ' test ', EMPTY: '' },
			max_cpu: '0',
			max_memory: 0,
			lifetime: 0
		});
	});

	it('rejects duplicate or missing environment variable names without losing a value', () => {
		const draft = createChallengeDraft({
			...challenge,
			instance_type: 'Container',
			envs: { MODE: 'test' }
		});
		draft.envVars.push({ name: ' MODE ', value: 'preview' });
		expect(deploymentError(draft)?.id).toBe('env-name-1');
		draft.envVars[1].name = ' ';
		expect(deploymentError(draft)?.id).toBe('env-name-1');
		draft.instanceType = 'Static';
		expect(deploymentError(draft)).toBeUndefined();
	});

	it('checks deployment limits before sending a create or update request', () => {
		const draft = createChallengeDraft({ ...challenge, instance_type: 'Container' });
		for (const value of ['-1', 'NaN', '0x10', '1000000.1']) {
			draft.maxCpu = value;
			expect(deploymentError(draft)?.id).toBe('cpu');
		}
		for (const value of ['0', '1.500', '.25', '1000000']) {
			draft.maxCpu = value;
			expect(deploymentError(draft)).toBeUndefined();
		}
		draft.maxMemory = -1;
		expect(deploymentError(draft)?.id).toBe('ram');
		draft.maxMemory = 0;
		draft.lifetime = 2_147_483_648;
		expect(deploymentError(draft)?.id).toBe('life');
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
