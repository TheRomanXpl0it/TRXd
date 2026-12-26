// SVG is only ever an image. Keep the editable source in the profile, never
// inject it as markup or publish it as a same-origin SVG document.
export function sceneImage(source: string) {
	return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
}

// Rome draws the hillside beyond its central 352 by 224 viewport. Images
// always clip at the outer edge, so retain a margin when editing that scene.
export const panorama = '-352 -32 1056 256';
export function isPanorama(source: string) {
	return source.includes('viewBox="' + panorama + '"');
}

// The stock illustration inherits its palette from scoped component CSS.
// Freeze those values before using it outside the page, including SVG <use>.
export function snapshotSvg(svg: SVGSVGElement) {
	const copy = svg.cloneNode(true) as SVGSVGElement;
	const selector = 'svg, [class*="tone-"]';
	const nodes = svg.querySelectorAll(selector);
	copy.querySelectorAll<SVGElement>(selector).forEach((node, i) => {
		const style = getComputedStyle(nodes[i]);
		for (const key of [
			'color',
			'--speck',
			'--glow',
			'--cloud',
			'--bird',
			'--arch',
			'--shade',
			'--stone',
			'--light',
			'--far',
			'--middle',
			'--near',
			'--ground',
			'--edge',
			'--metal',
			'--glint',
			'--enamel'
		]) {
			const value = style.getPropertyValue(key);
			if (value) node.style.setProperty(key, value);
		}
		if (nodes[i].getAttribute('viewBox') === '0 0 352 224') {
			node.style.overflow = 'visible';
			if (svg.getAttribute('viewBox') === panorama) {
				node.setAttribute('width', '352');
				node.setAttribute('height', '224');
			}
		}
	});
	copy.removeAttribute('class');
	copy.querySelectorAll('[class]').forEach((el) => el.removeAttribute('class'));
	return new XMLSerializer().serializeToString(copy);
}
