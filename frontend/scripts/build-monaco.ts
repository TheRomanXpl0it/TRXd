import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { normalizePath, type Plugin } from 'vite';

const loader = normalizePath(fileURLToPath(new URL('../src/lib/load-monaco.ts', import.meta.url)));
const entry = fileURLToPath(new URL('../src/lib/monaco.ts', import.meta.url));
const stylesheet = 'virtual:trxd-monaco.css';

// Only the Compose editor uses Monaco. Bundle that independent module once and let
// Vite handle asset names, relative URLs and loading its stylesheet on demand.
export function buildMonaco(): Plugin {
	let css: string;
	return {
		name: 'trxd:build-monaco',
		apply: 'build',
		enforce: 'pre',
		applyToEnvironment({ config }) {
			return (
				config.consumer === 'client' &&
				config.build.minify === 'esbuild' &&
				!config.build.watch &&
				!config.build.sourcemap
			);
		},
		resolveId(id) {
			if (id === stylesheet) return '\0' + stylesheet;
		},
		async load(id) {
			if (id === '\0' + stylesheet) return css;
			if (id !== loader) return;

			const { target } = this.environment.config.build;
			const { outputFiles } = await build({
				entryPoints: [entry],
				outfile: 'monaco.js',
				bundle: true,
				format: 'esm',
				target: target || 'esnext',
				charset: 'ascii',
				minify: true,
				write: false
			});
			const js = outputFiles.find((file) => file.path.endsWith('.js'));
			const styles = outputFiles.find((file) => file.path.endsWith('.css'));
			if (!js || !styles || outputFiles.length !== 2) {
				this.error('Expected a standalone Monaco module and its stylesheet.');
			}
			css = styles.text;
			const reference = this.emitFile({
				type: 'asset',
				name: 'monaco.js',
				originalFileName: 'src/lib/monaco.ts',
				source: js.contents
			});
			return `
				export async function loadMonaco() {
					const [monaco] = await Promise.all([
						import(/* @vite-ignore */ import.meta.ROLLUP_FILE_URL_${reference}),
						import('${stylesheet}')
					]);
					return monaco;
				}
			`;
		}
	};
}
