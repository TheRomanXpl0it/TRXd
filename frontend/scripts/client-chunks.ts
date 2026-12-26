import type { GetManualChunk } from 'rollup';

// Keep common dependencies together without merging small, unrelated route entries.
// Route-specific icons stay with the feature that imports them.
export const clientChunk: GetManualChunk = (id, { getModuleInfo }) => {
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
	if (/^utils\/(?:connection|challenge-order\.svelte)\.ts$/.test(source)) return 'catalog';

	const component = source.split('components/')[1];
	if (!component) return;
	if (component.startsWith('ui/dropdown-menu/')) return 'menus';
	if (component.startsWith('ui/tooltip/')) return 'tooltips';
	if (/^challenges\/(?:CategoryHeading|CategoryIcon|AuthorTags)\.svelte$/.test(component))
		return 'catalog';
	if (component.startsWith('entry/Entry')) return 'entry-forms';
	if (component.startsWith('settings/Settings') || component === 'settings/styles.ts')
		return 'settings';
	if (component.startsWith('ui/select/')) return 'select';
	if (component === 'TablePagination.svelte') return 'pagination';
	if (/^ui\/(?:input|spinner|checkbox|label)\//.test(component)) return 'fields';
	if (/^ui\/(?:popover|dialog)\//.test(component) || component === 'admin/AdminDialog.svelte')
		return 'overlays';
	if (
		component.startsWith('ui/table/') ||
		component === 'ui/empty-state.svelte' ||
		component === 'LoadingRows.svelte'
	)
		return 'tables';
};
