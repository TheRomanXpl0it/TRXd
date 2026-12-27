import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import './ensure-kit-config.mjs';
import module from 'node:module';
import { themeScript } from './route-hints.mjs';

// Match the Vite CLI's use of Node's compile cache when running its JS API.
module.enableCompileCache?.();
const { build } = await import('vite');

// Each document is self-contained, so even file:// previews work offline.
async function bundle(mode) {
	const result = await build({ configFile: 'studio/vite.config.ts', mode });
	const { output } = Array.isArray(result) ? result[0] : result;
	const js = output.find((item) => item.type === 'chunk')?.code;
	const css = output.find((item) => item.fileName.endsWith('.css'))?.source;
	if (!js || !css) throw new Error('Missing Studio assets for ' + mode);
	return (
		'<style>' + css + '</style><script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>'
	);
}
const read = (file) => readFileSync(file, 'utf8');
if (
	!existsSync('build/index.html') ||
	!read('build/index.html').includes('<!-- trxd-studio:1 -->')
) {
	execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'build'], { stdio: 'inherit' });
}

const head =
	'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">';
const preview =
	head +
	`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'"><style>html{scrollbar-gutter:auto}</style></head><body><div id="preview"></div>` +
	(await bundle('studio-preview')) +
	'</body></html>';
const assets = {
	preview,
	indexHtml: read('build/index.html'),
	themeSource: await themeScript(),
	logo: 'data:image/svg+xml;base64,' + readFileSync('static/trx.svg').toString('base64'),
	favicon: 'data:image/x-icon;base64,' + readFileSync('static/favicon.ico').toString('base64')
};
const html =
	head +
	'<title>TRXd Studio</title><link rel="icon" href="' +
	assets.favicon +
	'"></head><body><div id="studio"></div><script type="application/json" id="embedded">' +
	JSON.stringify(assets).replaceAll('<', '\\u003c') +
	'</script>' +
	(await bundle('studio')) +
	'</body></html>';
mkdirSync('studio-build', { recursive: true });
writeFileSync('studio-build/index.html', html);
console.log('Open frontend/studio-build/index.html to start TRXd Studio offline.');
