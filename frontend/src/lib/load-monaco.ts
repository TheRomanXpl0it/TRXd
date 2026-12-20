// Development, watch mode and builds with source maps use Vite's normal loader.
export function loadMonaco() {
	return import('./monaco');
}
