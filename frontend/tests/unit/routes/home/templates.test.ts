import { fireEvent, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeSiteContent, siteContent } from '$lib/site-content';
import { authState } from '$lib/stores/auth';
import { renderWithProviders } from '../../render';
import Page from '../../../../src/routes/home/+page.svelte';

vi.hoisted(() => {
	(globalThis as { __GIT_HASH__?: string }).__GIT_HASH__ = 'test-hash';
});

describe('Event templates', () => {
	const initialContent = get(siteContent);
	const initialStart = authState.startTime;
	const initialEnd = authState.endTime;

	afterEach(() => {
		siteContent.set(initialContent);
		authState.startTime = initialStart;
		authState.endTime = initialEnd;
	});

	it('keeps content, actions and one countdown when switching previews', async () => {
		authState.startTime = new Date(Date.now() + 60_000).toISOString();
		authState.endTime = null;
		const { container } = renderWithProviders(Page);
		for (const template of ['minimal', 'terminal', 'banner', 'rome']) {
			siteContent.set(
				normalizeSiteContent({
					brand: { shortName: 'Campus CTF 2027' },
					home: {
						template,
						heroTitle: '',
						heroDescription: 'Join the campus competition.',
						primaryCtaLabel: 'Enter the arena',
						eventDurationValue: '24 hours'
					}
				})
			);
			await tick();
			expect(container.querySelector('header')).toHaveAttribute('data-template', template);
			expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Campus CTF 2027');
			expect(screen.getByText('Join the campus competition.')).toBeInTheDocument();
			expect(screen.getByRole('timer')).toHaveTextContent('Starts in');
			expect(screen.getByRole('link', { name: 'Enter the arena' })).toHaveAttribute(
				'href',
				'/challenges'
			);
			expect(screen.getByRole('link', { name: 'Scoreboard' })).toHaveAttribute(
				'href',
				'/scoreboard'
			);
			expect(screen.getByText('24 hours')).toBeInTheDocument();
			const arches = container.querySelectorAll('use[href^="#rome-arch-"]');
			expect(arches).toHaveLength(template === 'rome' ? 16 : 0);
			if (template === 'rome') {
				const lamps = Array.from(arches, (arch) =>
					Number(
						arch.parentElement?.querySelector('use[href="#rome-lamp"]')?.getAttribute('y') ?? 0
					)
				);
				expect(lamps).toEqual([0, -64, 0, -32, -96, 0, -64, 0, -32, -96, 0, -64, 0, -32, 0, 0]);
				expect(container.querySelectorAll('use[href="#rome-lamp"]')).toHaveLength(8);
			}
			for (const arch of arches) {
				expect(container.querySelector(arch.getAttribute('href')!)).toBeInTheDocument();
			}
			expect(container.querySelector('header img')).toBeNull();
		}
	});

	it('falls back to the banner background on error and retries with the next artwork', async () => {
		const artwork = '/branding/landscape.webp';
		siteContent.set(normalizeSiteContent({ home: { template: 'banner', artwork } }));
		const { container } = renderWithProviders(Page);
		const banner = () => container.querySelector<HTMLImageElement>('header img');
		expect(banner()).toHaveAttribute('src', artwork);
		expect(banner()).toHaveAttribute('alt', '');
		await fireEvent.error(banner()!);
		expect(banner()).toHaveAttribute('hidden');

		const next = '/branding/dawn.webp';
		siteContent.set(normalizeSiteContent({ home: { template: 'banner', artwork: next } }));
		await tick();
		expect(banner()).toHaveAttribute('src', next);
		expect(banner()).not.toHaveAttribute('hidden');

		siteContent.set(normalizeSiteContent({ home: { template: 'terminal', artwork: next } }));
		await tick();
		expect(banner()).toBeNull();
	});
});
