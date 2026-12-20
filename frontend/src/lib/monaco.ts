import { editor, languages } from 'monaco-editor/esm/vs/editor/editor.api';
import { conf, language } from 'monaco-editor/esm/vs/basic-languages/yaml/yaml.js';

// The editor is already lazy. Keep its only grammar in the same download.
languages.register({
	id: 'yaml',
	extensions: ['.yaml', '.yml'],
	aliases: ['YAML', 'yaml', 'YML', 'yml'],
	mimetypes: ['application/x-yaml', 'text/x-yaml']
});
languages.setLanguageConfiguration('yaml', conf);
languages.setMonarchTokensProvider('yaml', language);

// Monaco requires hex colors. Use the platform's zinc surfaces and teal logo accent.
for (const dark of [false, true]) {
	const background = dark ? '#09090b' : '#fafafa';
	const foreground = dark ? '#f4f4f5' : '#18181b';
	const muted = dark ? '#a1a1aa' : '#62626c';
	const accent = dark ? '#5eead4' : '#0f766e';
	const border = dark ? '#27272a' : '#e4e4e7';

	editor.defineTheme(dark ? 'trxd-dark' : 'trxd-light', {
		base: dark ? 'vs-dark' : 'vs',
		inherit: true,
		rules: [
			{ token: 'type.yaml', foreground: accent, fontStyle: 'bold' },
			{ token: 'string.yaml', foreground },
			{ token: 'keyword.yaml', foreground: dark ? '#c4b5fd' : '#6d28d9' },
			{ token: 'number.yaml', foreground: dark ? '#fdba74' : '#b45309' },
			{ token: 'operators.yaml', foreground: muted },
			{ token: 'comment', foreground: muted, fontStyle: 'italic' }
		],
		colors: {
			'editor.background': background,
			'editor.foreground': foreground,
			'editorGutter.background': background,
			'editorLineNumber.foreground': muted,
			'editorLineNumber.activeForeground': accent,
			'editorCursor.foreground': accent,
			'editor.lineHighlightBackground': dark ? '#18181b' : '#f0f0f2',
			'editor.lineHighlightBorder': '#00000000',
			'editor.selectionBackground': dark ? '#14b8a64d' : '#14b8a638',
			'editor.inactiveSelectionBackground': dark ? '#3f3f46' : '#e4e4e7',
			'editorIndentGuide.background1': border,
			'editorIndentGuide.activeBackground1': muted,
			'editorWidget.background': dark ? '#18181b' : '#ffffff',
			'editorWidget.border': border,
			focusBorder: accent
		}
	});
}

export { editor };
