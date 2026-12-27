import countries, { resolveFlag } from './country-data';

export type Country = { name: string; iso2: string; iso3?: string; emoji?: string };

export type CountryItem = {
	value: string;
	label: string;
	iso2: string;
};

const countryMapByIso3 = new Map<string, CountryItem>();
const flagsByIso2 = new Map<string, string>();
const flagUrls = new Map<string, string>();
let sortedCountryItems: CountryItem[] | undefined;

// Production uses the country code unless two countries share artwork.
for (const [value, iso2, label, flag = iso2] of countries) {
	countryMapByIso3.set(value, { value, iso2, label });
	flagsByIso2.set(iso2, flag);
}

export function getCountryFlag(code: string) {
	const iso2 = code.toUpperCase();
	const flag = flagsByIso2.get(iso2);
	if (!flag) return;
	let url = flagUrls.get(iso2);
	if (!url) {
		url = resolveFlag(flag);
		flagUrls.set(iso2, url);
	}
	return url;
}

export function getCountryItems(): CountryItem[] {
	return (sortedCountryItems ??= [...countryMapByIso3.values()].sort((a, b) =>
		a.label.localeCompare(b.label)
	));
}

export function filterCountries(items: CountryItem[], search: string): CountryItem[] {
	if (!search.trim()) return items;

	const lowerSearch = search.trim().toLowerCase();
	return items.filter(
		(c) =>
			c.label.toLowerCase().includes(lowerSearch) || c.value.toLowerCase().includes(lowerSearch)
	);
}

export function getCountryByIso3(iso3: string): CountryItem | null {
	if (!iso3) return null;
	return countryMapByIso3.get(iso3.toUpperCase()) ?? null;
}

export function getCountryIso2(iso3: string): string | null {
	return getCountryByIso3(iso3)?.iso2 ?? null;
}
