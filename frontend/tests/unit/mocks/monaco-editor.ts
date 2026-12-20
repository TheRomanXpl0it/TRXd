import { vi } from 'vitest';

interface Options {
	value: string;
	language: string;
	theme: string;
}

function createEditor(_container: HTMLElement, options: Options) {
	let value = options.value;
	let listener: (() => void) | undefined;
	const model = {
		language: options.language,
		getLanguageId: () => model.language
	};

	return {
		getModel: () => model,
		getValue: () => value,
		setValue: vi.fn((next: string) => {
			value = next;
			listener?.();
		}),
		onDidChangeModelContent(callback: () => void) {
			listener = callback;
			return {
				dispose: () => {
					listener = undefined;
				}
			};
		},
		dispose: vi.fn()
	};
}

export const languages = {
	register: vi.fn(),
	setLanguageConfiguration: vi.fn(),
	setMonarchTokensProvider: vi.fn()
};

export const editor = {
	create: vi.fn(createEditor),
	defineTheme: vi.fn(),
	setTheme: vi.fn(),
	setModelLanguage: vi.fn((model: { language: string }, language: string) => {
		model.language = language;
	})
};
