import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeFetch, readPublic } from '../../tests/fixtures';
import Harness from '../../tests/Harness.svelte';

function renderApp() {
	vi.stubGlobal(
		'fetch',
		fakeFetch({
			'/data.json': readPublic('data.json'),
			'/districts.json': readPublic('districts.json')
		})
	);
	return render(Harness);
}

/** Click a required element located by CSS selector (asserts it exists first). */
async function clickSelector(container: HTMLElement, selector: string): Promise<void> {
	const el = container.querySelector(selector);
	expect(el, `expected to find ${selector}`).not.toBeNull();
	if (el) await fireEvent.click(el);
}

beforeEach(() => {
	try {
		localStorage.clear();
	} catch {
		/* ignore */
	}
});
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

describe('Shell', () => {
	it('shows a loading state, then the header, switcher and the four views', async () => {
		renderApp();
		expect(screen.getByRole('status')).toHaveTextContent('Lade Daten');

		const group = await screen.findByRole('group', { name: 'Mannschaft wählen' });
		expect(group).toHaveTextContent('D I');
		expect(group).toHaveTextContent('D II');
		// default active league is D II (matches the old app's default)
		expect(screen.getByRole('button', { name: 'D II' })).toHaveAttribute('aria-pressed', 'true');

		expect(screen.getByRole('heading', { name: 'Spielplan' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Spielorte' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: /^Tabelle/ })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Ligaspiele' })).toBeInTheDocument();
	});

	it('switches the active league via the title switcher', async () => {
		renderApp();
		await screen.findByRole('group', { name: 'Mannschaft wählen' });
		await userEvent.click(screen.getByRole('button', { name: 'D I' }));
		expect(screen.getByRole('button', { name: 'D I' })).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getByRole('button', { name: 'D II' })).toHaveAttribute('aria-pressed', 'false');
	});

	it('tab navigation marks the chosen section active', async () => {
		const { container } = renderApp();
		await screen.findByRole('group', { name: 'Mannschaft wählen' });
		await userEvent.click(screen.getByRole('button', { name: 'Tabelle' }));
		expect(container.querySelector('section[data-sec="tabelle"]')).toHaveClass('active');
		expect(container.querySelector('section[data-sec="spiele"]')).not.toHaveClass('active');
	});

	it('renders the standings table with the league leader first', async () => {
		const { container } = renderApp();
		await screen.findByRole('group', { name: 'Mannschaft wählen' });
		expect(container.querySelector('table.tab')).toBeTruthy();
		// d2 leader is Wartenberger SV 1974
		expect(container.querySelector('table.tab tbody tr')).toHaveTextContent('Wartenberger');
	});

	it('opens and closes the team detail sheet from a table row', async () => {
		const { container } = renderApp();
		await screen.findByRole('group', { name: 'Mannschaft wählen' });
		await clickSelector(container, 'table.tab tbody tr');
		expect(container.querySelector('.ov.on')).toBeTruthy();
		expect(screen.getByText('Stärke – gegner-bereinigt')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Schließen' }));
		expect(container.querySelector('.ov.on')).toBeFalsy();
	});

	it('opens the extra/tournament detail sheet', async () => {
		const { container } = renderApp();
		await screen.findByRole('group', { name: 'Mannschaft wählen' });
		await clickSelector(container, '.mrow.extra');
		expect(container.querySelector('.ov.on')).toBeTruthy();
		expect(screen.getByText('Art')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Schließen' }));
		expect(container.querySelector('.ov.on')).toBeFalsy();
	});

	it('opens the venue detail sheet from a map marker', async () => {
		const { container } = renderApp();
		await screen.findByRole('group', { name: 'Mannschaft wählen' });
		await waitFor(() => {
			expect(container.querySelector('.vmark')).toBeTruthy();
		});
		await clickSelector(container, '.vmark');
		expect(container.querySelector('.ov.on')).toBeTruthy();
		expect(screen.getByText('Route in Google Maps öffnen')).toBeInTheDocument();
	});

	it('opens the match detail sheet (href kept, label neutral)', async () => {
		const { container } = renderApp();
		await screen.findByRole('group', { name: 'Mannschaft wählen' });
		await clickSelector(container, '.lg-row');
		const sheet = container.querySelector('.sheet');
		expect(sheet).toBeTruthy();
		const link = sheet?.querySelector('a.extlink');
		if (link) {
			// the source link keeps the fussball.de href but shows a neutral label
			expect(link.getAttribute('href')).toContain('fussball.de');
			expect(link).toHaveTextContent('Zum Spiel');
			expect(link).not.toHaveTextContent('fussball');
		}
	});

	it('shows no visible "fussball.de" / "fupa" text anywhere (C7)', async () => {
		renderApp();
		await screen.findByRole('group', { name: 'Mannschaft wählen' });
		const visible = document.body.textContent.toLowerCase();
		expect(visible).not.toContain('fussball.de');
		expect(visible).not.toContain('fupa');
	});

	it('shows a coloured result for a played non-league game (regression: not white-on-white)', async () => {
		const raw = JSON.parse(readPublic('data.json')) as { leagues: { extra?: unknown[] }[] };
		for (const lg of raw.leagues) {
			lg.extra = [
				...(lg.extra ?? []),
				{
					date: '2026-09-01',
					time: '10:00',
					comp: 'Freundschaft',
					opp: 'Testgegner',
					empHome: true,
					venue: null,
					score: [3, 1]
				}
			];
		}
		vi.stubGlobal(
			'fetch',
			fakeFetch({
				'/data.json': JSON.stringify(raw),
				'/districts.json': readPublic('districts.json')
			})
		);
		const { container } = render(Harness);
		await waitFor(() => {
			expect(container.querySelector('.mrow.extra .score')).not.toBeNull();
		});
		const score = [...container.querySelectorAll('.mrow.extra .score')].find(
			(s) => s.textContent.replace(/\s/g, '') === '3:1'
		);
		// Empor home 3:1 -> a "win" colour class (the bug rendered .score with no colour = invisible)
		expect(score, 'expected the injected 3:1 friendly to render a coloured score').toBeTruthy();
		expect(score?.classList.contains('win')).toBe(true);
	});
});
