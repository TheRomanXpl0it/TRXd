// Playwright passes FORCE_COLOR to workers and the preview server. Express
// NO_COLOR through that same switch so Node doesn't receive both flags.
if (process.env.NO_COLOR !== undefined) {
	process.env.FORCE_COLOR ??= '0';
	delete process.env.NO_COLOR;
}
export {};
