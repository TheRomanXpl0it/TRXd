import type { GetManualChunk } from 'rollup';

// Keep common dependencies together without merging small, unrelated route entries.
// Route-specific icons stay with the feature that imports them.
export const clientChunk: GetManualChunk = (id, { getModuleInfo }) => {
	// Only move wrappers that routeHints made static imports of the app.
	if (id.includes('/.svelte-kit/generated/client-optimized/nodes/')) {
		const node = getModuleInfo(id);
		if (
			node?.importers.some((file) =>
				file.endsWith('/.svelte-kit/generated/client-optimized/app.js')
			) &&
			node.importedIds.some((file) => /\/src\/routes\/\+(?:layout|error)\.svelte$/.test(file))
		)
			return 'layout';
	}
	if (id.includes('vite/preload-helper') || /\/node_modules\/(?:svelte|@tanstack|clsx)\//.test(id))
		return 'framework';
	if (/\/node_modules\/(?:tailwind-merge|tailwind-variants)\//.test(id)) return 'variants';

	// Keep icons shared by feature pages off the Home critical path.
	if (id.includes('/@lucide/svelte/dist/icons/')) {
		const importers = getModuleInfo(id)?.importers ?? [];
		if (importers.some((file) => /\/(?:Navbar|NotFound|home\/\+page)\.svelte$/.test(file)))
			return 'layout';
		if (importers.length > 1) return 'icons';
	}

	// Keep the interactive primitives out of the public, closed navbar.
	const primitive = id.match(/\/bits-ui\/dist\/bits\/([^/]+)\//)?.[1];
	if (primitive === 'tooltip') return 'tooltips';
	if (primitive === 'dialog') return 'overlays';
	if (primitive === 'dropdown-menu' || (primitive === 'menu' && id.endsWith('.svelte')))
		return 'menus';
	// Keep the menu runtime with its components once dialogs no longer import it.
	if (
		primitive === 'menu' &&
		id.endsWith('/menu.svelte.js') &&
		!getModuleInfo(id)?.importers.some((file) => file.includes('/dismissible-layer/'))
	)
		return 'menus';
	if (primitive === 'select') return 'select';
	if (primitive === 'pagination') return 'pagination';
	if (primitive === 'checkbox' || primitive === 'label') return 'fields';
	if (primitive === 'popover' || primitive === 'tabs') return 'overlays';
	// Fields and pagination only need these helpers. Keeping them in the menu
	// chunk also loads focus traps, floating panels and dialogs on simple forms.
	if (
		/\/bits-ui\/dist\/internal\/(?:attrs|arrays|create-id|get-directional-keys|is|kbd(?:-constants)?|locale|noop|use-id)\.js$/.test(
			id
		) ||
		id.endsWith('/bits-ui/dist/bits/utilities/hidden-input.svelte') ||
		id.includes('/bits-ui/node_modules/runed/') ||
		(id.includes('/node_modules/svelte-toolbelt/') && !id.includes('/mode-watcher/'))
	)
		return 'bits-core';
	if (id.includes('/bits-ui/dist/')) return 'controls';
	if (/\/src\/routes\/\+(?:layout|error)\.(?:svelte|ts)$/.test(id)) return 'layout';

	const source = id.split('/src/lib/')[1];
	if (!source) return;
	// Shared controls must not pull the settings and table views into each other.
	if (source === 'utils.ts' || source.startsWith('components/ui/button/')) return 'variants';
	if (source.startsWith('components/ui/skeleton/')) return 'shared';
	if (/^utils\/(?:time|toast|formatting|clipboard)\.ts$/.test(source)) return 'shared';
	if (/^(?:challenges|instances|utils\/admin-instances)\.ts$/.test(source)) return 'challenge-api';
	// The two challenge boards use viewport tracking and ordering together.
	if (/^utils\/(?:viewport|challenge-order)\.svelte\.ts$/.test(source)) return 'catalog';
	// Challenge ordering and admin settings read configuration with the API helpers.
	if (source === 'config.ts') return 'challenge-api';
	if (source === 'team-entry.ts') return 'team-entry';
	// Player lookups also support solo teams. Keep these small, related
	// profile utilities and the ID parser in one download.
	if (source === 'user.ts' || source === 'team.ts' || source === 'utils/profile-id.ts')
		return 'profile-api';
	if (source === 'utils/connection.ts') return 'challenge-details';

	const component = source.split('components/')[1];
	if (!component) return;
	if (component === 'PageTitle.svelte') return 'layout';
	if (component.startsWith('ui/dropdown-menu/')) return 'menus';
	if (component.startsWith('ui/tooltip/')) return 'tooltips';
	// Profiles use category icons without the board headings or ordering controls.
	if (component === 'challenges/CategoryIcon.svelte') return 'challenge-details';
	if (/^challenges\/(?:CategoryHeading|AuthorTags)\.svelte$/.test(component)) return 'catalog';
	// The password field is also used outside the entry pages. Let Rollup
	// share it without their layout, illustrations and CSS.
	if (component.startsWith('entry/Entry') && component !== 'entry/EntryField.svelte')
		return 'entry-forms';
	if (component.startsWith('settings/Settings') || component === 'settings/styles.ts')
		return 'settings';
	if (component.startsWith('ui/select/')) return 'select';
	if (component === 'TablePagination.svelte') return 'pagination';
	if (/^ui\/(?:checkbox|label)\//.test(component)) return 'fields';
	// These small controls share their dependencies with Button. Keeping them
	// together leaves the checkbox runtime out of simple text forms.
	if (component === 'ui/checkbox-style.ts' || /^ui\/(?:input|spinner)\//.test(component))
		return 'variants';
	if (/^ui\/(?:popover|dialog)\//.test(component) || component === 'admin/AdminDialog.svelte')
		return 'overlays';
	if (
		component.startsWith('ui/table/') ||
		component === 'ui/empty-state.svelte' ||
		component === 'LoadingRows.svelte'
	)
		return 'tables';
};
