import { writable } from 'svelte/store';
import { defaultTheme, normalizeTheme, type BrandTheme } from './branding';

// The build's public JSON remains the fallback for installations without a Studio export.
declare const __SITE_CONTENT__: unknown;
declare global {
	interface Window {
		__TRXD_CONFIG__?: unknown;
	}
}

export interface SponsorContent {
	name: string;
	url: string;
	logo: string;
	description: string;
}

export interface PrizeContent {
	amount: string;
	label: string;
	desc: string;
}

export interface SiteContent {
	theme: BrandTheme;
	brand: {
		shortName: string;
		browserTitle: string;
		footerText: string;
		logo: string;
		favicon: string;
		logoAlt: string;
		adminTitleSuffix: string;
		heroSubtitle: string;
		discordUrl: string;
	};
	home: {
		template: 'rome' | 'minimal' | 'terminal' | 'banner';
		artwork: string;
		sceneSvg: string;
		heroTitle: string;
		heroDescription: string;
		primaryCtaLabel: string;
		primaryCtaHref: string;
		secondaryCtaLabel: string;
		secondaryCtaHref: string;
		rulesTitle: string;
		rulesMarkdown: string;
		sponsorsTitle: string;
		sponsors: SponsorContent[];
		eventTimelineValue: string;
		eventTimelineLabel: string;
		eventDurationValue: string;
		eventDurationLabel: string;
		eventFormatValue: string;
		eventFormatLabel: string;
		prizes: PrizeContent[];
	};
	auth: {
		signUpDescription: string;
		supportEmail: string;
	};
	settings: {
		appearanceDescription: string;
	};
	features: {
		noLandingPage: boolean;
		hideCountdown: boolean;
		trainingMode: boolean;
	};
	challenges: {
		flagPlaceholder: string;
	};
}

const defaultSiteContent: SiteContent = {
	theme: defaultTheme,
	brand: {
		shortName: 'TRXd',
		browserTitle: 'TRXD',
		footerText: 'TRXd Platform © 2026',
		logo: '/trx.svg',
		favicon: '/favicon.ico',
		logoAlt: 'TRXD Logo',
		adminTitleSuffix: 'TRXd Admin',
		heroSubtitle: 'A CTF BY THEROMANXPL0IT',
		discordUrl: ''
	},
	home: {
		template: 'rome',
		artwork: '',
		sceneSvg: '',
		heroTitle: 'Welcome to TRXD',
		heroDescription: 'A platform for hackers and cybersecurity enthusiasts',
		primaryCtaLabel: 'Play',
		primaryCtaHref: '/home',
		secondaryCtaLabel: 'Scoreboard',
		secondaryCtaHref: '/scoreboard',
		rulesTitle: '',
		rulesMarkdown: '',
		sponsorsTitle: '',
		sponsors: [],
		eventTimelineValue: 'April 24 - 26, 2026',
		eventTimelineLabel: '19:00 UTC Start',
		eventDurationValue: '48 Hours',
		eventDurationLabel: 'Non-stop Hallucinations',
		eventFormatValue: 'Jeopardy CTF',
		eventFormatLabel: 'Multiple Skill Categories',
		prizes: []
	},
	auth: {
		signUpDescription: 'Join TRXD and start hacking',
		supportEmail: ''
	},
	settings: {
		appearanceDescription: 'Customize how TRXd looks for you.'
	},
	features: {
		noLandingPage: false,
		hideCountdown: false,
		trainingMode: false
	},
	challenges: {
		flagPlaceholder: 'TRX{...}'
	}
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback: string): string {
	return typeof value === 'string' ? value : fallback;
}

function normalizeSponsor(value: unknown): SponsorContent | null {
	if (!isRecord(value)) return null;

	const name = asString(value.name, '').trim();
	const url = asString(value.url, '');
	const logo = asString(value.logo, '');
	const description = asString(value.description, '');

	if (!name && !url && !logo && !description) return null;

	return {
		name: name || 'Sponsor',
		url,
		logo,
		description
	};
}

function normalizePrize(value: unknown): PrizeContent | null {
	if (!isRecord(value)) return null;

	const amount = asString(value.amount, '').trim();
	const label = asString(value.label, '');
	const desc = asString(value.desc, '');

	if (!amount && !label && !desc) return null;

	return {
		amount,
		label,
		desc
	};
}

function normalizeLegacyPrizes(home: Record<string, unknown>): PrizeContent[] {
	const legacyPrizes = [
		{
			amount: asString(home.prize1Amount, ''),
			label: asString(home.prize1Label, ''),
			desc: asString(home.prize1Desc, '')
		},
		{
			amount: asString(home.prize2Amount, ''),
			label: asString(home.prize2Label, ''),
			desc: asString(home.prize2Desc, '')
		},
		{
			amount: asString(home.prize3Amount, ''),
			label: asString(home.prize3Label, ''),
			desc: asString(home.prize3Desc, '')
		}
	];

	return legacyPrizes.filter((prize) => prize.amount || prize.label || prize.desc);
}

export function normalizeSiteContent(value: unknown): SiteContent {
	const source = isRecord(value) ? value : {};
	const brand = isRecord(source.brand) ? source.brand : {};
	const home = isRecord(source.home) ? source.home : {};
	const auth = isRecord(source.auth) ? source.auth : {};
	const settings = isRecord(source.settings) ? source.settings : {};
	const features = isRecord(source.features) ? source.features : {};
	const challenges = isRecord(source.challenges) ? source.challenges : {};

	const sponsors = Array.isArray(home.sponsors)
		? home.sponsors.map(normalizeSponsor).filter((item): item is SponsorContent => item !== null)
		: defaultSiteContent.home.sponsors;
	const prizes = Array.isArray(home.prizes)
		? home.prizes.map(normalizePrize).filter((item): item is PrizeContent => item !== null)
		: normalizeLegacyPrizes(home);

	return {
		theme: normalizeTheme(source.theme),
		brand: {
			shortName: asString(brand.shortName, defaultSiteContent.brand.shortName),
			browserTitle: asString(brand.browserTitle, defaultSiteContent.brand.browserTitle),
			footerText: asString(brand.footerText, defaultSiteContent.brand.footerText),
			logo: asString(brand.logo, '').trim() || defaultSiteContent.brand.logo,
			favicon: asString(brand.favicon, '').trim() || defaultSiteContent.brand.favicon,
			logoAlt: asString(brand.logoAlt, defaultSiteContent.brand.logoAlt),
			adminTitleSuffix: asString(brand.adminTitleSuffix, defaultSiteContent.brand.adminTitleSuffix),
			heroSubtitle: asString(brand.heroSubtitle, defaultSiteContent.brand.heroSubtitle),
			discordUrl: asString(brand.discordUrl, defaultSiteContent.brand.discordUrl)
		},
		home: {
			template:
				home.template === 'minimal' || home.template === 'terminal' || home.template === 'banner'
					? home.template
					: 'rome',
			artwork: asString(home.artwork, '').trim(),
			sceneSvg: asString(home.sceneSvg, '').trim(),
			heroTitle: asString(home.heroTitle, defaultSiteContent.home.heroTitle),
			heroDescription: asString(home.heroDescription, defaultSiteContent.home.heroDescription),
			primaryCtaLabel: asString(home.primaryCtaLabel, defaultSiteContent.home.primaryCtaLabel),
			primaryCtaHref: asString(home.primaryCtaHref, defaultSiteContent.home.primaryCtaHref),
			secondaryCtaLabel: asString(
				home.secondaryCtaLabel,
				defaultSiteContent.home.secondaryCtaLabel
			),
			secondaryCtaHref: asString(home.secondaryCtaHref, defaultSiteContent.home.secondaryCtaHref),
			rulesTitle: asString(home.rulesTitle, defaultSiteContent.home.rulesTitle),
			rulesMarkdown: asString(home.rulesMarkdown, defaultSiteContent.home.rulesMarkdown),
			sponsorsTitle: asString(home.sponsorsTitle, defaultSiteContent.home.sponsorsTitle),
			sponsors,
			eventTimelineValue: asString(
				home.eventTimelineValue,
				defaultSiteContent.home.eventTimelineValue
			),
			eventTimelineLabel: asString(
				home.eventTimelineLabel,
				defaultSiteContent.home.eventTimelineLabel
			),
			eventDurationValue: asString(
				home.eventDurationValue,
				defaultSiteContent.home.eventDurationValue
			),
			eventDurationLabel: asString(
				home.eventDurationLabel,
				defaultSiteContent.home.eventDurationLabel
			),
			eventFormatValue: asString(home.eventFormatValue, defaultSiteContent.home.eventFormatValue),
			eventFormatLabel: asString(home.eventFormatLabel, defaultSiteContent.home.eventFormatLabel),
			prizes
		},
		auth: {
			signUpDescription: asString(
				auth.signUpDescription,
				defaultSiteContent.auth.signUpDescription
			),
			supportEmail: asString(auth.supportEmail, '').trim()
		},
		settings: {
			appearanceDescription: asString(
				settings.appearanceDescription,
				defaultSiteContent.settings.appearanceDescription
			)
		},
		features: {
			noLandingPage: !!features.noLandingPage,
			hideCountdown: !!features.hideCountdown,
			trainingMode: features.trainingMode === true
		},
		challenges: {
			flagPlaceholder: asString(
				challenges.flagPlaceholder,
				defaultSiteContent.challenges.flagPlaceholder
			)
		}
	};
}

export function resolveSiteContent(baked: unknown, runtime: unknown): SiteContent {
	if (!isRecord(runtime)) return normalizeSiteContent(baked);
	const base = isRecord(baked) ? baked : {};
	const merged: Record<string, unknown> = {};
	for (const section of Object.keys(defaultSiteContent)) {
		const defaults = base[section];
		const overrides = runtime[section];
		merged[section] = {
			...(isRecord(defaults) ? defaults : {}),
			...(isRecord(overrides) ? overrides : {})
		};
	}
	return normalizeSiteContent(merged);
}

export const siteContent = writable<SiteContent>(
	resolveSiteContent(
		typeof __SITE_CONTENT__ === 'undefined' ? undefined : __SITE_CONTENT__,
		typeof window === 'undefined' ? undefined : window.__TRXD_CONFIG__
	)
);
export const siteContentDefaults = defaultSiteContent;
