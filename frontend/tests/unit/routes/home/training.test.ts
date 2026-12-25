import { afterEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { get } from 'svelte/store';
import { screen } from '@testing-library/svelte';
import { renderWithProviders } from '../../render';
import { normalizeSiteContent, siteContent } from '$lib/site-content';
import { authState } from '$lib/stores/auth';
import Home from '../../../../src/routes/home/+page.svelte';
import Landing from '../../../../src/routes/+page.svelte';

vi.hoisted(() => {
	(globalThis as { __GIT_HASH__?: string }).__GIT_HASH__ = 'test-hash';
});

const original = get(siteContent);
const originalStart = authState.startTime;
const originalEnd = authState.endTime;

afterEach(() => {
	siteContent.set(original);
	authState.startTime = originalStart;
	authState.endTime = originalEnd;
});

for (const [route, Page] of [
	['/home', Home],
	['/', Landing]
] as const) {
	describe(`Training on ${route}`, () => {
		it('omits all details in training, keeps shared content and restores event settings on mode change', async () => {
			authState.startTime = new Date(Date.now() + 60_000).toISOString();
			authState.endTime = null;
			siteContent.set(
				normalizeSiteContent({
					features: { trainingMode: true },
					training: { topics: 'Web and OSINT', level: 'Beginner', format: 'Self-paced' },
					home: {
						template: 'terminal',
						heroTitle: 'Campus Lab',
						primaryCtaHref: '/challenges',
						eventTimelineValue: 'Next April',
						eventDurationValue: 'Two days',
						eventFormatValue: 'Jeopardy',
						prizes: [{ amount: 'Trophy' }],
						rulesMarkdown: 'Please **be kind**.',
						sponsors: [{ name: 'Campus Sponsor', url: 'https://sponsor.example' }]
					}
				})
			);
			renderWithProviders(Page);
			expect(screen.getByRole('heading', { name: 'Campus Lab' })).toBeInTheDocument();
			expect(screen.getByText('Training platform')).toBeInTheDocument();
			expect(screen.getByRole('link', { name: 'Start practicing' })).toHaveAttribute(
				'href',
				'/challenges'
			);
			expect(document.getElementById('details')).toBeNull();
			expect(screen.queryByText(/^(Topics|Level|Format)$/)).not.toBeInTheDocument();
			expect(screen.queryByText(/Web and OSINT|Beginner|Self-paced/)).not.toBeInTheDocument();
			expect(await screen.findByText('be kind')).toBeInTheDocument();
			expect(screen.getByRole('link', { name: 'Campus Sponsor' })).toBeInTheDocument();
			expect(
				screen.queryByText(/Next April|Two days|Jeopardy|Trophy|Prizes/)
			).not.toBeInTheDocument();
			expect(screen.queryByRole('timer')).not.toBeInTheDocument();
			if (route === '/home') expect(screen.getByText('~/training')).toBeInTheDocument();

			siteContent.update((content) => ({
				...content,
				features: { ...content.features, trainingMode: false }
			}));
			await tick();
			expect(screen.queryByText('Training platform')).not.toBeInTheDocument();
			expect(screen.queryByText('Self-paced')).not.toBeInTheDocument();
			expect(screen.getByText('Next April')).toBeInTheDocument();
			expect(screen.getByText('Two days')).toBeInTheDocument();
			expect(screen.getByText('Jeopardy')).toBeInTheDocument();
			expect(await screen.findByText('Trophy')).toBeInTheDocument();
			if (route === '/home') {
				expect(screen.getByText('~/ctf')).toBeInTheDocument();
				expect(screen.getByRole('timer')).toBeInTheDocument();
			}
		});

		it('respects custom actions and defaults to the practice link', async () => {
			siteContent.set(
				normalizeSiteContent({
					features: { trainingMode: true },
					home: { primaryCtaLabel: 'Join class', primaryCtaHref: '/signUp' }
				})
			);
			renderWithProviders(Page);
			expect(screen.getByRole('link', { name: 'Join class' })).toHaveAttribute('href', '/signUp');
			for (const primaryCtaLabel of ['Play', '']) {
				siteContent.set(
					normalizeSiteContent({
						features: { trainingMode: true },
						home: { primaryCtaLabel, primaryCtaHref: '/signUp' }
					})
				);
				await tick();
				expect(screen.getByRole('link', { name: 'Start practicing' })).toHaveAttribute(
					'href',
					'/signUp'
				);
			}
			siteContent.set(
				normalizeSiteContent({
					features: { trainingMode: true },
					home: { primaryCtaLabel: '' }
				})
			);
			await tick();
			expect(screen.getByRole('link', { name: 'Start practicing' })).toHaveAttribute(
				'href',
				'/challenges'
			);
		});
	});
}
