import { describe, expect, it } from 'vitest';
import { canViewUserProfile, isAdmin, isAuthor, isPlayer } from '$lib/utils/roles';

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
