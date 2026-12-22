import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import { renderWithProviders } from '../../../render';
import Page from '../../../../../src/routes/admin/instances/+page.svelte';
import { adminStopInstance, getInstances } from '$lib/instances';
import { authState } from '$lib/stores/auth';

const dockerId = randomUUID();

vi.mock('$app/navigation', () => ({
	goto: vi.fn()
}));

vi.mock('$lib/stores/auth', () => ({
	authState: {
		user: { role: 'Admin' }
	}
}));

vi.mock('$lib/instances', () => ({
	getInstances: vi.fn(),
	adminStopInstance: vi.fn()
}));

describe('Instances Page', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		authState.user = { role: 'Admin' };
		authState.userMode = false;
		vi.mocked(getInstances).mockResolvedValue([
			{
				team_id: 7,
				team_name: 'Blue Team',
				chall_id: 11,
				chall_name: 'Hash Domain',
				docker_id: dockerId,
				host: '7751f4b288a2.localhost',
				port: 0,
				conn_type: 'TCP',
				expires_at: null
			}
		]);
	});

	it('shows docker id and ssl connection details for hash-domain instances', async () => {
		renderWithProviders(Page);

		await waitFor(() => {
			expect(getInstances).toHaveBeenCalledTimes(1);
		});

		expect(await screen.findByText(dockerId)).toBeInTheDocument();
		expect(await screen.findByText('ncat --ssl 7751f4b288a2.localhost 443')).toBeInTheDocument();
		expect(screen.getByText('Never')).toBeInTheDocument();
	});

	it('lets authors inspect and refresh solo instances without a stop action', async () => {
		authState.user = { role: 'Author' };
		authState.userMode = true;
		renderWithProviders(Page);
		expect(await screen.findByRole('link', { name: 'Blue Team' })).toHaveAttribute(
			'href',
			'/account/7'
		);
		expect(screen.getByRole('columnheader', { name: 'Player' })).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Expand Docker ID' }));
		expect(screen.getByText(dockerId)).toBeInTheDocument();
		expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /Stop instance/ })).not.toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
		await waitFor(() => expect(getInstances).toHaveBeenCalledTimes(2));
	});

	it('paginates large instance lists locally', async () => {
		vi.mocked(getInstances).mockResolvedValueOnce(
			Array.from({ length: 51 }, (_, index) => ({
				team_id: index + 1,
				team_name: 'Team ' + (index + 1),
				chall_id: 11,
				chall_name: 'Hash Domain',
				docker_id: dockerId,
				host: 'instance.example.org',
				port: 0,
				conn_type: 'TCP',
				expires_at: null
			}))
		);
		renderWithProviders(Page);
		expect(await screen.findByText('Team 1')).toBeVisible();
		expect(screen.queryByText('Team 51')).not.toBeInTheDocument();
		await fireEvent.click(screen.getAllByRole('button', { name: 'Go to next page' })[0]);
		expect(await screen.findByText('Team 51')).toBeVisible();
		expect(getInstances).toHaveBeenCalledOnce();
	});

	it('only stops a confirmed instance and reloads the list', async () => {
		renderWithProviders(Page);
		const stop = await screen.findByRole('button', {
			name: 'Stop instance for Blue Team - Hash Domain'
		});
		await fireEvent.click(stop);
		expect(screen.getByRole('dialog')).toHaveTextContent('Hash Domain');
		await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(adminStopInstance).not.toHaveBeenCalled();
		await fireEvent.click(stop);
		vi.mocked(getInstances).mockResolvedValueOnce([]);
		await fireEvent.click(screen.getByRole('button', { name: 'Stop instance' }));
		expect(adminStopInstance).toHaveBeenCalledExactlyOnceWith(7, 11);
		expect(await screen.findByText('No active instances found.')).toBeInTheDocument();
		await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'));
	});

	it('keeps the previous instances on refresh failure and exposes a retry', async () => {
		renderWithProviders(Page);
		await screen.findByText('Blue Team');
		vi.mocked(getInstances).mockRejectedValueOnce(new Error('Temporarily unavailable'));
		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
		expect(await screen.findByRole('alert')).toHaveTextContent('Temporarily unavailable');
		expect(screen.getByText('Blue Team')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
		await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
		expect(getInstances).toHaveBeenCalledTimes(3);
	});
});
