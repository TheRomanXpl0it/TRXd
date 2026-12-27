import * as flags from 'country-flag-icons/string/3x2';
import { createHash } from 'node:crypto';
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
			// Share a content version across the flag set so every country entry
			// doesn't have to carry a different hash. Images still load individually.
			const version = createHash('sha256');
			for (const [, code, , svg] of rows) version.update(code).update(svg);
			const revision = version.digest('base64url').slice(0, 8);
			const output = this.environment.config.build.rollupOptions.output;
			const pattern = !Array.isArray(output) && output?.assetFileNames;
			const grouped = typeof pattern === 'string' && pattern.endsWith('/[name].[hash][extname]');
			// Several countries share identical artwork. Keep one URL per distinct SVG.
			const images = new Map<string, { code: string; ref: string }>();
			let directoryRef: string | undefined;
			const records = rows.map(([iso3, iso2, label, svg]) => {
				let image = images.get(svg);
				if (!image) {
					const name = `flag-${iso2}`;
					const fileName = grouped
						? pattern.replace('[name].[hash][extname]', `${name}.${revision}.svg`)
						: undefined;
					const ref = this.emitFile({ type: 'asset', name: name + '.svg', fileName, source: svg });
					image = { code: iso2, ref };
					images.set(svg, image);
				}
				const fields = [iso3, iso2, label];
				// Let Rollup resolve every URL if the output layout has custom naming.
				if (!grouped)
					return `[...${JSON.stringify(fields)},import.meta.ROLLUP_FILE_URL_${image.ref}]`;
				// For Kit, store only exceptions to the normal two-letter filename.
				directoryRef ??= image.ref;
				if (image.code !== iso2) fields.push(image.code);
				return JSON.stringify(fields);
			});
			const data = `export default [${records.join(',')}];`;
			if (!directoryRef) {
				return `${data}
					export function resolveFlag(file) { return new URL(file, import.meta.url).href; }`;
			}
			// Derive the directory from a real Rollup reference so subpaths still work.
			return `${data}
				const directory = import.meta.ROLLUP_FILE_URL_${directoryRef}.replace(/[^/]+$/, '');
				export function resolveFlag(code) {
					return new URL(directory + 'flag-' + code + '.${revision}.svg', import.meta.url).href;
				}`;
		}
	};
}
