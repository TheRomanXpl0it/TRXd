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

const admin = [
	{ title: 'Submissions', href: '/admin/submissions', icon: Flag },
	{ title: 'Instances', href: '/admin/instances', icon: Cpu },
	{ title: 'Manage users', href: '/admin/users', icon: UserRound },
	{ title: 'Manage teams', href: '/admin/teams', icon: Shield, teamMode: true },
	{ title: 'Configuration', href: '/admin/configs', icon: Settings2 }
];

// Derive both the navigation and route access from the same set of visible destinations.
export function adminNavigation(pathname: string, role: string | undefined, solo: boolean) {
	const sections = role === 'Admin' || role === 'Author' ? [dashboard, authors] : [];
	if (role === 'Admin') {
		sections.push({ title: 'Admin', items: admin.filter((item) => !solo || !item.teamMode) });
	}

	const items = sections.flatMap((section) => section.items);
	const current = pathname.replace(/\/+$/, '');
	const active =
		items.find((item) => current === item.href) ??
		items.find((item) => item.href !== '/admin' && current.startsWith(item.href + '/'));
	return { sections, active };
}
