// Match the cumulative role checks in backend/api/middlewares/auth.go.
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

type Account = { id: number; role?: Role };

// In team mode /users/:id hides staff profiles from everyone except the owner and admins.
export function canViewUserProfile(viewer: Account | null, entry: Account, solo: boolean) {
	return solo || !isAuthor(entry.role) || viewer?.id === entry.id || isAdmin(viewer?.role);
}
