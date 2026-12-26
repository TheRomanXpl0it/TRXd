import * as flags from 'country-flag-icons/string/3x2';
import { fileURLToPath } from 'node:url';
import { normalizePath, type Plugin } from 'vite';
import countries from '../src/lib/data/countries.json';
import siteContent from '../static/site-content.json';

// Keep the editable data intact. The UI needs one label and one SVG per selectable
// country, without the emoji or a separate module for each flag.
const rows = countries
	.filter((country) => country.iso3)
	.map(({ iso3, iso2, name }) => [iso3, iso2, name, flags[iso2 as keyof typeof flags]]);

export const clientData = {
	__SITE_CONTENT__: JSON.stringify(siteContent),
	__COUNTRY_DATA__: JSON.stringify(rows)
};

// Keep Studio self-contained. In the static app, let the browser load and
// cache just the flags used on screen instead of parsing every SVG as JS.
export function countryFlagAssets(): Plugin {
	const entry = normalizePath(
		fileURLToPath(new URL('../src/lib/utils/country-data.ts', import.meta.url))
	);
	return {
		name: 'trxd:country-flags',
		apply: 'build',
		enforce: 'pre',
		applyToEnvironment: ({ config }) => config.consumer === 'client',
		// Keep Rollup's hashed paths relative to this module. Only turn the flags
		// that actually appear on screen into absolute URLs.
		resolveFileUrl({ moduleId, relativePath }) {
			if (moduleId === entry) return JSON.stringify(relativePath);
		},
		load(id) {
			if (id !== entry) return;
			const records = rows.map(([iso3, iso2, label, svg]) => {
				const ref = this.emitFile({ type: 'asset', name: `flag-${iso2}.svg`, source: svg });
				return `[...${JSON.stringify([iso3, iso2, label])},import.meta.ROLLUP_FILE_URL_${ref}]`;
			});
			return `export default [${records.join(',')}];
				export function resolveFlag(file) { return new URL(file, import.meta.url).href; }`;
		}
	};
}
