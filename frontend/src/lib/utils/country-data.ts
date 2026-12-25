// Development, tests and the self-contained Studio use inline flag images.
declare const __COUNTRY_DATA__: [iso3: string, iso2: string, name: string, svg: string][];
export default __COUNTRY_DATA__.map(
	([iso3, iso2, label, svg]) =>
		[iso3, iso2, label, `data:image/svg+xml,${encodeURIComponent(svg)}`] as const
);
