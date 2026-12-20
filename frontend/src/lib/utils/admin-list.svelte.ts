type PageResult<T> = { rows: T[]; total?: number };

export class AdminListState<T> {
	rows = $state.raw<T[]>([]);
	total = $state(0);
	page = $state(1);
	loading = $state(true);
	error = $state('');
	updated = $state<Date | null>(null);
	private request = 0;
	private requestedPage = 1;

	constructor(
		private fetchPage: (page: number, perPage: number) => Promise<PageResult<T>>,
		readonly perPage = 0
	) {}

	async load(page = this.page): Promise<void> {
		const request = ++this.request;
		this.requestedPage = page;
		this.loading = true;
		this.error = '';
		try {
			const { rows, total = rows.length } = await this.fetchPage(page, this.perPage);
			if (request !== this.request) return;

			// A deletion can remove the last page while it is being viewed.
			const last = this.perPage ? Math.max(1, Math.ceil(total / this.perPage)) : 1;
			if (page > last) return this.load(last);

			this.rows = rows;
			this.total = total;
			this.page = page;
			this.updated = new Date();
		} catch (error) {
			if (request !== this.request) return;
			this.error = error instanceof Error && error.message ? error.message : 'Please try again.';
		} finally {
			if (request === this.request) this.loading = false;
		}
	}

	retry() {
		return this.load(this.requestedPage);
	}

	// A failed refresh must not make a confirmed deletion actionable again.
	refreshAfterRemoval(row: T) {
		if (this.rows.includes(row)) {
			this.rows = this.rows.filter((item) => item !== row);
			this.total = Math.max(0, this.total - 1);
			if (this.perPage && !this.rows.length && this.page > 1) this.page--;
		}
		return this.load();
	}
}
