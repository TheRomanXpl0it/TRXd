declare const __COUNTRY_DATA__: [iso3: string, iso2: string, name: string, flag: string][];

export type Country = { name: string; iso2: string; iso3?: string; emoji?: string };

export type CountryItem = {
	value: string;
	label: string;
	iso2: string;
};

const countries = __COUNTRY_DATA__;
const sortedCountryItems: CountryItem[] = countries
	.map(([value, iso2, label]) => ({ value, iso2, label }))
	.sort((a, b) => a.label.localeCompare(b.label));
const flagsByIso2 = new Map(countries.map(([, code, , flag]) => [code, flag]));

export function getCountryFlag(code: string) {
	return flagsByIso2.get(code.toUpperCase());
}

const countryMapByIso3 = new Map<string, CountryItem>(sortedCountryItems.map((c) => [c.value, c]));

export function getCountryItems(): CountryItem[] {
	return sortedCountryItems;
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
