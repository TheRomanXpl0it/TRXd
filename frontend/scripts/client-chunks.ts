import type { GetManualChunk } from 'rollup';

// Keep common dependencies together without merging small, unrelated route entries.
// Route-specific icons stay with the feature that imports them.
export const clientChunk: GetManualChunk = (id, { getModuleInfo }) => {
	if (
		id.includes('vite/preload-helper') ||
		/\/node_modules\/(?:svelte|@tanstack|tailwind-merge|tailwind-variants|clsx)\//.test(id)
	)
		return 'framework';

	if (id.includes('/@lucide/svelte/dist/icons/') && (getModuleInfo(id)?.importers.length ?? 0) > 1)
		return 'layout';

	// Bits UI re-exports all its controls. Separate the ones not used in the navbar.
	const primitive = id.match(/\/bits-ui\/dist\/bits\/([^/]+)\//)?.[1];
	if (primitive === 'select') return 'select';
	if (primitive === 'pagination') return 'pagination';
	if (primitive === 'checkbox' || primitive === 'label') return 'fields';
	if (primitive === 'popover' || primitive === 'tabs') return 'overlays';
	if (id.includes('/bits-ui/dist/') || /\/src\/routes\/\+(?:layout|error)\.(?:svelte|ts)$/.test(id))
		return 'layout';

	const source = id.split('/src/lib/')[1];
	if (!source) return;
	if (/^utils\/(?:time|toast|formatting|clipboard)\.ts$/.test(source)) return 'shared';
	if (/^(?:challenges|instances|utils\/admin-instances)\.ts$/.test(source)) return 'challenge-api';
	if (/^utils\/(?:connection|challenge-order\.svelte)\.ts$/.test(source)) return 'catalog';

	const component = source.split('components/')[1];
	if (!component) return;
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
