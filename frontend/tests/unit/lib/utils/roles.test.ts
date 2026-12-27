import { describe, expect, it } from 'vitest';
import {
	challengeAccess,
	canListUserRoles,
	canViewUserProfile,
	isAdmin,
	isAuthor,
	isPlayer,
	missingChallengeTeam
} from '$lib/utils/roles';

describe('backend role permissions', () => {
	it.each([
		['Admin', true, true, true],
		['Author', true, true, false],
		['Player', true, false, false],
		['Unknown', false, false, false],
		[null, false, false, false],
		[undefined, false, false, false]
	] as const)('checks the permissions of %s', (role, player, author, admin) => {
		expect(isPlayer(role)).toBe(player);
		expect(isAuthor(role)).toBe(author);
		expect(isAdmin(role)).toBe(admin);
		expect(canListUserRoles(role, false)).toBe(admin);
		expect(canListUserRoles(role, true)).toBe(author);
	});

	it.each([true, false])('requires a personal or shared team for challenges (solo: %s)', (solo) => {
		expect(missingChallengeTeam({ team_id: null }, solo)).toBe(true);
		expect(missingChallengeTeam({ team_id: 17 }, solo)).toBe(false);
		expect(missingChallengeTeam(null, solo)).toBe(false);
	});

	it('gates early reads and live challenge updates on the same access conditions', () => {
		const player = { role: 'Player', team_id: 17 };
		const startTime = '2026-03-20T10:00:00Z';
		const start = Date.parse(startTime);
		const state = { ready: true, userMode: false, user: player, startTime };
		expect(challengeAccess(state, start - 1).canViewChallenges).toBe(false);
		expect(challengeAccess(state, start).canViewChallenges).toBe(true);
		expect(challengeAccess({ ...state, ready: false }, start).canViewChallenges).toBe(false);
		for (const user of [
			null,
			{ role: 'Unknown', team_id: 17 },
			{ role: 'Player', team_id: null }
		]) {
			expect(challengeAccess({ ...state, user }, start).canViewChallenges).toBe(false);
		}
		const staff = { ...state, user: { role: 'Author', team_id: null } };
		expect(challengeAccess(staff, start - 1).canViewChallenges).toBe(true);
	});

	it('keeps staff profiles private in team mode unless the viewer owns or manages the account', () => {
		const author = { id: 1, role: 'Author' };
		const admin = { id: 2, role: 'Admin' };
		expect(canViewUserProfile(author, admin, false)).toBe(false);
		expect(canViewUserProfile(null, author, false)).toBe(false);
		expect(canViewUserProfile(admin, author, false)).toBe(true);
		expect(canViewUserProfile(author, author, false)).toBe(true);
		expect(canViewUserProfile(author, admin, true)).toBe(true);
		expect(canViewUserProfile(null, { id: 3, role: 'Player' }, false)).toBe(true);
	});
});
