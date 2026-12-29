import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../render';
import Page from '../../../../../../src/routes/admin/challenges/[id]/edit/+page.svelte';
import { getCategories } from '$lib/categories';
import { deleteAttachments, updateChallenge, uploadAttachments } from '$lib/challenges';
import { createFlags, deleteFlags, updateFlag } from '$lib/flags';
import { beforeNavigate, goto } from '$app/navigation';

vi.mock('$app/navigation', () => ({
	beforeNavigate: vi.fn(),
	goto: vi.fn()
}));

vi.mock('$app/stores', async () => {
	const { readable } = await import('svelte/store');
	return { page: readable({ params: { id: '42' } }) };
});

vi.mock('svelte-sonner', () => ({
	toast: { success: vi.fn(), error: vi.fn() }
}));

vi.mock('$lib/challenges', () => ({
	updateChallenge: vi.fn(),
	uploadAttachments: vi.fn(),
	deleteAttachments: vi.fn()
}));

vi.mock('$lib/flags', () => ({
	createFlags: vi.fn(),
	deleteFlags: vi.fn(),
	updateFlag: vi.fn()
}));

vi.mock('$lib/categories', () => ({
	getCategories: vi.fn()
}));

describe('Admin Challenge Edit Page', () => {
	const base = {
		id: 42,
		name: 'Paper Planes',
		category: 'Web',
		description: '',
		tags: [],
		authors: [],
		points: 500,
		score_type: 'Static',
		instance: false
	};

	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(getCategories).mockResolvedValue(['Web']);
	});

	it('preserves zero points when editing and warns only about unsaved changes', async () => {
		const user = userEvent.setup();
		renderWithProviders(Page, { data: { challenge: { ...base, max_points: 0 } } });
		const guard = vi.mocked(beforeNavigate).mock.calls[0][0];
		const cancel = vi.fn();
		const navigation = {
			cancel,
			from: null,
			to: null,
			willUnload: false,
			complete: Promise.resolve()
		};
		const prompt = vi.spyOn(window, 'confirm').mockReturnValue(false);
		try {
			guard({ ...navigation, type: 'goto' });
			expect(prompt).not.toHaveBeenCalled();
			expect(screen.getByLabelText(/initial points/i)).toHaveValue(0);
			await user.type(screen.getByLabelText(/challenge name/i), ' updated');
			guard({ ...navigation, type: 'goto' });
			guard({ ...navigation, type: 'leave', willUnload: true });
			expect(cancel).toHaveBeenCalledTimes(2);
			expect(prompt).toHaveBeenCalledTimes(1);
			await user.click(screen.getByRole('button', { name: 'Update challenge' }));
			expect(updateChallenge).toHaveBeenCalledWith(expect.objectContaining({ max_points: 0 }));
			guard({ ...navigation, type: 'goto' });
			expect(cancel).toHaveBeenCalledTimes(2);
		} finally {
			prompt.mockRestore();
		}
	});

	it('blocks duplicate flags and retries only the failed flag in a batch', async () => {
		const user = userEvent.setup();
		const first = crypto.randomUUID();
		const second = crypto.randomUUID();
		vi.mocked(createFlags)
			.mockResolvedValueOnce([])
			.mockRejectedValueOnce(new Error('Unavailable'));
		renderWithProviders(Page, { data: { challenge: base } });
		await user.click(screen.getByRole('button', { name: 'Flags' }));
		await user.type(screen.getByLabelText('Flag 1'), first);
		await user.click(screen.getByRole('button', { name: 'Add flag' }));
		const duplicate = screen.getByLabelText('Flag 2');
		await user.type(duplicate, first + ' ');
		const save = screen.getByRole('button', { name: 'Update challenge' });
		await user.click(save);
		expect(duplicate).toHaveFocus();
		expect(updateChallenge).not.toHaveBeenCalled();
		await user.clear(duplicate);
		await user.type(duplicate, second);
		await user.click(save);
		expect(goto).not.toHaveBeenCalled();
		await user.click(save);
		expect(updateChallenge).toHaveBeenCalledTimes(1);
		expect(vi.mocked(createFlags).mock.calls.map(([flags]) => flags[0].flag)).toEqual([
			first,
			second,
			second
		]);
		expect(goto).toHaveBeenCalledWith('/admin/challenges');
	});

	it('retries only failed flag edits and defers deletions until the edits succeed', async () => {
		const user = userEvent.setup();
		const flags = Array.from({ length: 3 }, () => ({ flag: crypto.randomUUID(), regex: false }));
		const renamed = { flag: crypto.randomUUID(), regex: true };
		const toggled = { ...flags[2], regex: true };
		vi.mocked(updateFlag)
			.mockResolvedValueOnce(undefined)
			.mockRejectedValueOnce(new Error('Unavailable'));
		renderWithProviders(Page, { data: { challenge: { ...base, flags } } });
		await user.click(screen.getByRole('button', { name: 'Flags' }));
		await user.click(screen.getByRole('button', { name: 'Remove flag 1' }));
		await user.clear(screen.getByLabelText('Flag 1'));
		await user.type(screen.getByLabelText('Flag 1'), renamed.flag);
		await user.click(screen.getByRole('checkbox', { name: /Regex for flag 1/ }));
		await user.click(screen.getByRole('checkbox', { name: /Regex for flag 2/ }));
		const submit = screen.getByRole('button', { name: 'Update challenge' });
		await user.click(submit);
		expect(updateFlag).toHaveBeenNthCalledWith(1, flags[1], renamed, 42);
		expect(updateFlag).toHaveBeenNthCalledWith(2, flags[2], toggled, 42);
		expect(deleteFlags).not.toHaveBeenCalled();
		expect(goto).not.toHaveBeenCalled();
		await user.click(submit);
		expect(updateFlag).toHaveBeenCalledTimes(3);
		expect(updateFlag).toHaveBeenLastCalledWith(flags[2], toggled, 42);
		expect(deleteFlags).toHaveBeenCalledWith([flags[0]], 42);
		expect(createFlags).not.toHaveBeenCalled();
		expect(goto).toHaveBeenCalledWith('/admin/challenges');
	});

	it('keeps unsaved metadata when removing an existing attachment after confirmation', async () => {
		const user = userEvent.setup();
		renderWithProviders(Page, {
			data: { challenge: { ...base, attachments: ['/files/notes.txt'] } }
		});
		await user.type(screen.getByLabelText(/challenge name/i), ' revised');
		await user.click(screen.getByRole('button', { name: 'Attachments' }));
		await user.click(screen.getByRole('button', { name: 'Delete attachment notes.txt' }));
		expect(await screen.findByRole('dialog')).toHaveTextContent('notes.txt');
		expect(deleteAttachments).not.toHaveBeenCalled();
		await user.click(screen.getByRole('button', { name: 'Delete attachment' }));
		expect(deleteAttachments).toHaveBeenCalledWith(42, ['notes.txt']);
		expect(updateChallenge).not.toHaveBeenCalled();
		await waitFor(() => expect(document.body.style.pointerEvents).not.toBe('none'));
		expect(screen.queryByText('notes.txt')).not.toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Metadata' }));
		expect(screen.getByLabelText(/challenge name/i)).toHaveValue('Paper Planes revised');
		expect(getCategories).toHaveBeenCalledTimes(1);
	});

	it('skips repeated attachment names while keeping valid files with identical content', async () => {
		const user = userEvent.setup();
		renderWithProviders(Page, {
			data: { challenge: { ...base, attachments: ['/files/notes.txt'] } }
		});
		await user.click(screen.getByRole('button', { name: 'Attachments' }));
		const input = screen.getByLabelText('Upload attachments');
		const drop = screen.getByRole('button', { name: /Drop files here/ });
		const first = new File(['notes'], 'first.txt');
		await user.upload(input, first);
		await fireEvent.drop(drop, {
			dataTransfer: {
				files: [
					new File(['new'], 'notes.txt'),
					new File(['new'], 'first.txt'),
					new File(['notes'], 'second.txt'),
					new File(['new'], 'second.txt')
				]
			}
		});
		const alert = screen.getByRole('alert');
		for (const name of ['notes.txt', 'first.txt', 'second.txt']) {
			expect(alert).toHaveTextContent(name);
		}
		expect(drop).toHaveAccessibleDescription(/already uses that name/);
		expect(screen.getByText('Selected files (2)')).toBeVisible();
		await user.click(screen.getByRole('button', { name: 'Update challenge' }));
		const files = vi.mocked(uploadAttachments).mock.calls[0][0].getAll('attachments') as File[];
		expect(files.map((file) => file.name)).toEqual(['first.txt', 'second.txt']);
		expect(deleteAttachments).not.toHaveBeenCalled();
	});

	it('counts Unicode characters in attachment names and allows reselecting a removed file', async () => {
		const user = userEvent.setup();
		renderWithProviders(Page, { data: { challenge: base } });
		await user.click(screen.getByRole('button', { name: 'Attachments' }));
		const input = screen.getByLabelText('Upload attachments') as HTMLInputElement;
		const name = '🌙'.repeat(124) + '.txt';
		const file = new File(['notes'], name);
		await user.upload(input, [file, new File(['extra'], 'x' + name)]);
		expect(input.value).toBe('');
		expect(screen.getByRole('alert')).toHaveTextContent('128 characters or fewer');
		expect(screen.getByText('Selected files (1)')).toBeVisible();
		await user.click(screen.getByRole('button', { name: 'Remove ' + name }));
		await user.upload(input, file);
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
		expect(screen.getByText('Selected files (1)')).toBeVisible();
	});

	it('retries an attachment upload without resubmitting successful flag changes', async () => {
		const user = userEvent.setup();
		const flag = crypto.randomUUID();
		vi.mocked(uploadAttachments)
			.mockRejectedValueOnce(new Error('Upload failed'))
			.mockResolvedValueOnce(undefined);
		renderWithProviders(Page, {
			data: { challenge: { ...base, flags: [{ flag, regex: false }] } }
		});
		await user.click(screen.getByRole('button', { name: 'Flags' }));
		await user.click(screen.getByRole('checkbox', { name: /Regex/ }));
		await user.click(screen.getByRole('button', { name: 'Attachments' }));
		const attachment = new File(['notes'], 'notes.txt', { type: 'text/plain' });
		await user.upload(screen.getByLabelText('Upload attachments'), attachment);
		const submit = screen.getByRole('button', { name: 'Update challenge' });
		await user.click(submit);
		expect(updateFlag).toHaveBeenCalledWith({ flag, regex: false }, { flag, regex: true }, 42);
		expect(goto).not.toHaveBeenCalled();
		expect(screen.getByText('notes.txt')).toBeVisible();
		await user.click(submit);
		expect(uploadAttachments).toHaveBeenCalledTimes(2);
		const data = vi.mocked(uploadAttachments).mock.calls[1][0];
		expect(data.get('chall_id')).toBe('42');
		expect(data.get('attachments')).toHaveProperty('name', 'notes.txt');
		expect(updateFlag).toHaveBeenCalledTimes(1);
		expect(deleteFlags).not.toHaveBeenCalled();
		expect(createFlags).not.toHaveBeenCalled();
		expect(goto).toHaveBeenCalledWith('/admin/challenges');
	});

	it('opens the flag review link on the Flags tab', async () => {
		const previous = window.location.href;
		try {
			history.replaceState(null, '', '/admin/challenges/42/edit#flags');
			renderWithProviders(Page, { data: { challenge: base } });
			expect(await screen.findByLabelText('Flag 1')).toBeVisible();
		} finally {
			history.replaceState(null, '', previous);
		}
	});

	it('loads deployment fields and preserves inherited limits on unrelated edits', async () => {
		const user = userEvent.setup();
		const challenge = {
			id: 42,
			name: 'Flat Config',
			category: 'Web',
			description: '',
			instance_type: 'Container',
			score_type: 'Static',
			points: 500,
			max_points: 500,
			tags: [],
			authors: [],
			instance: false,
			conn_type: 'TCP',
			image: 'registry.example/challenge:latest',
			lifetime: 2400,
			renewable: true,
			hash_domain: true,
			envs: { FLAG_PATH: '/flag' },
			max_memory: 768,
			max_cpu: '1.5'
		};

		renderWithProviders(Page, { props: { data: { challenge } } });
		await waitFor(() => expect(getCategories).toHaveBeenCalled());
		await user.click(screen.getByRole('button', { name: /deployment/i }));

		expect(screen.getByLabelText(/Docker Image Name/i)).toHaveValue(
			'registry.example/challenge:latest'
		);
		expect(screen.getByLabelText(/Max CPU/i)).toHaveValue('1.5');
		expect(screen.getByLabelText(/Max RAM/i)).toHaveValue(768);
		expect(screen.getByLabelText(/Lifetime/i)).toHaveValue(2400);
		expect(screen.getByRole('checkbox', { name: /hash domain/i })).toBeChecked();
		expect(screen.getByRole('checkbox', { name: 'Renewable' })).toBeChecked();
		expect(screen.getByPlaceholderText('KEY')).toHaveValue('FLAG_PATH');
		expect(screen.getByPlaceholderText('VALUE')).toHaveValue('/flag');
		expect(screen.getByText('TCP')).toBeInTheDocument();
		await user.clear(screen.getByLabelText('Max CPU'));
		await user.click(screen.getByRole('button', { name: 'Update challenge' }));
		const [update] = vi.mocked(updateChallenge).mock.calls[0];
		expect(update).toMatchObject({ envs: { FLAG_PATH: '/flag' }, max_cpu: '0' });
		expect(update).not.toHaveProperty('max_memory');
		expect(update).not.toHaveProperty('lifetime');
	});

	it.each([false, true])(
		'preserves or clears author tags independently of public tags (clear: %s)',
		async (clearTags) => {
			const user = userEvent.setup();
			const challenge = {
				id: 42,
				name: 'Web Challenge',
				category: 'Web',
				description: '',
				score_type: 'Static',
				points: 500,
				instance: false,
				tags: ['web'],
				author_tags: ['review'],
				authors: []
			};
			renderWithProviders(Page, { data: { challenge } });

			expect(await screen.findByText('review')).toBeInTheDocument();
			if (clearTags) await user.click(screen.getByRole('button', { name: 'Remove review' }));
			await user.click(screen.getByRole('button', { name: /update challenge/i }));

			await waitFor(() => {
				expect(updateChallenge).toHaveBeenCalledWith(
					expect.objectContaining({
						chall_id: 42,
						tags: ['web'],
						author_tags: clearTags ? [] : ['review']
					})
				);
				expect(goto).toHaveBeenCalledWith('/admin/challenges');
			});
		}
	);
});
