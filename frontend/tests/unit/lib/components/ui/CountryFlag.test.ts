import { render } from '@testing-library/svelte';
import { expect, it } from 'vitest';
import CountryFlag from '$lib/components/ui/country-flag.svelte';
import { getCountryFlag } from '$lib/utils/countries';

it('keeps intrinsic flag dimensions and changes the source when the country changes', async () => {
	const { getByRole, rerender } = render(CountryFlag, { country: 'IT' });
	const image = getByRole('img', { name: 'IT flag' });
	expect(image).toHaveAttribute('src', getCountryFlag('IT'));
	expect(image).toHaveAttribute('width', '32');
	expect(image).toHaveAttribute('height', '32');
	expect(image).not.toHaveAttribute('style');
	expect(image).toHaveAttribute('loading', 'lazy');
	expect(image).toHaveAttribute('decoding', 'async');
	await rerender({ country: 'de', width: '2rem', height: 14 });
	expect(image).toHaveAttribute('src', getCountryFlag('DE'));
	expect(image).toHaveAttribute('alt', 'de flag');
	expect(image).not.toHaveAttribute('width');
	expect(image).toHaveAttribute('height', '14');
	expect(image).toHaveStyle({ width: '2rem', height: '14px' });
});

it('preserves fallback sizing and lets classes control the size when provided', async () => {
	const { container, rerender } = render(CountryFlag, {
		country: 'unknown',
		width: 20,
		height: '1em'
	});
	const fallback = container.querySelector('.bg-muted');
	expect(fallback).toHaveStyle({ width: '20px', height: '1em' });
	await rerender({ country: '', class: 'size-4' });
	expect(fallback).toHaveClass('size-4');
	expect(fallback).not.toHaveAttribute('style');
});

it('clears inline CSS sizes when returning to numeric image dimensions', async () => {
	const { getByRole, rerender } = render(CountryFlag, {
		country: 'IT',
		width: '100%',
		height: 'auto'
	});
	const image = getByRole('img');
	expect(image).toHaveStyle({ width: '100%', height: 'auto' });
	await rerender({ country: 'IT', width: 20, height: 15 });
	expect(image).toHaveAttribute('width', '20');
	expect(image).toHaveAttribute('height', '15');
	expect(image).not.toHaveAttribute('style');
});
