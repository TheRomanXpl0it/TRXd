// SVG class order has no effect on styling. Keep every class and attribute on
// the component under test so extra or missing classes still fail the test.
export function drawing(container: HTMLElement) {
	return Array.from(container.querySelectorAll('svg, svg *'), (element) => {
		const attrs = Object.fromEntries(Array.from(element.attributes, (a) => [a.name, a.value]));
		if (attrs.class) attrs.class = Array.from(element.classList).sort().join(' ');
		return { namespace: element.namespaceURI, tag: element.tagName, attrs };
	});
}

export function expectedDrawing(original: HTMLElement, name: string, extra = '') {
	const [svg, ...shapes] = drawing(original);
	// The static icons use canonical names. Lucide also emits version-specific aliases.
	svg.attrs.class = ['lucide', 'lucide-icon', 'lucide-' + name, ...extra.split(' ')]
		.filter(Boolean)
		.sort()
		.join(' ');
	if (name !== 'circle-check') return [svg, ...shapes];

	// Keep the original, smaller checkmark on cards and rows. Lucide 1.75 changed it.
	const namespace = 'http://www.w3.org/2000/svg';
	return [
		svg,
		{ namespace, tag: 'circle', attrs: { cx: '12', cy: '12', r: '10' } },
		{ namespace, tag: 'path', attrs: { d: 'm9 12 2 2 4-4' } }
	];
}
