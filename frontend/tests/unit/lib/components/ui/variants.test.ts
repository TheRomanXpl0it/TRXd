import { expect, it } from 'vitest';
import { tv } from 'tailwind-variants';
import {
	buttonStyles,
	buttonVariants,
	type ButtonSize,
	type ButtonVariant
} from '$lib/components/ui/button/button.svelte';
import {
	sheetStyles,
	sheetVariants,
	type Side
} from '$lib/components/ui/sheet/sheet-content.svelte';

it('matches button styles for every size, variant and pagination override', () => {
	const original = tv({
		...buttonStyles,
		defaultVariants: { variant: 'default', size: 'default' }
	});
	expect(buttonVariants()).toBe(original());
	for (const variant of Object.keys(buttonStyles.variants.variant) as ButtonVariant[]) {
		for (const size of Object.keys(buttonStyles.variants.size) as ButtonSize[]) {
			for (const extra of [
				undefined,
				'cursor-pointer gap-1 px-2.5 sm:pr-2.5',
				'h-11 bg-card hover:bg-background'
			]) {
				const options = { variant, size, class: extra };
				expect(buttonVariants(options)).toBe(original(options));
			}
		}
	}
});

it('matches the default sheet and all four slide directions', () => {
	const original = tv({ ...sheetStyles, defaultVariants: { side: 'right' } });
	expect(sheetVariants()).toBe(original());
	for (const side of Object.keys(sheetStyles.variants.side) as Side[]) {
		expect(sheetVariants({ side })).toBe(original({ side }));
	}
});
