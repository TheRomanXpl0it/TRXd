import { describe, expect, it } from 'vitest';
import { cellClass, headClass, rowClass } from '$lib/components/ui/table';

describe('table body cell styles', () => {
	it('keeps the same defaults and checkbox spacing for a native cell', () => {
		expect(cellClass()).toBe(
			'whitespace-nowrap bg-clip-padding p-2 align-middle [&:has([role=checkbox])]:pr-0'
		);
	});

	it('honors row-specific wrapping and padding overrides', () => {
		const classes = cellClass(['whitespace-normal', 'p-0', { 'text-right': true }]).split(' ');
		expect(classes).toEqual(
			expect.arrayContaining(['whitespace-normal', 'p-0', 'text-right', 'align-middle'])
		);
		expect(classes).not.toContain('whitespace-nowrap');
		expect(classes).not.toContain('p-2');
	});
});

it('preserves selected, hover and responsive styles on repeated body rows', () => {
	const classes = rowClass(['h-16', 'hover:bg-teal-500/10 max-md:grid']).split(' ');
	expect(classes).toEqual(
		expect.arrayContaining([
			'border-b',
			'transition-colors',
			'data-[state=selected]:bg-muted',
			'h-16',
			'hover:bg-teal-500/10',
			'max-md:grid'
		])
	);
	expect(classes).not.toContain('hover:bg-muted/50');
});

it('keeps column heading styles and respects compact alignment overrides', () => {
	const classes = headClass([
		'text-xs font-semibold text-muted-foreground last:text-right',
		'w-16 text-center'
	]).split(' ');
	expect(classes).toEqual(
		expect.arrayContaining([
			'h-10',
			'px-2',
			'font-semibold',
			'w-16',
			'text-center',
			'last:text-right',
			'text-muted-foreground'
		])
	);
	for (const name of ['text-left', 'text-foreground', 'font-medium'])
		expect(classes).not.toContain(name);
});
