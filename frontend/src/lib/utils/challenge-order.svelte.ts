import { getConfigs } from '$lib/config';
import type { Challenge } from '$lib/types';

export async function getFixedChallengeOrder() {
	const configs = await getConfigs().catch(() => null);
	if (!Array.isArray(configs)) return null;
	const entry = configs.find((config) => config.key === 'chall-fixed-order');
	return entry?.value === true || entry?.value === 'true';
}

type Move = (sourceId: number, targetId: number, items: Challenge[]) => Promise<void>;

// Each list owns its drag state. Both views use the same category boundaries and
// submit keyboard and pointer moves through the same save/rollback callback.
export class ChallengeReorder {
	source = $state.raw<Challenge | null>(null);
	targetId = $state<number | null>(null);

	constructor(
		private canMove: () => boolean,
		private move: Move
	) {}

	get enabled() {
		return this.canMove();
	}

	start(event: DragEvent, challenge: Challenge) {
		if (!this.enabled) return event.preventDefault();
		this.source = challenge;
		const transfer = event.dataTransfer;
		if (!transfer) return;
		transfer.effectAllowed = 'move';
		transfer.setData('text/plain', String(challenge.id));
		const row = (event.currentTarget as HTMLElement).closest('[data-challenge-card], tr');
		if (row) transfer.setDragImage?.(row, 24, 20);
	}

	private isTarget(challenge: Challenge) {
		return (
			this.enabled &&
			this.source &&
			this.source.category === challenge.category &&
			this.source.id !== challenge.id
		);
	}

	// Listen once per category, including when a card or table row is
	// represented by its offscreen placeholder. Leaving a nested element stays inside its row.
	targets(items: Challenge[]) {
		const handle = (event: DragEvent) => {
			if (!this.source && event.type !== 'drop') return;
			const target = event.target;
			if (!(target instanceof Element)) return;
			const row = target.closest<HTMLElement>('[data-challenge-card], tr[id^="challenge-row-"]');
			if (!row) return;
			const id = Number(row.dataset.challengeCard ?? row.id.slice('challenge-row-'.length));
			if (event.type === 'dragleave') {
				if (event.relatedTarget instanceof Node && row.contains(event.relatedTarget)) return;
				if (this.targetId === id) this.targetId = null;
				return;
			}
			const challenge = items.find((item) => item.id === id);
			if (!challenge) return;
			if (event.type === 'drop') return this.drop(event, challenge, items);
			if (!this.isTarget(challenge)) return;
			event.preventDefault();
			if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
			this.targetId = id;
		};
		return { ondragover: handle, ondragleave: handle, ondrop: handle };
	}

	clear() {
		this.source = null;
		this.targetId = null;
	}

	drop(event: DragEvent, challenge: Challenge, items: Challenge[]) {
		event.preventDefault();
		const source = this.isTarget(challenge) ? this.source : null;
		this.clear();
		if (source) return this.move(source.id, challenge.id, items);
	}

	keydown(event: KeyboardEvent, challenge: Challenge, items: Challenge[]) {
		if (!this.enabled || !event.altKey || event.repeat) return;
		const direction = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
		if (!direction) return;
		event.preventDefault();
		const index = items.findIndex((item) => item.id === challenge.id);
		const target = items[index + direction];
		if (index >= 0 && target) return this.move(challenge.id, target.id, items);
	}
}
