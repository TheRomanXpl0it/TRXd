import { expect, it } from 'vitest';
import { normalizeSiteContent } from '$lib/site-content';
import { previewImages } from '../../../studio/images';

it('sends each preview image once per frame and handles reordering, resets and removal', () => {
	const send = previewImages('send');
	const receive = previewImages('receive');
	const content = normalizeSiteContent({
		home: {
			sponsors: [
				{ name: 'One', logo: '/one.png' },
				{ name: 'Two', logo: '/two.png' }
			]
		}
	});
	const first = send(structuredClone(content));
	expect(first).toEqual(content);
	expect(receive(first)).toEqual(content);

	content.brand.shortName = 'My CTF';
	const update = send(structuredClone(content));
	expect(JSON.stringify(update)).not.toContain('/two.png');
	expect(receive(update)).toEqual(content);

	content.home.sponsors.reverse();
	content.brand.logo = '';
	expect(receive(send(structuredClone(content)))).toEqual(content);
	content.home.sponsors.splice(1);
	expect(receive(send(structuredClone(content)))).toEqual(content);
	content.home.sponsors.push({ name: 'One', logo: '/one.png', description: '', url: '' });
	expect(receive(send(structuredClone(content)))).toEqual(content);
	expect(previewImages('send')(structuredClone(content))).toEqual(content);
});
