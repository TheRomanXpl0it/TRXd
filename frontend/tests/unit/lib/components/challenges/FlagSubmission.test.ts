import { submitFlag } from '$lib/challenges';
import { toast } from 'svelte-sonner';

import { get } from 'svelte/store';
import { screen, waitFor } from '@testing-library/svelte';
import { renderWithProviders } from '../../../render';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import FlagSubmission from '$lib/components/challenges/FlagSubmission.svelte';
import { siteContent } from '$lib/site-content';

// Mock the submitFlag API
vi.mock('$lib/challenges', () => ({
	submitFlag: vi.fn()
}));

// Mock svelte-sonner toast
vi.mock('svelte-sonner', () => ({
	toast: {
		success: vi.fn(),
		error: vi.fn()
	}
}));

describe('FlagSubmission Component - User Workflow', () => {
	const initialSiteContent = get(siteContent);
	const challengeId = 42;
	const testFlag = 'TRX{deterministic_test_flag_123}';

	beforeEach(() => {
		vi.clearAllMocks();
	});

	afterEach(() => {
		siteContent.set(initialSiteContent);
	});

	it('keeps a draft on refresh and clears it on a challenge change', async () => {
		const user = userEvent.setup();
		const { rerender } = renderWithProviders(FlagSubmission, { challenge: { id: challengeId } });
		const input = screen.getByLabelText('Enter flag');
		await user.click(input);
		await user.paste(testFlag);
		await rerender({ challenge: { id: challengeId, solves: 1 } });
		expect(input).toHaveValue(testFlag);
		await rerender({ challenge: { id: challengeId + 1 } });
		expect(input).toHaveValue('');
	});

	it('allows a retry after a failed request without retyping the draft', async () => {
		const user = userEvent.setup();
		const submit = vi.mocked(submitFlag);
		submit.mockRejectedValueOnce(new Error('Connection interrupted'));
		submit.mockResolvedValueOnce({ status: 'Correct' });
		renderWithProviders(FlagSubmission, { challenge: { id: challengeId } });
		const input = screen.getByLabelText('Enter flag');
		await user.click(input);
		await user.paste(testFlag);
		const button = screen.getByRole('button', { name: 'Submit flag' });
		await user.click(button);
		expect(input).toHaveAccessibleDescription('Connection interrupted');
		expect(input).toHaveValue(testFlag);
		await user.click(button);
		expect(await screen.findByText('Challenge solved!')).toBeInTheDocument();
		expect(submit).toHaveBeenCalledTimes(2);
	});

	it('attributes a delayed success to the submitted challenge only', async () => {
		const user = userEvent.setup();
		let resolve!: (response: { status: string }) => void;
		vi.mocked(submitFlag).mockReturnValueOnce(new Promise((done) => (resolve = done)));
		const onSolved = vi.fn();
		const { rerender } = renderWithProviders(FlagSubmission, {
			challenge: { id: challengeId },
			onSolved
		});
		await user.click(screen.getByLabelText('Enter flag'));
		await user.paste(testFlag);
		await user.click(screen.getByRole('button', { name: 'Submit flag' }));
		await rerender({ challenge: { id: challengeId + 1 }, onSolved });
		resolve({ status: 'Correct' });
		await waitFor(() => expect(onSolved).toHaveBeenCalledWith(challengeId));
		expect(screen.getByLabelText('Enter flag')).toHaveValue('');
		expect(screen.queryByText('Challenge solved!')).not.toBeInTheDocument();
	});

	it.each([false, true])(
		'checks flags repeatedly without recording a solve when solved is %s',
		async (solved) => {
			const user = userEvent.setup();
			const onSolved = vi.fn();
			const onRepeated = vi.fn();
			const submit = vi.mocked(submitFlag);
			submit
				.mockResolvedValueOnce({ status: 'Correct' })
				.mockResolvedValueOnce({ status: 'Wrong' });
			renderWithProviders(FlagSubmission, {
				challenge: { id: challengeId, solved },
				validationOnly: true,
				onSolved,
				onRepeated
			});
			const input = screen.getByLabelText('Enter flag');
			const check = screen.getByRole('button', { name: 'Check flag' });
			await user.click(input);
			await user.paste(testFlag);
			await user.click(check);
			expect(submit).toHaveBeenCalledWith(challengeId, testFlag);
			expect(toast.success).toHaveBeenCalledWith('Valid flag.');
			expect(input).toHaveValue(testFlag);
			expect(screen.queryByText('Challenge solved!')).not.toBeInTheDocument();

			await user.clear(input);
			await user.paste(crypto.randomUUID());
			await user.click(check);
			expect(input).toHaveAccessibleDescription('Incorrect flag');
			expect(submit).toHaveBeenCalledTimes(2);
			expect(onSolved).not.toHaveBeenCalled();
			expect(onRepeated).not.toHaveBeenCalled();
		}
	);

	it('allows user to submit a correct flag and shows success', async () => {
		const user = userEvent.setup();
		const mockSubmit = vi.mocked(submitFlag);
		const mockToast = vi.mocked(toast);
		mockSubmit.mockResolvedValueOnce({ status: 'Correct', first_blood: false });

		const onSolved = vi.fn();
		renderWithProviders(FlagSubmission, {
			props: {
				challenge: { id: challengeId, solved: false },
				onSolved
			}
		});

		const input = screen.getByLabelText(/enter flag/i) as HTMLInputElement;
		await user.click(input);
		await user.paste(testFlag);

		const submitButton = screen.getByRole('button', { name: /submit/i });
		await user.click(submitButton);

		await waitFor(() => {
			expect(mockSubmit).toHaveBeenCalledWith(challengeId, testFlag);
		});

		expect(mockToast.success).toHaveBeenCalledWith('Correct flag!');
		expect(mockToast.success).not.toHaveBeenCalledWith('First blood!');
		expect(onSolved).toHaveBeenCalled();

		await waitFor(() => {
			expect(screen.getByText(/challenge solved/i)).toBeInTheDocument();
			expect(screen.queryByLabelText(/enter flag/i)).not.toBeInTheDocument();
			expect(screen.queryByRole('button', { name: /submit/i })).not.toBeInTheDocument();
		});
	});

	it('refreshes an already solved challenge without crediting a second solve', async () => {
		const user = userEvent.setup();
		const onSolved = vi.fn();
		const onRepeated = vi.fn();
		vi.mocked(submitFlag).mockResolvedValueOnce({ status: 'Repeated' });
		renderWithProviders(FlagSubmission, { challenge: { id: challengeId }, onSolved, onRepeated });
		await user.click(screen.getByLabelText('Enter flag'));
		await user.paste(testFlag);
		await user.click(screen.getByRole('button', { name: 'Submit flag' }));
		expect(await screen.findByText(/Already solved/)).toBeVisible();
		expect(onRepeated).toHaveBeenCalledOnce();
		expect(onSolved).not.toHaveBeenCalled();
		expect(toast.success).not.toHaveBeenCalled();
	});

	it.each(['Invalid', 'Unknown'])('keeps the flag available for retry on %s', async (status) => {
		const user = userEvent.setup();
		const onSolved = vi.fn();
		vi.mocked(submitFlag).mockResolvedValueOnce({ status, first_blood: true });
		renderWithProviders(FlagSubmission, { challenge: { id: challengeId }, onSolved });
		const input = screen.getByLabelText('Enter flag');
		await user.click(input);
		await user.paste(testFlag);
		await user.click(screen.getByRole('button', { name: 'Submit flag' }));
		expect(input).toHaveValue(testFlag);
		expect(input).toHaveAccessibleDescription(/not accepted/);
		expect(onSolved).not.toHaveBeenCalled();
		expect(toast.success).not.toHaveBeenCalled();
	});

	it('shows first blood toast when challenge is first blood', async () => {
		const user = userEvent.setup();
		const mockSubmit = vi.mocked(submitFlag);
		const mockToast = vi.mocked(toast);
		mockSubmit.mockResolvedValueOnce({ status: 'Correct', first_blood: true });

		renderWithProviders(FlagSubmission, {
			props: {
				challenge: { id: challengeId, solved: false },
				onSolved: vi.fn()
			}
		});

		const input = screen.getByLabelText(/enter flag/i);
		await user.click(input);
		await user.paste(testFlag);

		await user.click(screen.getByRole('button', { name: /submit/i }));

		await waitFor(() => {
			expect(mockToast.success).toHaveBeenCalledWith('First blood!');
		});
		await waitFor(() => {
			expect(screen.getByText(/challenge solved/i)).toBeInTheDocument();
		});
	});

	it('shows error state on wrong flag and clears error when user types', async () => {
		const user = userEvent.setup();
		const mockSubmit = vi.mocked(submitFlag);
		const mockToast = vi.mocked(toast);
		mockSubmit.mockResolvedValueOnce({ status: 'Wrong' });

		renderWithProviders(FlagSubmission, {
			props: {
				challenge: { id: challengeId, solved: false },
				onSolved: vi.fn()
			}
		});

		const input = screen.getByLabelText(/enter flag/i) as HTMLInputElement;
		await user.click(input);
		await user.paste('TRX{wrong_flag}');
		await user.click(screen.getByRole('button', { name: /submit/i }));

		await waitFor(() => {
			expect(input).toHaveAttribute('aria-invalid', 'true');
			expect(mockToast.error).toHaveBeenCalledWith('Incorrect flag');
		});
		expect(screen.queryByText(/challenge solved/i)).not.toBeInTheDocument();

		// Typing should immediately clear the error
		await user.clear(input);
		await user.type(input, 'T');
		expect(input).toHaveAttribute('aria-invalid', 'false');
	});

	it('trims leading and trailing whitespace from flag before submitting', async () => {
		const user = userEvent.setup();
		const mockSubmit = vi.mocked(submitFlag);
		mockSubmit.mockResolvedValueOnce({ status: 'Correct', first_blood: false });

		renderWithProviders(FlagSubmission, {
			props: {
				challenge: { id: challengeId, solved: false },
				onSolved: vi.fn()
			}
		});

		const input = screen.getByLabelText(/enter flag/i);
		await user.click(input);
		await user.paste(`   ${testFlag}   `);

		await user.click(screen.getByRole('button', { name: /submit/i }));

		await waitFor(() => {
			expect(mockSubmit).toHaveBeenCalledWith(challengeId, testFlag);
		});
	});

	it('prevents submission when input is empty', async () => {
		const user = userEvent.setup();
		const mockSubmit = vi.mocked(submitFlag);

		renderWithProviders(FlagSubmission, {
			props: {
				challenge: { id: challengeId, solved: false },
				onSolved: vi.fn()
			}
		});

		const submitButton = screen.getByRole('button', { name: /submit/i });
		expect(submitButton).toBeDisabled();

		await user.click(submitButton);
		expect(mockSubmit).not.toHaveBeenCalled();
	});

	it('shows a locked state when submissions are closed', () => {
		const mockSubmit = vi.mocked(submitFlag);

		renderWithProviders(FlagSubmission, {
			props: {
				challenge: { id: challengeId, solved: false },
				submissionsClosed: true,
				onSolved: vi.fn()
			}
		});

		expect(screen.getByText(/flag submissions are closed/i)).toBeInTheDocument();
		expect(screen.queryByLabelText(/enter flag/i)).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /submit/i })).not.toBeInTheDocument();
		expect(mockSubmit).not.toHaveBeenCalled();
	});

	it('handles API errors gracefully', async () => {
		const user = userEvent.setup();
		const mockSubmit = vi.mocked(submitFlag);
		mockSubmit.mockRejectedValueOnce(new Error('Network error'));

		renderWithProviders(FlagSubmission, {
			props: {
				challenge: { id: challengeId, solved: false },
				onSolved: vi.fn()
			}
		});

		const input = screen.getByLabelText(/enter flag/i) as HTMLInputElement;
		await user.click(input);
		await user.paste(testFlag);
		await user.click(screen.getByRole('button', { name: /submit/i }));

		await waitFor(() => {
			expect(input).toHaveAttribute('aria-invalid', 'true');
		});
	});

	it('prevents multiple simultaneous submissions', async () => {
		const user = userEvent.setup();
		const mockSubmit = vi.mocked(submitFlag);
		mockSubmit.mockImplementationOnce(
			() =>
				new Promise((resolve) =>
					setTimeout(() => resolve({ status: 'Correct', first_blood: false }), 50)
				)
		);

		renderWithProviders(FlagSubmission, {
			props: {
				challenge: { id: challengeId, solved: false },
				onSolved: vi.fn()
			}
		});

		const input = screen.getByLabelText(/enter flag/i);
		const submitButton = screen.getByRole('button', { name: /submit/i });

		await user.click(input);
		await user.paste(testFlag);

		await Promise.all([
			user.click(submitButton),
			user.click(submitButton),
			user.click(submitButton)
		]);

		await waitFor(() => {
			expect(mockSubmit).toHaveBeenCalledTimes(1);
		});
	});

	it('displays the configured flag placeholder from siteContent', () => {
		siteContent.update((content) => ({
			...content,
			challenges: { flagPlaceholder: 'FLAG{...}' }
		}));

		renderWithProviders(FlagSubmission, {
			props: {
				challenge: { id: challengeId, solved: false },
				onSolved: vi.fn()
			}
		});

		const input = screen.getByLabelText(/enter flag/i);
		expect(input).toHaveAttribute('placeholder', 'FLAG{...}');
	});
});
