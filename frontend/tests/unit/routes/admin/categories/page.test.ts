import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderWithProviders } from '../../../render';
import { authState } from '$lib/stores/auth';
import Page from '../../../../../src/routes/admin/categories/+page.svelte';
import { createCategory, deleteCategory, getCategories, updateCategory } from '$lib/categories';

vi.mock('svelte-sonner', () => ({
	toast: {
		success: vi.fn(),
		error: vi.fn()
	}
}));

vi.mock('$lib/categories', () => ({
	createCategory: vi.fn(),
	deleteCategory: vi.fn(),
	getCategories: vi.fn(),
	updateCategory: vi.fn()
}));

describe('Admin Categories Page', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		authState.user = { role: 'Author' };
		vi.mocked(getCategories).mockResolvedValue(['Web', 'Crypto']);
		vi.mocked(createCategory).mockResolvedValue(undefined);
		vi.mocked(deleteCategory).mockResolvedValue(undefined);
		vi.mocked(updateCategory).mockResolvedValue(undefined);
	});

	afterEach(() => {
		authState.user = null;
	});

	it('renders category names returned by the backend', async () => {
		renderWithProviders(Page);

		await waitFor(() => {
			expect(getCategories).toHaveBeenCalledTimes(1);
		});

		expect(await screen.findByText('Crypto')).toBeInTheDocument();
		expect(screen.getByText('Web')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Rename Web' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Delete Web' })).toBeInTheDocument();
	});

	it('keeps the input after a failed add and the confirmed name after a failed refresh', async () => {
		const user = userEvent.setup();
		vi.mocked(createCategory).mockRejectedValueOnce(new Error('Unavailable'));
		renderWithProviders(Page);

		const input = await screen.findByLabelText('Category name');
		const submitBtn = screen.getByRole('button', { name: /add/i });

		await user.type(input, 'Forensics');
		await user.click(submitBtn);
		expect(createCategory).toHaveBeenCalledWith('Forensics');
		expect(input).toHaveValue('Forensics');
		expect(getCategories).toHaveBeenCalledTimes(1);

		vi.mocked(getCategories).mockRejectedValueOnce(new Error('Refresh failed'));
		await user.click(submitBtn);
		expect(await screen.findByRole('alert')).toHaveTextContent('Refresh failed');
		expect(input).toHaveValue('');
		expect(screen.getByText('Forensics')).toBeVisible();
		expect(screen.getByText('3 categories')).toBeVisible();
	});

	it('renders empty state when no categories exist', async () => {
		vi.mocked(getCategories).mockResolvedValue([]);
		renderWithProviders(Page);

		expect(await screen.findByText('No categories found.')).toBeInTheDocument();
	});

	it('checks the trimmed name by Unicode code point before creating a category', async () => {
		const user = userEvent.setup();
		renderWithProviders(Page);
		await screen.findByText('Web');
		const input = screen.getByLabelText('Category name');
		const submit = screen.getByRole('button', { name: 'Add' });
		const name = '🧩'.repeat(32);
		await user.click(input);
		await user.paste(name + 'X');
		expect(input).toHaveAccessibleDescription(/32 characters/);
		expect(submit).toBeDisabled();
		await user.keyboard('{Enter}');
		expect(createCategory).not.toHaveBeenCalled();
		await user.keyboard('{Backspace} ');
		expect(submit).toBeEnabled();
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
		await user.click(submit);
		expect(createCategory).toHaveBeenCalledWith(name);
	});

	it('requires an actual change before renaming a category and trims the submitted name', async () => {
		const user = userEvent.setup();
		renderWithProviders(Page);
		await user.click(await screen.findByRole('button', { name: 'Rename Web' }));
		const input = await screen.findByLabelText('New category name');
		const submit = screen.getByRole('button', { name: 'Rename' });
		expect(input).toHaveValue('Web');
		expect(submit).toBeDisabled();
		await user.type(input, '  {Enter}');
		expect(submit).toBeDisabled();
		await user.clear(input);
		await user.type(input, '  {Enter}');
		expect(submit).toBeDisabled();
		await user.clear(input);
		await user.paste('x'.repeat(33));
		expect(input).toHaveAccessibleDescription(/32 characters/);
		expect(submit).toBeDisabled();
		await user.keyboard('{Enter}');
		expect(updateCategory).not.toHaveBeenCalled();
		await user.clear(input);
		await user.type(input, '  Misc  ');
		vi.mocked(getCategories).mockResolvedValueOnce(['Misc', 'Crypto']);
		await user.click(submit);
		expect(updateCategory).toHaveBeenCalledWith('Web', 'Misc');
		expect(await screen.findByText('Misc')).toBeVisible();
		await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'));
	});

	it('keeps the correct delete target through a failure and removes it even when refresh fails', async () => {
		const user = userEvent.setup();
		vi.mocked(deleteCategory).mockRejectedValueOnce(new Error('Unavailable'));
		renderWithProviders(Page);
		await user.click(await screen.findByRole('button', { name: 'Delete Web' }));
		const confirm = await screen.findByRole('button', { name: 'Delete category' });
		await user.click(confirm);
		expect(screen.getByRole('dialog')).toHaveTextContent('Web');
		expect(deleteCategory).toHaveBeenCalledWith('Web');
		vi.mocked(getCategories).mockRejectedValueOnce(new Error('Refresh failed'));
		await user.click(confirm);
		expect(await screen.findByRole('alert')).toHaveTextContent('Refresh failed');
		expect(screen.queryByRole('button', { name: 'Delete Web' })).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Delete Crypto' })).toBeEnabled();
		await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'));
	});
});
