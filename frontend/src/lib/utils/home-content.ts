import type { SiteContent } from '$lib/site-content';

// Keep event settings intact so switching back from training restores the full event.
export function homeContent({ home, features }: SiteContent) {
	const trainingMode = features.trainingMode;
	if (trainingMode) {
		const defaultDestination = ['', '/', '/home', '/challenges'].includes(home.primaryCtaHref);
		const label = home.primaryCtaLabel.trim();
		return {
			trainingMode,
			facts: [],
			home: {
				...home,
				prizes: [],
				primaryCtaHref: defaultDestination ? '/challenges' : home.primaryCtaHref,
				primaryCtaLabel: !label || label === 'Play' ? 'Start practicing' : home.primaryCtaLabel
			}
		};
	}

	const facts = [
		{ title: 'Schedule', value: home.eventTimelineValue, detail: home.eventTimelineLabel },
		{ title: 'Duration', value: home.eventDurationValue, detail: home.eventDurationLabel },
		{ title: 'Format', value: home.eventFormatValue, detail: home.eventFormatLabel }
	] as const;
	return { home, trainingMode, facts: facts.filter((fact) => fact.value) };
}
