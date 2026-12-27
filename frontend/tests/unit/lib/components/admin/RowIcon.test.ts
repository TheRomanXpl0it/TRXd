import { fireEvent, render, screen } from '@testing-library/svelte';
import {
	GripVertical,
	Pencil,
	ExternalLink,
	KeyRound,
	UserRound,
	ShieldCheck,
	CircleCheck,
	CircleX,
	Clock3,
	Droplet,
	Eye,
	EyeOff,
	Power,
	Trash2
} from '@lucide/svelte';
import { describe, expect, it } from 'vitest';
import ReorderGrip from '$lib/components/admin/ReorderGrip.svelte';
import RowIcon from '$lib/components/admin/RowIcon.svelte';
import ExpandableCode from '$lib/components/admin/ExpandableCode.svelte';
import { drawing, expectedDrawing } from '../../../icon-drawing';

describe('Admin activity icons', () => {
	it.each([
		['eye', Eye, 'size-3.5'],
		['eye-off', EyeOff, 'size-3.5'],
		['circle-check', CircleCheck, 'size-3.5'],
		['circle-x', CircleX, 'size-3.5'],
		['droplet', Droplet, 'size-3.5 fill-current text-red-500'],
		['clock-3', Clock3, 'size-3.5'],
		['power', Power, undefined],
		['pencil', Pencil, undefined],
		['trash-2', Trash2, undefined]
	] as const)('keeps the %s drawing and attributes', (name, Icon, className) => {
		const original = render(Icon, { class: className, 'aria-hidden': 'true' });
		const row = render(RowIcon, { name, class: className });
		expect(drawing(row.container)).toEqual(expectedDrawing(original.container, name, className));
	});

	it('updates the drawing and accessible action together on expand and collapse', async () => {
		render(ExpandableCode, { label: 'flag', value: crypto.randomUUID() });
		const button = screen.getByRole('button', { name: 'Expand flag' });
		const eye = drawing(button);
		await fireEvent.click(button);
		expect(button).toHaveAccessibleName('Collapse flag');
		expect(button).toHaveAttribute('aria-expanded', 'true');
		const off = render(EyeOff, { class: 'size-3.5', 'aria-hidden': 'true' });
		expect(drawing(button)).toEqual(expectedDrawing(off.container, 'eye-off', 'size-3.5'));
		await fireEvent.click(button);
		expect(button).toHaveAccessibleName('Expand flag');
		expect(button).toHaveAttribute('aria-expanded', 'false');
		expect(drawing(button)).toEqual(eye);
	});
});

it('matches Lucide GripVertical on the challenge reorder handle', () => {
	const original = render(GripVertical, { class: 'size-4', 'aria-hidden': 'true' });
	expect(drawing(render(ReorderGrip).container)).toEqual(
		expectedDrawing(original.container, 'grip-vertical', 'size-4')
	);
});

describe('Admin directory icons', () => {
	it.each([
		['external-link', ExternalLink],
		['key-round', KeyRound],
		['user-round', UserRound],
		['shield-check', ShieldCheck]
	] as const)('keeps the %s drawing and attributes', (name, Icon) => {
		const original = render(Icon, { class: 'size-3.5', 'aria-hidden': 'true' });
		const row = render(RowIcon, { name, class: 'size-3.5' });
		expect(drawing(row.container)).toEqual(expectedDrawing(original.container, name, 'size-3.5'));
	});
});
