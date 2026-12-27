import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { setMode } from 'mode-watcher';
import MonacoEditor from '$lib/components/MonacoEditor.svelte';
import { editor, languages } from '../../mocks/monaco-editor';
import { conf, language } from '../../mocks/monaco-yaml-contribution';

describe('MonacoEditor', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		setMode('light');
	});

	afterEach(() => setMode('system'));

	it('uses both platform themes without replacing the editor or resetting its content', async () => {
		render(MonacoEditor, { value: 'services:', ariaLabel: 'Docker Compose YAML' });
		await waitFor(() => expect(editor.create).toHaveBeenCalledOnce());
		expect(languages.register).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ id: 'yaml', extensions: ['.yaml', '.yml'] })
		);
		expect(languages.setLanguageConfiguration).toHaveBeenCalledExactlyOnceWith('yaml', conf);
		expect(languages.setMonarchTokensProvider).toHaveBeenCalledExactlyOnceWith('yaml', language);
		expect(editor.defineTheme.mock.calls.map(([id]) => id)).toEqual(['trxd-light', 'trxd-dark']);
		expect(editor.create).toHaveBeenCalledWith(
			expect.any(HTMLElement),
			expect.objectContaining({
				language: 'yaml',
				theme: 'trxd-light',
				tabFocusMode: true,
				ariaLabel: 'Docker Compose YAML'
			})
		);
		setMode('dark');
		await waitFor(() => expect(editor.setTheme).toHaveBeenLastCalledWith('trxd-dark'));
		expect(editor.create).toHaveBeenCalledOnce();
		expect(editor.create.mock.results[0].value.setValue).not.toHaveBeenCalled();
	});

	it('reads each local edit once and still accepts a previous draft after a reset', async () => {
		const onChange = vi.fn();
		const { rerender } = render(MonacoEditor, { value: 'first', onChange });
		await waitFor(() => expect(editor.create).toHaveBeenCalledOnce());
		const instance = editor.create.mock.results[0].value;
		const read = vi.spyOn(instance, 'getValue');
		instance.setValue('typed');
		await tick();
		expect(read).toHaveBeenCalledOnce();
		expect(onChange).toHaveBeenCalledExactlyOnceWith('typed');
		await rerender({ value: 'reset' });
		expect(instance.getValue()).toBe('reset');
		await rerender({ value: 'typed' });
		expect(instance.getValue()).toBe('typed');
		expect(onChange).toHaveBeenCalledOnce();
	});

	it('applies external changes without echoing them and disposes the editor on unmount', async () => {
		const onChange = vi.fn();
		const { rerender, unmount } = render(MonacoEditor, { value: 'first', onChange });
		await waitFor(() => expect(editor.create).toHaveBeenCalledOnce());
		const instance = editor.create.mock.results[0].value;
		await rerender({ value: 'next', language: 'plaintext' });
		expect(instance.getValue()).toBe('next');
		expect(instance.getModel().getLanguageId()).toBe('plaintext');
		expect(onChange).not.toHaveBeenCalled();

		instance.setValue('typed');
		expect(onChange).toHaveBeenCalledExactlyOnceWith('typed');
		unmount();
		expect(instance.dispose).toHaveBeenCalledOnce();
		instance.setValue('after unmount');
		expect(onChange).toHaveBeenCalledOnce();
	});

	it('does not create an editor when the deployment panel closes during import', async () => {
		const { unmount } = render(MonacoEditor);
		unmount();
		await vi.dynamicImportSettled();
		expect(editor.create).not.toHaveBeenCalled();
	});

	it('keeps the draft editable if initialization fails', async () => {
		editor.create.mockImplementationOnce(() => {
			throw new Error('Editor unavailable');
		});
		const onChange = vi.fn();
		render(MonacoEditor, { value: 'services:', onChange });
		const fallback = await screen.findByRole('textbox', { name: 'Code editor' });
		expect(fallback).toHaveValue('services:');
		await fireEvent.input(fallback, { target: { value: 'services: {}' } });
		expect(onChange).toHaveBeenCalledWith('services: {}');
	});
});
