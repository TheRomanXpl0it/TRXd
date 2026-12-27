// Development, tests and the self-contained Studio use inline flag images.
declare const __COUNTRY_DATA__: [iso3: string, iso2: string, name: string, asset?: string][];
export default __COUNTRY_DATA__;

export function resolveFlag(svg: string) {
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
