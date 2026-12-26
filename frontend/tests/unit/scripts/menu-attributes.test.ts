// @vitest-environment node
import { expect, it } from 'vitest';
import { inlineMenuAttributes } from '../../../scripts/menu-attributes';

const layer = `import { CONTEXT_MENU_CONTENT_ATTR as content, CONTEXT_MENU_TRIGGER_ATTR } from "../../menu/menu.svelte.js";
export const selector = [content, CONTEXT_MENU_TRIGGER_ATTR];`;
const source = `export const CONTEXT_MENU_CONTENT_ATTR = "data-menu";
export const CONTEXT_MENU_TRIGGER_ATTR = "data-button";
export class Menu {}`;

it('uses the installed attribute names and preserves aliases and remaining logic', () => {
	expect(inlineMenuAttributes(layer, source)).toBe(`const content = "data-menu";
const CONTEXT_MENU_TRIGGER_ATTR = "data-button";
export const selector = [content, CONTEXT_MENU_TRIGGER_ATTR];`);
});

it('keeps the original dependency when Bits UI changes its imports or exports', () => {
	expect(inlineMenuAttributes(layer.replace('as content', 'as content, Menu'), source)).toBeNull();
	expect(
		inlineMenuAttributes(layer.replace('CONTEXT_MENU_CONTENT_ATTR', 'Menu'), source)
	).toBeNull();
	expect(inlineMenuAttributes(layer, source.replace('"data-menu"', 'makeAttribute()'))).toBeNull();
	expect(inlineMenuAttributes(layer, source.replace('const', 'let'))).toBeNull();
	expect(inlineMenuAttributes(layer, '// ' + source)).toBeNull();
	expect(inlineMenuAttributes(layer.replace('menu.svelte.js', 'other.js'), source)).toBeNull();
});
