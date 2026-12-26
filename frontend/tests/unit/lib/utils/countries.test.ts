import { expect, it, vi } from 'vitest';
import countries from '$lib/data/countries.json';
import { getCountryByIso3, getCountryFlag, getCountryItems } from '$lib/utils/countries';

vi.mock('$lib/utils/country-data', async (importOriginal) => {
	const data = await importOriginal<typeof import('$lib/utils/country-data')>();
	return { ...data, resolveFlag: vi.fn(data.resolveFlag) };
});

it('resolves a flag only when used and reuses it across mixed-case lookups', async () => {
	vi.resetModules();
	const { resolveFlag } = await import('$lib/utils/country-data');
	vi.mocked(resolveFlag).mockClear();
	const lookup = await import('$lib/utils/countries');
	expect(lookup.getCountryByIso3('ITA')?.iso2).toBe('IT');
	expect(lookup.getCountryFlag('unknown')).toBeUndefined();
	expect(resolveFlag).not.toHaveBeenCalled();
	const first = lookup.getCountryFlag('it');
	expect(first).toMatch(/^data:image\/svg\+xml,/);
	expect(lookup.getCountryFlag('IT')).toBe(first);
	expect(resolveFlag).toHaveBeenCalledOnce();
});

it('keeps the picker sorted by the browser locale and reuses that order', () => {
	const options = getCountryItems();
	expect(getCountryItems()).toBe(options);
	expect(options).toEqual([...options].sort((a, b) => a.label.localeCompare(b.label)));
	for (const item of options) expect(getCountryByIso3(item.value)).toBe(item);
});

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
