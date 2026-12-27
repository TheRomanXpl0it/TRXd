import { screen, waitFor, within } from '@testing-library/svelte';
import { renderWithProviders } from '../../../render';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import CountrySelect from '$lib/components/ui/country-select.svelte';
import * as countriesUtil from '$lib/utils/countries';

// Mock getCountryItems to have a small controlled set
vi.mock('$lib/utils/countries', async (importOriginal) => {
	const original = await importOriginal<any>();
	return {
		...original,
		getCountryItems: vi.fn(() => [
			{ value: 'ITA', label: 'Italy', iso2: 'IT' },
			{ value: 'USA', label: 'United States', iso2: 'US' },
			{ value: 'FRA', label: 'France', iso2: 'FR' }
		])
	};
});

describe('CountrySelect Component', () => {
	it('renders with placeholder', () => {
		renderWithProviders(CountrySelect, {
			props: {
				placeholder: 'Choose a country'
			}
		});
		expect(screen.getByText('Choose a country')).toBeInTheDocument();
	});

	it('renders selected country label', () => {
		renderWithProviders(CountrySelect, {
			props: {
				value: 'ITA'
			}
		});
		expect(screen.getByText('ITA')).toBeInTheDocument();
	});

	it('opens popover on click and shows items', async () => {
		const user = userEvent.setup();
		vi.mocked(countriesUtil.getCountryItems).mockClear();
		renderWithProviders(CountrySelect);

		const trigger = screen.getByRole('combobox');
		expect(countriesUtil.getCountryItems).not.toHaveBeenCalled();
		await user.click(trigger);

		// Popover might be async
		await waitFor(() => {
			expect(screen.getByPlaceholderText('Search countries...')).toBeInTheDocument();
			expect(screen.getByText('Italy')).toBeInTheDocument();
			expect(screen.getByText('United States')).toBeInTheDocument();
			// The real browser checks the accessible name and visibility after positioning.
			const list = within(screen.getByRole('listbox', { hidden: true }));
			const flag = list.getByAltText('IT flag');
			expect(flag).toHaveAttribute('src', countriesUtil.getCountryFlag('IT'));
			expect(flag).toHaveAttribute('loading', 'lazy');
			expect(flag).toHaveAttribute('width', '20');
			expect(flag).toHaveAttribute('height', '14');
		});
		expect(countriesUtil.getCountryItems).toHaveBeenCalledOnce();
	});

	it('reserves the missing flag space only for countries that have a code', async () => {
		const user = userEvent.setup();
		vi.mocked(countriesUtil.getCountryItems).mockReturnValueOnce([
			{ value: 'ITA', label: 'Italy', iso2: 'IT' },
			{ value: 'ZZZ', label: 'Unknown', iso2: 'ZZ' }
		]);
		renderWithProviders(CountrySelect);
		await user.click(screen.getByRole('combobox'));
		const list = within(await screen.findByRole('listbox', { hidden: true }));
		const missing = list.getByText('Unknown').closest('button');
		const empty = list.getByText('No nationality').closest('button');
		expect(missing?.querySelector('div.bg-muted')).toBeTruthy();
		expect(empty?.querySelector('img,div.bg-muted')).toBeNull();
		expect(list.getByAltText('IT flag')).toHaveAttribute('loading', 'lazy');
	});

	it('filters countries when searching', async () => {
		const user = userEvent.setup();
		renderWithProviders(CountrySelect);

		await user.click(screen.getByRole('combobox'));

		let searchInput: HTMLElement;
		await waitFor(() => {
			searchInput = screen.getByPlaceholderText('Search countries...');
			expect(searchInput).toBeInTheDocument();
		});

		await user.type(searchInput!, 'France');

		await waitFor(() => {
			expect(screen.getByText('France')).toBeInTheDocument();
			expect(screen.queryByText('Italy')).not.toBeInTheDocument();
		});
	});

	it('selects a country and updates value', async () => {
		const user = userEvent.setup();

		renderWithProviders(CountrySelect, {
			props: {
				value: ''
			}
		});

		await user.click(screen.getByRole('combobox'));

		let italyItem: HTMLElement;
		await waitFor(() => {
			italyItem = screen.getByText('Italy');
			expect(italyItem).toBeInTheDocument();
		});

		await user.click(italyItem!);

		await waitFor(() => {
			expect(screen.queryByPlaceholderText('Search countries...')).not.toBeInTheDocument();
			expect(screen.getByRole('combobox')).toHaveTextContent('ITA');
		});
	});
});
