import {
	CirclePlus,
	Cpu,
	Flag,
	FolderTree,
	Joystick,
	LayoutDashboard,
	Settings2,
	Shield,
	UserRound
} from '@lucide/svelte';
import { isAdmin, isAuthor } from './roles';

const dashboard = {
	title: 'Dashboard',
	items: [{ title: 'Overview', href: '/admin', icon: LayoutDashboard }]
};

const authors = {
	title: 'Authors',
	items: [
		{ title: 'Categories', href: '/admin/categories', icon: FolderTree },
		{ title: 'Manage challenges', href: '/admin/challenges', icon: Joystick },
		{ title: 'Create challenge', href: '/admin/challenges/create', icon: CirclePlus }
	]
};

// Derive both the navigation and route access from the same set of visible destinations.
export function adminNavigation(pathname: string, role: string | undefined, solo: boolean) {
	const sections = [];
	if (isAuthor(role)) {
		const admin = isAdmin(role);
		const items = [
			{ title: 'Submissions', href: '/admin/submissions', icon: Flag },
			{ title: 'Instances', href: '/admin/instances', icon: Cpu },
			{ title: admin ? 'Manage users' : 'Users', href: '/admin/users', icon: UserRound }
		];
		if (!solo) {
			items.push({ title: admin ? 'Manage teams' : 'Teams', href: '/admin/teams', icon: Shield });
		}
		if (admin) {
			items.push({ title: 'Configuration', href: '/admin/configs', icon: Settings2 });
		}
		sections.push(dashboard, authors, { title: admin ? 'Admin' : 'Activity', items });
	}

	const items = sections.flatMap((section) => section.items);
	const current = pathname.replace(/\/+$/, '');
	const active =
		items.find((item) => current === item.href) ??
		items.find((item) => item.href !== '/admin' && current.startsWith(item.href + '/'));
	return { sections, active };
}
