import { render, screen } from '@testing-library/svelte';
import { Bookmark, CircleCheck, Droplet, Flag, UsersRound } from '@lucide/svelte';
import CardIcon from '$lib/components/challenges/CardIcon.svelte';
import { renderWithProviders } from '../../../render';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ChallengeCard from '$lib/components/challenges/ChallengeCard.svelte';

function makeChallenge(overrides = {}) {
	return {
		id: 1,
		name: 'Test Challenge',
		points: 100,
		tags: ['web', 'crypto'],
		solved: false,
		hidden: false,
		instance: false,
		...overrides
	};
}

describe('ChallengeCard Component', () => {
	it.each([
		['bookmark', Bookmark],
		['flag', Flag],
		['circle-check', CircleCheck],
		['users-round', UsersRound],
		['droplet', Droplet]
	] as const)('matches the Lucide %s drawing and attributes', (name, Icon) => {
		const drawing = (container: HTMLElement) =>
			Array.from(container.querySelectorAll('svg, svg *'), (element) => [
				element.tagName,
				Object.fromEntries(Array.from(element.attributes, (a) => [a.name, a.value]))
			]);
		const original = render(Icon, { class: 'size-4', 'aria-hidden': 'true' });
		const card = render(CardIcon, { name, class: 'size-4' });
		expect(drawing(card.container)).toEqual(drawing(original.container));
	});

	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('announces solved status and uses the singular solve label', () => {
		renderWithProviders(ChallengeCard, {
			challenge: makeChallenge({ solved: true, solves: 1 }),
			onclick: vi.fn()
		});
		expect(
			screen.getByRole('button', { name: 'View details for Test Challenge, solved' })
		).toBeInTheDocument();
		expect(screen.getByText('1 solve')).toBeInTheDocument();
		expect(screen.queryByTitle(/First blood/)).not.toBeInTheDocument();
	});

	it.each([
		[false, 0, 'First blood available', 'none'],
		[true, 4, 'First blood earned', 'currentColor']
	] as const)('distinguishes %s first blood with %i solves', (first_blood, solves, label, fill) => {
		renderWithProviders(ChallengeCard, {
			challenge: makeChallenge({ solved: first_blood, first_blood, solves }),
			onclick: vi.fn()
		});
		expect(screen.getByTitle(label).querySelector('svg')).toHaveAttribute('fill', fill);
		expect(screen.getByRole('button')).toHaveAccessibleDescription(expect.stringContaining(label));
	});

	it('renders challenge name and points in grid view', () => {
		const challenge = makeChallenge({ name: 'Test Challenge', points: 250 });

		renderWithProviders(ChallengeCard, {
			props: { challenge, onclick: vi.fn() }
		});

		expect(screen.getByText('Test Challenge')).toBeInTheDocument();
		expect(screen.getByText('250 pts')).toBeInTheDocument();
	});

	it.each([
		[1, 'First'],
		[2, 'Second'],
		[3, 'Third']
	] as const)(
		'keeps place %i styling and solve details without the large medal',
		(place, ordinal) => {
			renderWithProviders(ChallengeCard, {
				challenge: makeChallenge({ solved: true, solves: 12, first_blood: place === 1 }),
				place,
				onclick: vi.fn()
			});
			const card = screen.getByRole('button', { name: /Test Challenge, solved/ });
			expect(card).toHaveAccessibleDescription(expect.stringContaining(ordinal + ' blood earned'));
			expect(card).toHaveClass('podium');
			expect(card).toHaveAttribute('data-place', String(place));
			expect(card.querySelector('[data-medal]')).toBeNull();
			expect(card).toHaveTextContent('12 solves');
			expect(card).toHaveTextContent('100 pts');
		}
	);

	it('ignores a cached placement when the solve has been removed', () => {
		renderWithProviders(ChallengeCard, {
			challenge: makeChallenge({ solved: false, solves: 5 }),
			place: 2,
			onclick: vi.fn()
		});
		expect(screen.getByRole('button')).not.toHaveAttribute('data-place');
		expect(screen.queryByText('Second blood')).not.toBeInTheDocument();
	});

	it('displays all tags', () => {
		const challenge = makeChallenge({ tags: ['web', 'pwn', 'forensics'] });

		renderWithProviders(ChallengeCard, {
			props: { challenge, onclick: vi.fn() }
		});

		expect(screen.getByText('web')).toBeInTheDocument();
		expect(screen.getByText('pwn')).toBeInTheDocument();
		expect(screen.getByText('forensics')).toBeInTheDocument();
	});

	it('applies solved styling when challenge is solved', () => {
		const challenge = makeChallenge({ solved: true });

		renderWithProviders(ChallengeCard, {
			props: { challenge, onclick: vi.fn() }
		});

		const button = screen.getByRole('button');
		expect(button.className).toMatch(/\bsolve-surface\b/);
		expect(button.className).not.toMatch(/bg-\[#fafafa\]/);
	});

	it('does not apply solved styling when challenge is not solved', () => {
		const challenge = makeChallenge({ solved: false });

		renderWithProviders(ChallengeCard, {
			props: { challenge, onclick: vi.fn() }
		});

		const button = screen.getByRole('button');
		expect(button.className).not.toMatch(/\bsolve-surface\b/);
	});

	it('does not show instance icon for non-instance challenges', () => {
		const challenge = makeChallenge({ instance: false });

		renderWithProviders(ChallengeCard, {
			props: { challenge, onclick: vi.fn() }
		});

		// No instance-related elements shown on card
		expect(screen.queryByText(/running/i)).not.toBeInTheDocument();
	});

	it('does not display countdown when countdown is 0', () => {
		const challenge = makeChallenge({ instance: true });

		renderWithProviders(ChallengeCard, {
			props: { challenge, countdown: 0, onclick: vi.fn() }
		});

		// Countdown=0 means no active instance → no timer text
		expect(screen.queryByText(/:\d{2}/)).not.toBeInTheDocument();
	});

	it('calls onclick handler when clicked', async () => {
		const user = userEvent.setup();
		const mockOnclick = vi.fn();
		const challenge = makeChallenge({ name: 'Clickable Challenge' });

		renderWithProviders(ChallengeCard, {
			props: { challenge, onclick: mockOnclick }
		});

		const button = screen.getByRole('button');
		await user.click(button);
		expect(mockOnclick).toHaveBeenCalledTimes(1);
	});

	it('has proper accessibility label based on challenge name', () => {
		const challenge = makeChallenge({ name: 'Test Challenge', points: 100 });

		renderWithProviders(ChallengeCard, {
			props: { challenge, onclick: vi.fn() }
		});

		expect(
			screen.getByRole('button', { name: /view details for test challenge/i })
		).toBeInTheDocument();
	});

	it('shows solves count when solves is provided', () => {
		const challenge = makeChallenge({ solves: 42 });

		renderWithProviders(ChallengeCard, {
			props: { challenge, onclick: vi.fn() }
		});

		expect(screen.getByText(/42 Solves/i)).toBeInTheDocument();
	});

	it('hides solves count when solves is undefined', () => {
		const challenge = makeChallenge({ solves: undefined });

		renderWithProviders(ChallengeCard, {
			props: { challenge, onclick: vi.fn() }
		});

		expect(screen.queryByText(/Solves/i)).not.toBeInTheDocument();
	});
});
