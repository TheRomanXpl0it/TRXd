import type { SiteContent } from '../src/lib/site-content';

export function visitImages(content: SiteContent, visit: (url: string, key: string) => string) {
	content.brand.logo = visit(content.brand.logo, 'logo');
	content.brand.favicon = visit(content.brand.favicon, 'favicon');
	content.home.artwork = visit(content.home.artwork, 'hero');
	content.home.sponsors.forEach((s, i) => (s.logo = visit(s.logo, 'sponsor-' + (i + 1))));
}

// The two ends of the ordered postMessage channel each keep only the latest
// set of images. A text edit shouldn't resend megabytes of unchanged artwork.
export function previewImages(direction: 'send' | 'receive') {
	let previous = new Map<string, string>();
	return (content: SiteContent) => {
		const next = new Map<string, string>();
		function transfer(value: string, key: string) {
			const cached = previous.get(key);
			const url = direction === 'receive' && value === 'unchanged' ? (cached ?? '') : value;
			next.set(key, url);
			return direction === 'send' && url && cached === url ? 'unchanged' : url;
		}
		visitImages(content, transfer);
		content.home.sceneSvg = transfer(content.home.sceneSvg, 'scene');
		previous = next;
		return content;
	};
}
