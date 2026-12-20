import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { screen } from '@testing-library/svelte';
import { renderWithProviders } from '../../render';

vi.hoisted(() => {
	(globalThis as { __GIT_HASH__?: string }).__GIT_HASH__ = 'test-hash';
});

import Page from '../../../../src/routes/home/+page.svelte';
import {
	normalizeSiteContent,
	siteContent,
	siteContentDefaults,
	type SiteContent
} from '$lib/site-content';
import { authState } from '$lib/stores/auth';

function cloneSiteContent(value: SiteContent): SiteContent {
	return JSON.parse(JSON.stringify(value)) as SiteContent;
}

describe('Home page', () => {
	const initialContent = cloneSiteContent(get(siteContent));

	beforeEach(() => {
		authState.user = null;
		authState.startTime = null;
		authState.endTime = null;

		siteContent.set(
			normalizeSiteContent({
				...cloneSiteContent(siteContentDefaults),
				home: {
					...cloneSiteContent(siteContentDefaults).home,
					sponsorsTitle: 'Sponsors',
					sponsors: [
						{
							name: 'Markdown Sponsor',
							url: 'https://sponsor.example',
							logo: '',
							description:
								'Primary sponsor with a [careers link](https://jobs.example) and **research** support.'
						}
					]
				}
			})
		);
	});

	afterEach(() => {
		authState.startTime = null;
		authState.endTime = null;
		siteContent.set(cloneSiteContent(initialContent));
	});

	it('keeps the title readable and sends the landing page action to the challenges', () => {
		siteContent.set(normalizeSiteContent({ home: { heroTitle: 'Campus CTF 2027' } }));
		renderWithProviders(Page);
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Campus CTF 2027');
		expect(screen.getByRole('link', { name: 'View challenges' })).toHaveAttribute(
			'href',
			'/challenges'
		);
		expect(screen.getByRole('link', { name: 'Scoreboard' })).toHaveAttribute('href', '/scoreboard');
		expect(screen.queryByRole('timer')).not.toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /discord/i })).not.toBeInTheDocument();
	});

	it('supports a custom destination, hidden clock and omitted event details', () => {
		authState.endTime = new Date(Date.now() + 60_000).toISOString();
		siteContent.set(
			normalizeSiteContent({
				features: { hideCountdown: true },
				home: {
					heroTitle: 'Open Arena',
					heroDescription: 'Play on your own schedule.',
					primaryCtaLabel: 'Register',
					primaryCtaHref: '/signUp',
					secondaryCtaLabel: '',
					eventTimelineValue: '',
					eventDurationValue: '',
					eventFormatValue: ''
				}
			})
		);
		renderWithProviders(Page);
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Open Arena');
		expect(screen.getByText('Play on your own schedule.')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Register' })).toHaveAttribute('href', '/signUp');
		expect(screen.queryByRole('timer')).not.toBeInTheDocument();
		expect(screen.queryByLabelText('Event details')).not.toBeInTheDocument();
		expect(screen.queryByRole('link', { name: 'Scoreboard' })).not.toBeInTheDocument();
	});

	it('shows configured rules, awards and descriptions only when present', async () => {
		siteContent.set(
			normalizeSiteContent({
				home: {
					rulesMarkdown: 'Only use **your own team**.',
					prizes: [{ label: 'First place', amount: 'Trophy', desc: 'For the winning team' }]
				}
			})
		);
		renderWithProviders(Page);
		expect(await screen.findByRole('heading', { name: 'Rules' })).toBeInTheDocument();
		expect(await screen.findByText('your own team')).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'First place' })).toBeInTheDocument();
		expect(screen.getByText('Trophy')).toBeInTheDocument();
		expect(screen.queryByRole('heading', { name: 'Sponsors' })).not.toBeInTheDocument();
	});

	it('renders markdown links inside sponsor descriptions', async () => {
		renderWithProviders(Page);

		expect(await screen.findByRole('link', { name: 'Markdown Sponsor' })).toHaveAttribute(
			'href',
			'https://sponsor.example'
		);
		expect(await screen.findByRole('link', { name: 'careers link' })).toHaveAttribute(
			'href',
			'https://jobs.example'
		);
		expect(screen.getByText('research')).toBeInTheDocument();
	});
});
