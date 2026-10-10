import { cleanup, render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeFetch, readPublic } from '../../tests/fixtures';
import Harness from '../../tests/Harness.svelte';

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

describe('Shell', () => {
	it('renders the league switcher and the schedule from the loaded data.json', async () => {
		vi.stubGlobal('fetch', fakeFetch({ '/data.json': readPublic('data.json') }));
		render(Harness);

		expect(screen.getByRole('status')).toHaveTextContent('Lade Daten');
		const group = await screen.findByRole('group', { name: 'Mannschaft wählen' });
		expect(group).toHaveTextContent('D I');
		expect(group).toHaveTextContent('D II');
		expect(screen.getByRole('button', { name: 'D I' })).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getAllByRole('row').length).toBeGreaterThan(0);

		await userEvent.click(screen.getByRole('button', { name: 'D II' }));
		expect(screen.getByRole('button', { name: 'D II' })).toHaveAttribute('aria-pressed', 'true');
	});

	it('shows an error state (not a crash) for a contract violation', async () => {
		vi.stubGlobal('fetch', fakeFetch({ '/data.json': '{"leagues": []}' }));
		render(Harness);
		expect(await screen.findByRole('alert')).toHaveTextContent('nicht geladen');
	});
});
