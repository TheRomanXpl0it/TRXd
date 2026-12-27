// Match the cumulative role checks in backend/api/middlewares/auth/auth.go.
type Role = string | null | undefined;

export function isAdmin(role: Role) {
	return role === 'Admin';
}

export function isAuthor(role: Role) {
	return role === 'Author' || isAdmin(role);
}

export function isPlayer(role: Role) {
	return role === 'Player' || isAuthor(role);
}

// Solo registration assigns a personal team. An explicit null in /info means
// that assignment is missing, even for staff who can still browse challenges.
export function missingChallengeTeam(viewer: { team_id?: number | null } | null, solo: boolean) {
	return !!viewer && (solo ? viewer.team_id === null : !viewer.team_id);
}

// Startup and the live board must make the same decision before requesting a list.
export function challengeAccess(
	{
		ready,
		user,
		userMode,
		startTime
	}: {
		ready: boolean;
		user: { role?: Role; team_id?: number | null } | null;
		userMode: boolean;
		startTime: string | null;
	},
	now: number
) {
	const author = isAuthor(user?.role);
	const upcoming = ready && !!startTime && Date.parse(startTime) > now;
	const isMissingTeam = ready && !author && missingChallengeTeam(user, userMode);
	const canViewChallenges =
		ready && isPlayer(user?.role) && !isMissingTeam && (!upcoming || author);
	return { author, upcoming, isMissingTeam, canViewChallenges };
}

type Account = { id: number; role?: Role };

// Solo directories read /teams. The team-mode /users list only returns roles to admins.
export function canListUserRoles(role: Role, solo: boolean) {
	return solo ? isAuthor(role) : isAdmin(role);
}

// In team mode /users/:id hides staff profiles from everyone except the owner and admins.
export function canViewUserProfile(viewer: Account | null, entry: Account, solo: boolean) {
	return solo || !isAuthor(entry.role) || viewer?.id === entry.id || isAdmin(viewer?.role);
}
