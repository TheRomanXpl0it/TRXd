import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Vite loads its TypeScript config before the Kit plugin can generate the
// extended tsconfig. Clean builds may have installed only the package files.
if (!existsSync('.svelte-kit/tsconfig.json')) {
	const cli = new URL('svelte-kit.js', import.meta.resolve('@sveltejs/kit/package.json'));
	execFileSync(process.execPath, [fileURLToPath(cli), 'sync', '--mode', 'production'], {
		stdio: 'inherit'
	});
}
