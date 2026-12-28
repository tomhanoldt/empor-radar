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

	describe('Heimspiele', () => {
		/** The real data plus a Heimspiele block relative to now (or without the block). */
		function renderWith(games: Record<string, unknown>[] | null) {
			const raw = JSON.parse(readPublic('data.json')) as Record<string, unknown>;
			delete raw.homeGames;
			if (games)
				raw.homeGames = {
					updated: '2027-01-03T08:00:00Z',
					venue: {
						name: 'Friedrich-Ludwig-Jahn-Sportpark',
						address: 'Cantianstr. 24, 10437 Berlin'
					},
					games
				};
			vi.stubGlobal(
				'fetch',
				fakeFetch({
					'/data.json': JSON.stringify(raw),
					'/districts.json': readPublic('districts.json')
				})
			);
			return render(Harness);
		}
		const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
		const game = {
			date: inDays(3),
			time: '14:00',
			ageClass: 'Herren Ü40',
			comp: 'Verbandsliga',
			home: 'SV Empor Berlin 7er',
			away: 'Testgegner',
			url: 'https://www.fussball.de/spiel/-/spiel/1'
		};

		it('lists the matches of all teams instead of the league views', async () => {
			const { container } = renderWith([
				game,
				{ ...game, home: 'SV Empor Berlin U8', away: null, ageClass: 'F-Junioren', url: undefined },
				{ ...game, date: inDays(20), away: 'Zu spät' }
			]);
			await userEvent.click(await screen.findByRole('button', { name: 'Heimspiele' }));

			expect(screen.getByRole('button', { name: 'Heimspiele' })).toHaveAttribute(
				'aria-pressed',
				'true'
			);
			const rows = container.querySelectorAll('.hg-row');
			expect(rows).toHaveLength(2);
			expect(rows[0]).toHaveTextContent('Testgegner');
			expect(rows[0]).toHaveTextContent('Herren Ü40 7er');
			expect(rows[0]).toHaveTextContent('Verbandsliga');
			expect(rows[0]).toHaveAttribute('href', game.url);
			expect(rows[1]).toHaveTextContent(/Kinderfestival.*F-Junioren U8/);
			expect(screen.queryByRole('heading', { name: 'Spielplan' })).toBeNull();
			expect(container.querySelector('.sub')).toHaveTextContent('Stand 03.01.2027');
			expect(document.body.textContent.toLowerCase()).not.toContain('fussball.de');
		});

		it("shows last week's results above the upcoming matches, in one list", async () => {
			const { container } = renderWith([
				{ ...game, date: inDays(-2), away: 'Pokalgegner', score: [5, 4], scoreNote: 'n. E.' },
				{ ...game, date: inDays(-3), away: 'Ohne Meldung' },
				{ ...game, date: inDays(-12), away: 'Zu alt', score: [1, 0] },
				game
			]);
			await userEvent.click(await screen.findByRole('button', { name: 'Heimspiele' }));
			const rows = container.querySelectorAll('.hg-box .hg-row, .hg-box .lg-sep');
			expect(rows).toHaveLength(4);
			expect(rows[0]).toHaveTextContent(/Ohne Meldung.*–:–/);
			expect(rows[1]).toHaveTextContent(/Pokalgegner.*5:4 ?n\. E\./);
			expect(rows[2]).toHaveClass('lg-sep');
			expect(rows[3]).toHaveTextContent('Testgegner');
			expect(rows[3]?.querySelector('.nextmark')).not.toBeNull();
		});

		it('returns to a league with its next game pre-selected again', async () => {
			const { container } = renderWith([game]);
			await userEvent.click(await screen.findByRole('button', { name: 'D I' }));
			const selected = () => container.querySelector('.mrow.sel')?.textContent;
			const before = selected();
			await userEvent.click(screen.getByRole('button', { name: 'Heimspiele' }));
			await userEvent.click(screen.getByRole('button', { name: 'D I' }));
			expect(screen.getByRole('heading', { name: 'Spielplan' })).toBeInTheDocument();
			expect(selected()).toBe(before);
		});

		it('says so when nothing is scheduled', async () => {
			renderWith([]);
			await userEvent.click(await screen.findByRole('button', { name: 'Heimspiele' }));
			expect(screen.getByText(/ist hier kein Spiel angesetzt/)).toBeInTheDocument();
		});

		it('hides the button without data and falls back from a stored selection', async () => {
			localStorage.setItem('empor-league', 'heimspiele');
			renderWith(null);
			await screen.findByRole('group', { name: 'Mannschaft wählen' });
			expect(screen.queryByRole('button', { name: 'Heimspiele' })).toBeNull();
			expect(screen.getByRole('heading', { name: 'Spielplan' })).toBeInTheDocument();
		});
	});
});
