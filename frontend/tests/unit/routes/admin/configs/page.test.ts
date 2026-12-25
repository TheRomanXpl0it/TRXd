import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { renderWithProviders as render } from '../../../render';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';
import { authState, loadUser } from '$lib/stores/auth';
import Page from '../../../../../src/routes/admin/configs/+page.svelte';

const getConfigsMock = vi.hoisted(() => vi.fn());
const updateConfigsMock = vi.hoisted(() => vi.fn());
const showSuccessMock = vi.hoisted(() => vi.fn());
const showErrorMock = vi.hoisted(() => vi.fn());

vi.mock('$lib/stores/auth', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/stores/auth')>()),
	loadUser: vi.fn()
}));

vi.mock('$lib/config', () => ({
	getConfigs: getConfigsMock,
	updateConfigs: updateConfigsMock
}));

vi.mock('$lib/utils/toast', () => ({
	showSuccess: showSuccessMock,
	showError: showErrorMock
}));

function getCalendarDay(label: string): HTMLButtonElement {
	const day = screen
		.getAllByRole('button')
		.find(
			(button) =>
				button.getAttribute('aria-pressed') !== null && button.textContent?.trim() === label
		);

	if (!day) {
		throw new Error(`Calendar day ${label} not found`);
	}

	return day as HTMLButtonElement;
}

describe('Admin configs page', () => {
	beforeEach(() => {
		authState.ready = true;
		authState.user = { role: 'Admin' };

		getConfigsMock.mockReset();
		updateConfigsMock.mockReset();
		showSuccessMock.mockReset();
		showErrorMock.mockReset();
		vi.mocked(loadUser).mockReset().mockResolvedValue(undefined);
		updateConfigsMock.mockResolvedValue({});
	});

	afterEach(() => {
		authState.ready = false;
		authState.user = null;
		vi.restoreAllMocks();
		vi.useRealTimers();
	});

	it('can restore the unlimited instance count without changing validation for other integers', async () => {
		getConfigsMock.mockResolvedValue([
			{ key: 'max-instances', name: 'Max Instances', type: 'int', value: '3' },
			{ key: 'scoreboard-top', name: 'Scoreboard size', type: 'int', value: '10' }
		]);
		render(Page);
		const limit = await screen.findByLabelText('Max Instances');
		const save = screen.getByRole('button', { name: 'Save changes' });
		expect(limit).not.toHaveAttribute('min');
		for (const value of ['', '-1.5']) {
			await fireEvent.input(limit, { target: { value } });
			expect(save).toBeDisabled();
		}
		await fireEvent.click(screen.getByRole('button', { name: 'Unlimited' }));
		expect(limit).toHaveValue(-1);
		expect(save).toBeEnabled();
		const count = screen.getByLabelText('Scoreboard size');
		await fireEvent.input(count, { target: { value: '-1' } });
		expect(save).toBeDisabled();
		await fireEvent.input(count, { target: { value: '10' } });
		await fireEvent.click(save);
		expect(updateConfigsMock).toHaveBeenCalledExactlyOnceWith({
			key: 'max-instances',
			value: '-1'
		});
	});

	it('blocks blank scoring rules and refreshes scores after a valid change', async () => {
		const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
		const decay = { key: 'chall-points-decay', name: 'Points decay', type: 'int' };
		getConfigsMock
			.mockResolvedValueOnce([{ ...decay, value: '15' }])
			.mockResolvedValueOnce([{ ...decay, value: '0' }]);
		render(Page);
		const input = await screen.findByLabelText('Points decay');
		const save = screen.getByRole('button', { name: 'Save changes' });
		await fireEvent.input(input, { target: { value: '' } });
		expect(save).toBeDisabled();
		await fireEvent.submit(screen.getByRole('form', { name: 'Configuration' }));
		expect(updateConfigsMock).not.toHaveBeenCalled();
		await fireEvent.input(input, { target: { value: '0' } });
		await fireEvent.click(save);
		await waitFor(() => expect(showSuccessMock).toHaveBeenCalledOnce());
		expect(updateConfigsMock).toHaveBeenCalledExactlyOnceWith({ key: decay.key, value: '0' });
		for (const key of [
			'challenges',
			'user',
			'users',
			'team',
			'teams',
			'scoreboard',
			'scoreboard-graph'
		]) {
			expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] });
		}
	});

	it('refreshes only the graph if the scoreboard size saves but the scoring rule fails', async () => {
		const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
		getConfigsMock.mockResolvedValue([
			{ key: 'chall-min-points', name: 'Minimum points', type: 'int', value: '50' },
			{ key: 'scoreboard-top', name: 'Scoreboard size', type: 'int', value: '10' }
		]);
		updateConfigsMock.mockRejectedValueOnce(new Error('Try later'));
		render(Page);
		await fireEvent.input(await screen.findByLabelText('Minimum points'), {
			target: { value: '20' }
		});
		await fireEvent.input(screen.getByLabelText('Scoreboard size'), { target: { value: '5' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
		expect(await screen.findByRole('alert')).toHaveTextContent('Try later');
		expect(invalidate).toHaveBeenCalledExactlyOnceWith({ queryKey: ['scoreboard-graph'] });
	});

	it('keeps configuration data out of the page until admin access is available', async () => {
		authState.ready = false;
		getConfigsMock.mockResolvedValue([]);
		render(Page);
		expect(screen.getByRole('status', { name: 'Loading configuration' })).toBeVisible();
		authState.user = { role: 'Author' };
		authState.ready = true;
		expect(await screen.findByRole('alert')).toHaveTextContent('Administrator access');
		expect(getConfigsMock).not.toHaveBeenCalled();
		authState.user = { role: 'Admin' };
		expect(await screen.findByText('No configuration entries found')).toBeVisible();
		expect(getConfigsMock).toHaveBeenCalledTimes(1);
	});

	it('retries failed loads and keeps the editor on screen if a refresh fails', async () => {
		getConfigsMock
			.mockRejectedValueOnce(new Error('Service unavailable'))
			.mockResolvedValueOnce([
				{ key: 'domain', name: 'Domain', type: 'remote', value: 'ctf.example.org' }
			])
			.mockRejectedValueOnce(new Error('Refresh failed'));
		render(Page);
		expect(await screen.findByRole('alert')).toHaveTextContent('Service unavailable');
		await fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
		const input = await screen.findByLabelText('Domain');
		await fireEvent.input(input, { target: { value: 'event.example.org' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
		expect(await screen.findByRole('alert')).toHaveTextContent('Refresh failed');
		expect(input).toHaveValue('event.example.org');
		expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
	});

	it('renders configuration groups as tabs and keeps field types per config', async () => {
		const secret = crypto.randomUUID();
		getConfigsMock.mockResolvedValue([
			{
				key: 'start-time',
				type: 'date',
				value: '',
				category: 'event',
				name: 'Start Time',
				description: 'When the event starts'
			},
			{
				key: 'jwt-secret',
				type: 'string',
				value: secret,
				category: 'security',
				name: 'JWT Secret',
				secret: true
			}
		]);

		const { container } = render(Page);

		await screen.findByText('Start Time');

		expect(screen.getByRole('button', { name: /Event/i })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: /Security/i })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: /Select date and time/i })).toBeInTheDocument();
		expect(container.querySelector('input[type="datetime-local"]')).not.toBeInTheDocument();

		await fireEvent.click(screen.getByRole('button', { name: /Security/i }));

		await screen.findByText('JWT Secret');
		expect(container.querySelector('input[type="password"]')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /Select date and time/i })).not.toBeInTheDocument();

		await fireEvent.click(screen.getByRole('button', { name: 'Show JWT Secret' }));
		expect(container.querySelector('input[type="password"]')).not.toBeInTheDocument();
		expect(container.querySelector('input[type="text"]')).toHaveValue(secret);

		await fireEvent.click(screen.getByRole('button', { name: 'Hide JWT Secret' }));
		expect(container.querySelector('input[type="password"]')).toBeInTheDocument();
	});

	it('previews mode and registration, keeps drafts across categories and discards all edits', async () => {
		const secret = crypto.randomUUID();
		getConfigsMock.mockResolvedValue([
			{ key: 'allow-register', name: 'Allow Register', value: 'false', type: 'bool' },
			{ key: 'user-mode', name: 'Single User Mode', value: false, type: 'bool' },
			{
				key: 'email-password',
				category: 'email',
				name: 'Email Password',
				value: secret,
				secret: true
			}
		]);
		render(Page);
		const registration = await screen.findByRole('checkbox', { name: 'Allow Register' });
		await fireEvent.click(registration);
		await fireEvent.click(screen.getByRole('checkbox', { name: 'Single User Mode' }));
		expect(screen.getByText('Registration open')).toBeVisible();
		expect(screen.getByText(/Solo/)).toBeVisible();
		expect(screen.getByText('Saving this change restarts the server.')).toBeVisible();
		await fireEvent.click(screen.getByRole('button', { name: /Email/ }));
		await fireEvent.click(screen.getByRole('button', { name: 'Show Email Password' }));
		await fireEvent.input(screen.getByLabelText('Email Password'), {
			target: { value: crypto.randomUUID() }
		});
		expect(screen.getByText('3 unsaved changes')).toBeVisible();
		await fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
		expect(screen.getByLabelText('Email Password')).toHaveValue(secret);
		expect(screen.getByLabelText('Email Password')).toHaveAttribute('type', 'password');
		await fireEvent.click(screen.getByRole('button', { name: /General/ }));
		expect(screen.getByText('Registration closed')).toBeVisible();
		expect(screen.getByRole('checkbox', { name: 'Single User Mode' })).not.toBeChecked();
		expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
		expect(updateConfigsMock).not.toHaveBeenCalled();
	});

	it('links a hidden validation problem to the field, then saves only changed key/value pairs', async () => {
		getConfigsMock.mockResolvedValue([
			{ key: 'min-port', name: 'Min Port', category: 'instances', type: 'port', value: '8888' },
			{
				key: 'instance-max-cpu',
				name: 'CPU',
				category: 'instances',
				type: 'float64',
				value: '1.0'
			},
			{ key: 'allow-register', name: 'Allow Register', type: 'bool', value: false }
		]);
		render(Page);
		const port = await screen.findByLabelText('Min Port');
		const save = screen.getByRole('button', { name: 'Save changes' });
		await fireEvent.input(screen.getByLabelText('CPU'), { target: { value: '1' } });
		expect(save).toBeDisabled();
		await fireEvent.input(port, { target: { value: '65536' } });
		expect(port).toHaveAttribute('aria-invalid', 'true');
		expect(port).toHaveAccessibleDescription('Enter a valid port between 1 and 65535.');
		await fireEvent.click(screen.getByRole('button', { name: /General/ }));
		await fireEvent.click(screen.getByRole('checkbox', { name: 'Allow Register' }));
		expect(save).toBeDisabled();
		await fireEvent.submit(screen.getByRole('form', { name: 'Configuration' }));
		expect(updateConfigsMock).not.toHaveBeenCalled();
		await fireEvent.click(screen.getByRole('button', { name: 'Check Min Port' }));
		const corrected = screen.getByLabelText('Min Port');
		expect(corrected).toHaveFocus();
		await fireEvent.input(corrected, { target: { value: '9000' } });
		await fireEvent.click(save);
		expect(updateConfigsMock.mock.calls).toEqual([
			[{ key: 'min-port', value: '9000' }],
			[{ key: 'allow-register', value: 'true' }]
		]);
		expect(loadUser).toHaveBeenCalledWith(true);
	});

	it('saves the option that restarts the server last and ignores duplicate submissions', async () => {
		getConfigsMock.mockResolvedValue([
			{ key: 'user-mode', name: 'Single User Mode', type: 'bool', value: 'false' },
			{ key: 'scoreboard-top', name: 'Scoreboard size', type: 'int', value: '10' }
		]);
		let finish!: () => void;
		updateConfigsMock.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
		render(Page);
		await fireEvent.click(await screen.findByRole('checkbox', { name: 'Single User Mode' }));
		await fireEvent.input(screen.getByLabelText('Scoreboard size'), { target: { value: '25' } });
		const form = screen.getByRole('form', { name: 'Configuration' });
		await fireEvent.submit(form);
		await fireEvent.submit(form);
		expect(updateConfigsMock.mock.calls).toEqual([[{ key: 'scoreboard-top', value: '25' }]]);
		expect(screen.getByLabelText('Scoreboard size')).toBeDisabled();
		expect(loadUser).not.toHaveBeenCalled();
		finish();
		await waitFor(() => expect(showSuccessMock).toHaveBeenCalledOnce());
		expect(updateConfigsMock).toHaveBeenCalledTimes(2);
		expect(updateConfigsMock).toHaveBeenLastCalledWith({ key: 'user-mode', value: 'true' });
		expect(loadUser).toHaveBeenCalledOnce();
	});

	it('keeps pending edits across refresh and discards to the latest server values', async () => {
		const domain = { key: 'domain', name: 'Domain', category: 'instances', type: 'remote' };
		const cpu = { key: 'instance-max-cpu', name: 'CPU', category: 'instances', type: 'float' };
		getConfigsMock
			.mockResolvedValueOnce([
				{ ...domain, value: 'old.example.org' },
				{ ...cpu, value: 1 }
			])
			.mockResolvedValueOnce([
				{ ...domain, value: 'new.example.org' },
				{ ...cpu, value: 2 }
			]);
		render(Page);
		await fireEvent.input(await screen.findByLabelText('Domain'), {
			target: { value: 'draft.example.org' }
		});
		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
		expect(screen.getByLabelText('Domain')).toHaveValue('draft.example.org');
		expect(screen.getByLabelText('CPU')).toHaveValue(2);
		await fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
		expect(screen.getByLabelText('Domain')).toHaveValue('new.example.org');
	});

	it('retains failed fields, updates cached challenge order and retries only unsaved changes', async () => {
		const removeQueries = vi.spyOn(QueryClient.prototype, 'removeQueries');
		const fixed = { key: 'chall-fixed-order', name: 'Fixed order', type: 'bool', value: 'false' };
		const subject = { key: 'email-subject', name: 'Subject', category: 'email', value: 'Verify' };
		getConfigsMock.mockResolvedValueOnce([fixed, subject]).mockResolvedValueOnce([
			{ ...fixed, value: 'true' },
			{ ...subject, value: 'Join' }
		]);
		updateConfigsMock.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('Try later'));
		render(Page);
		await fireEvent.click(await screen.findByRole('checkbox', { name: 'Fixed order' }));
		await fireEvent.click(screen.getByRole('button', { name: /Email/ }));
		await fireEvent.input(screen.getByLabelText('Subject'), { target: { value: 'Join' } });
		const save = screen.getByRole('button', { name: 'Save changes' });
		await fireEvent.click(save);
		expect(await screen.findByRole('alert')).toHaveTextContent('Try later');
		expect(screen.getByLabelText('Subject')).toHaveValue('Join');
		expect(removeQueries).toHaveBeenCalledWith({ queryKey: ['challenges'], type: 'inactive' });
		expect(loadUser).toHaveBeenCalledTimes(1);
		expect(showSuccessMock).not.toHaveBeenCalled();
		expect(showErrorMock).toHaveBeenCalledTimes(1);
		await fireEvent.click(save);
		expect(updateConfigsMock.mock.calls).toEqual([
			[{ key: fixed.key, value: 'true' }],
			[{ key: subject.key, value: 'Join' }],
			[{ key: subject.key, value: 'Join' }]
		]);
		expect(getConfigsMock).toHaveBeenCalledTimes(2);
		expect(screen.getByRole('button', { name: /Email/ })).toHaveAttribute('aria-pressed', 'true');
		expect(screen.queryByRole('alert')).toBeNull();
		expect(save).toBeDisabled();
	});

	it('preserves the config and category order returned by the backend', async () => {
		getConfigsMock.mockResolvedValue([
			{ key: 'z-first', type: 'string', value: '', category: 'zeta', name: 'Z First' },
			{ key: 'b-second', type: 'string', value: '', category: 'zeta', name: 'B Second' },
			{ key: 'a-third', type: 'string', value: '', category: 'alpha', name: 'A Third' }
		]);

		const { container } = render(Page);
		await screen.findByText('Z First');

		const tabLabels = [...container.querySelectorAll('button')]
			.map((button) => button.textContent?.trim() ?? '')
			.filter((label) => /^(Zeta|Alpha)/.test(label));
		expect(tabLabels).toEqual(['Zeta 2', 'Alpha 1']);

		const fieldLabels = [...container.querySelectorAll('label')].map((label) =>
			label.textContent?.trim()
		);
		expect(fieldLabels).toEqual(['Z First', 'B Second']);
	});

	it('edits and saves multiline text configs without removing newlines', async () => {
		getConfigsMock.mockResolvedValue([
			{
				key: 'email-body-template',
				type: 'text',
				value: 'Hello\nworld',
				category: 'email',
				name: 'Email Body Template'
			}
		]);

		const { container } = render(Page);
		await screen.findByText('Email Body Template');

		const textarea = container.querySelector('textarea');
		expect(textarea).toHaveValue('Hello\nworld');
		await fireEvent.input(textarea!, { target: { value: 'Line 1\nLine 2\n\n{{TOKEN}}' } });
		await fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

		expect(updateConfigsMock).toHaveBeenCalledWith(
			expect.objectContaining({
				key: 'email-body-template',
				value: 'Line 1\nLine 2\n\n{{TOKEN}}'
			})
		);
	});

	it('saves edited date configs back as RFC3339 timestamps', async () => {
		const fixedNow = new Date(2026, 3, 14, 8, 7, 0);
		vi.useFakeTimers();
		vi.setSystemTime(fixedNow);

		getConfigsMock.mockResolvedValue([
			{
				key: 'start-time',
				type: 'date',
				value: '',
				category: 'event',
				name: 'Start Time'
			}
		]);

		render(Page);

		await screen.findByText('Start Time');
		await fireEvent.click(screen.getByRole('button', { name: /Select date and time/i }));
		await fireEvent.change(screen.getByLabelText('Hour'), { target: { value: '13' } });
		await fireEvent.change(screen.getByLabelText('Minute'), { target: { value: '45' } });
		await fireEvent.click(getCalendarDay('21'));

		const saveButton = screen.getByRole('button', { name: /Save Changes/i });
		await waitFor(() => expect(saveButton).toBeEnabled());
		await fireEvent.click(saveButton);

		expect(updateConfigsMock).toHaveBeenCalledWith(
			expect.objectContaining({
				key: 'start-time',
				value: new Date(2026, 3, 21, 13, 45).toISOString()
			})
		);
		expect(showSuccessMock).toHaveBeenCalled();
		expect(showErrorMock).not.toHaveBeenCalled();
	});

	it('keeps the existing local time when changing only the event day', async () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date(2026, 3, 10, 11, 5));
		getConfigsMock.mockResolvedValue([
			{
				key: 'start-time',
				type: 'date',
				name: 'Start Time',
				value: new Date(2026, 3, 14, 17, 35).toISOString()
			}
		]);
		render(Page);
		await fireEvent.click(await screen.findByRole('button', { name: /Start Time/ }));
		expect(screen.getByLabelText('Hour')).toHaveValue('17');
		expect(screen.getByLabelText('Minute')).toHaveValue('35');
		await fireEvent.click(getCalendarDay('21'));
		await fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
		expect(updateConfigsMock).toHaveBeenCalledWith({
			key: 'start-time',
			value: new Date(2026, 3, 21, 17, 35).toISOString()
		});
	});

	it('refreshes configs when clicking the refresh button', async () => {
		getConfigsMock.mockResolvedValueOnce([
			{
				key: 'site-name',
				type: 'string',
				value: 'Old Name',
				category: 'general',
				name: 'Site Name'
			}
		]);

		render(Page);
		await screen.findByText('Site Name');
		const input = screen.getByDisplayValue('Old Name');
		expect(input).toBeInTheDocument();

		getConfigsMock.mockResolvedValueOnce([
			{
				key: 'site-name',
				type: 'string',
				value: 'New Refreshed Name',
				category: 'general',
				name: 'Site Name'
			}
		]);

		const refreshBtn = screen.getByRole('button', { name: /Refresh/i });
		expect(refreshBtn).toBeInTheDocument();
		await fireEvent.click(refreshBtn);

		await waitFor(() => {
			expect(getConfigsMock).toHaveBeenCalledTimes(2);
			expect(screen.getByDisplayValue('New Refreshed Name')).toBeInTheDocument();
		});
	});
});
