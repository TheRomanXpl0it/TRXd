import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderWithProviders } from '../../../../render';
import Page from '../../../../../../src/routes/admin/challenges/create/+page.svelte';
import {
	createChallenge,
	getChallenges,
	updateChallenge,
	uploadAttachments
} from '$lib/challenges';
import { createFlags } from '$lib/flags';
import { getCategories } from '$lib/categories';
import { goto } from '$app/navigation';

vi.mock('svelte-sonner', () => ({
	toast: {
		success: vi.fn(),
		error: vi.fn()
	}
}));

vi.mock('$app/navigation', () => ({
	beforeNavigate: vi.fn(),
	goto: vi.fn()
}));

vi.mock('$lib/challenges', () => ({
	createChallenge: vi.fn(),
	getChallenges: vi.fn(),
	updateChallenge: vi.fn(),
	uploadAttachments: vi.fn()
}));

vi.mock('$lib/flags', () => ({
	createFlags: vi.fn()
}));

vi.mock('$lib/categories', () => ({
	getCategories: vi.fn()
}));

vi.mock('$lib/components/MonacoEditor.svelte', () => ({
	default: {
		name: 'MonacoEditor',
		render: () => ({
			html: '<div data-testid="monaco-editor"></div>',
			css: { code: '', map: null },
			head: ''
		})
	}
}));

describe('Admin Challenge Create Page', () => {
	beforeEach(() => {
		vi.resetAllMocks();
		vi.mocked(getCategories).mockResolvedValue(['Web']);
		vi.mocked(createChallenge).mockResolvedValue(undefined);
		vi.mocked(getChallenges).mockResolvedValue([{ id: 42, name: 'Container Test' }] as any);
		vi.mocked(updateChallenge).mockResolvedValue(undefined as any);
		vi.mocked(createFlags).mockResolvedValue(undefined as any);
		vi.mocked(uploadAttachments).mockResolvedValue(undefined as any);
	});

	it('keeps the draft and retries only missing work after a partial create', async () => {
		const user = userEvent.setup();
		vi.mocked(getCategories).mockRejectedValueOnce(new Error('Unavailable'));
		vi.mocked(createChallenge).mockResolvedValueOnce({ id: 42 });
		vi.mocked(updateChallenge).mockRejectedValueOnce(new Error('Failed to finish'));
		renderWithProviders(Page);
		expect(await screen.findByRole('alert')).toHaveTextContent('Unavailable');
		await user.click(screen.getByRole('button', { name: 'Retry loading categories' }));
		expect(screen.queryByText('Unavailable')).toBeNull();
		await user.type(screen.getByLabelText(/challenge name/i), 'Paper Planes');
		await fireEvent.keyDown(screen.getByLabelText('Category'), { key: 'ArrowDown' });
		await fireEvent.pointerUp(await screen.findByRole('option', { name: 'Web' }));
		await user.click(screen.getByRole('button', { name: 'Create challenge' }));
		expect(getCategories).toHaveBeenCalledTimes(2);
		expect(createChallenge).toHaveBeenCalledTimes(1);
		expect(getChallenges).not.toHaveBeenCalled();
		expect(goto).not.toHaveBeenCalled();
		expect(screen.getByLabelText(/challenge name/i)).toHaveValue('Paper Planes');
		await user.click(screen.getByRole('button', { name: 'Retry save' }));
		expect(createChallenge).toHaveBeenCalledTimes(1);
		expect(updateChallenge).toHaveBeenLastCalledWith(expect.objectContaining({ chall_id: 42 }));
		expect(goto).toHaveBeenCalledWith('/admin/challenges');
	});

	it('clears a port saved before a flag failed without repeating a successful update', async () => {
		const user = userEvent.setup();
		vi.mocked(createChallenge).mockResolvedValueOnce({ id: 42 });
		vi.mocked(createFlags)
			.mockRejectedValueOnce(new Error('Unavailable'))
			.mockRejectedValueOnce(new Error('Unavailable'));
		renderWithProviders(Page);
		await user.type(screen.getByLabelText(/challenge name/i), 'Paper Planes');
		await fireEvent.keyDown(screen.getByLabelText('Category'), { key: 'ArrowDown' });
		await fireEvent.pointerUp(await screen.findByRole('option', { name: 'Web' }));
		await user.click(screen.getByRole('button', { name: 'Flags' }));
		await fireEvent.input(screen.getByLabelText('Flag 1'), {
			target: { value: crypto.randomUUID() }
		});
		await user.click(screen.getByRole('button', { name: 'Deployment' }));
		await user.type(screen.getByLabelText('Port'), '3000');
		await user.click(screen.getByRole('button', { name: 'Create challenge' }));
		expect(updateChallenge).toHaveBeenLastCalledWith(expect.objectContaining({ port: 3000 }));
		await user.click(screen.getByRole('button', { name: 'Retry save' }));
		expect(updateChallenge).toHaveBeenCalledTimes(1);
		await user.clear(screen.getByLabelText('Port'));
		await user.click(screen.getByRole('button', { name: 'Retry save' }));
		expect(createChallenge).toHaveBeenCalledTimes(1);
		expect(updateChallenge).toHaveBeenCalledTimes(2);
		expect(updateChallenge).toHaveBeenLastCalledWith(
			expect.objectContaining({ chall_id: 42, port: 0 })
		);
		expect(goto).toHaveBeenCalledWith('/admin/challenges');
	});

	it('retries the ID lookup using the original name even after a rename', async () => {
		const user = userEvent.setup();
		vi.mocked(getChallenges).mockRejectedValueOnce(new Error('Unavailable'));
		renderWithProviders(Page);
		const name = screen.getByLabelText(/challenge name/i);
		await user.type(name, 'Container Test');
		await fireEvent.keyDown(screen.getByLabelText('Category'), { key: 'ArrowDown' });
		await fireEvent.pointerUp(await screen.findByRole('option', { name: 'Web' }));
		await user.click(screen.getByRole('button', { name: 'Create challenge' }));
		await user.type(name, ' revised');
		await user.click(screen.getByRole('button', { name: 'Retry save' }));
		expect(createChallenge).toHaveBeenCalledTimes(1);
		expect(getChallenges).toHaveBeenCalledTimes(2);
		expect(updateChallenge).toHaveBeenCalledWith(
			expect.objectContaining({ chall_id: 42, name: 'Container Test revised' })
		);
		expect(goto).toHaveBeenCalledWith('/admin/challenges');
	});

	it('submits a hash domain for a static challenge without instance controls', async () => {
		const user = userEvent.setup();
		vi.mocked(createChallenge).mockResolvedValueOnce({ id: 42 });
		renderWithProviders(Page);
		await user.type(screen.getByLabelText(/challenge name/i), 'Paper Planes');
		await fireEvent.keyDown(screen.getByLabelText('Category'), { key: 'ArrowDown' });
		await fireEvent.pointerUp(await screen.findByRole('option', { name: 'Web' }));
		await user.click(screen.getByRole('button', { name: 'Deployment' }));
		expect(screen.queryByRole('checkbox', { name: 'Renewable' })).not.toBeInTheDocument();
		await user.click(screen.getByRole('checkbox', { name: 'Hash domain' }));
		await user.type(screen.getByLabelText(/connecting host/i), 'planes.example');
		await user.click(screen.getByRole('button', { name: 'Create challenge' }));
		expect(updateChallenge).toHaveBeenCalledWith(
			expect.objectContaining({
				chall_id: 42,
				instance_type: 'Static',
				host: 'planes.example',
				hash_domain: true,
				conn_type: 'TCP'
			})
		);
	});

	it('submits connection settings for container challenges', async () => {
		const user = userEvent.setup();

		renderWithProviders(Page);

		await waitFor(() => {
			expect(getCategories).toHaveBeenCalledTimes(1);
		});

		await user.type(screen.getByLabelText(/challenge name/i), 'Container Test');

		const categorySelect = screen.getByLabelText('Category');
		const instanceTypeSelect = screen.getByLabelText('Instance type');

		expect(categorySelect).toHaveClass('rounded-lg');
		await fireEvent.keyDown(categorySelect, { key: 'ArrowDown' });
		await fireEvent.pointerUp(await screen.findByRole('option', { name: 'Web' }));

		await user.click(instanceTypeSelect);
		await user.click(await screen.findByText('Container'));

		await user.click(screen.getByRole('button', { name: /deployment/i }));

		const cpu = screen.getByLabelText('Max CPU');
		await user.type(cpu, '-1');
		await user.click(screen.getByRole('button', { name: 'Create challenge' }));
		expect(createChallenge).not.toHaveBeenCalled();
		expect(cpu).toHaveFocus();
		await user.clear(cpu);
		await user.type(
			screen.getByLabelText(/docker image name/i),
			'registry.example.com/chall:latest'
		);
		await user.type(screen.getByLabelText(/connecting host/i), 'container.trxd.cc');
		await user.type(screen.getByLabelText(/^port$/i), '31337');

		const connTypeSelect = screen.getByLabelText('Connection type');
		await user.click(connTypeSelect);
		const tcpOptions = await screen.findAllByText('TCP');
		await user.click(tcpOptions[tcpOptions.length - 1]);

		await user.click(screen.getByRole('button', { name: /^create challenge$/i }));

		await waitFor(() => {
			expect(createChallenge).toHaveBeenCalledExactlyOnceWith('Container Test', 'Web', 500);
			expect(updateChallenge).toHaveBeenCalledWith(
				expect.objectContaining({
					chall_id: 42,
					instance_type: 'Container',
					score_type: 'Dynamic',
					max_cpu: '0',
					envs: {},
					image: 'registry.example.com/chall:latest',
					host: 'container.trxd.cc',
					port: 31337,
					conn_type: 'TCP'
				})
			);
			expect(goto).toHaveBeenCalledWith('/admin/challenges');
		});
	}, 15000);

	it('focuses invalid metadata from another panel before creating and sends unique lists', async () => {
		const user = userEvent.setup();
		renderWithProviders(Page);
		await user.type(screen.getByLabelText(/challenge name/i), 'Container Test');
		await fireEvent.keyDown(screen.getByLabelText('Category'), { key: 'ArrowDown' });
		await fireEvent.pointerUp(await screen.findByRole('option', { name: 'Web' }));

		const longTag = 'a'.repeat(33);
		await user.type(screen.getByLabelText(/authors \(/i), 'Luna, Kai, Luna ');
		await user.type(screen.getByLabelText('Tags'), 'intro,intro{Enter}');
		await user.type(
			screen.getByLabelText('Author-only tags'),
			'review,review,' + longTag + '{Enter}'
		);
		await user.click(screen.getByRole('button', { name: 'Flags' }));
		await user.click(screen.getByRole('button', { name: /^create challenge$/i }));
		expect(createChallenge).not.toHaveBeenCalled();
		const tags = screen.getByLabelText('Author-only tags');
		expect(tags).toHaveFocus();
		expect(tags).toHaveAccessibleDescription('Use at most 32 characters per tag.');
		await user.click(screen.getByRole('button', { name: 'Remove ' + longTag }));
		expect(tags).toHaveAttribute('aria-invalid', 'false');
		await user.click(screen.getByRole('button', { name: /^create challenge$/i }));

		await waitFor(() =>
			expect(updateChallenge).toHaveBeenCalledWith(
				expect.objectContaining({
					chall_id: 42,
					authors: ['Luna', 'Kai'],
					author_tags: ['review'],
					tags: ['intro']
				})
			)
		);
	});
});
