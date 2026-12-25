import { expect, it } from 'vitest';
import countries from '$lib/data/countries.json';
import { getCountryByIso3, getCountryFlag, getCountryItems } from '$lib/utils/countries';

it('retains the label, codes and SVG for every selectable country', () => {
	const selectable = countries.filter((country) => country.iso3);
	expect(getCountryItems()).toHaveLength(selectable.length);
	for (const { iso3, iso2, name } of selectable) {
		expect(getCountryByIso3(iso3.toLowerCase())).toEqual({ value: iso3, iso2, label: name });
		const image = getCountryFlag(iso2);
		expect(image).toMatch(/^data:image\/svg\+xml,/);
		expect(decodeURIComponent(image!.split(',')[1])).toMatch(/^<svg\b/);
	}
	expect(getCountryFlag('')).toBeUndefined();
});
