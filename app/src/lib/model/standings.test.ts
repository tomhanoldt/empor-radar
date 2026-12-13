import { describe, expect, it } from 'vitest';
import type { League } from '$schema/data-contract';
import { d1, d2 } from '../../tests/leagues';
import { allGames, computeStandings, leagueAvg, tableRow } from './standings';
import type { StatLine } from './types';

// An INDEPENDENT standings reduction (does not share code with computeStandings) used to cross-check.
function independentStandings(league: League): Map<string, StatLine> {
	const rows = new Map<string, StatLine>();
	for (const t of Object.keys(league.teams)) rows.set(t, { sp: 0, g: 0, u: 0, v: 0, gf: 0, ga: 0 });
	const games: [string, string, number, number][] = [];
	for (const r of league.results ?? [])
		if (league.teams[r.home] && league.teams[r.away]) games.push([r.home, r.away, r.hs, r.as]);
	for (const m of league.matches) if (m.score) games.push([m.home, m.away, m.score[0], m.score[1]]);
	for (const [h, a, hs, as] of games)
		for (const [k, gf, ga] of [
			[h, hs, as],
			[a, as, hs]
		] as [string, number, number][]) {
			const row = rows.get(k);
			if (!row) continue;
			row.sp++;
			row.gf += gf;
			row.ga += ga;
			if (gf > ga) row.g++;
			else if (gf === ga) row.u++;
			else row.v++;
		}
	return rows;
}

describe('computeStandings', () => {
	it('matches an independent reduction of the real data, for every team and league', () => {
		for (const league of [d1(), d2()]) {
			const expected = independentStandings(league);
			const got = computeStandings(league);
			expect(got.length).toBe(Object.keys(league.teams).length);
			for (const row of got) {
				const e = expected.get(row.team);
				expect(e).toBeDefined();
				expect({ sp: row.sp, g: row.g, u: row.u, v: row.v, gf: row.gf, ga: row.ga }).toEqual(e);
			}
		}
	});

	it('sorts by points, then goal difference, then goals (real d1: Empor leads)', () => {
		const table = computeStandings(d1());
		expect(table[0]?.team).toBe('empor');
		// exact anchor derived from public/data.json
		expect(tableRow(table, 'empor')).toEqual({
			team: 'empor',
			sp: 4,
			g: 4,
			u: 0,
			v: 0,
			gf: 34,
			ga: 3
		});
	});

	it('exact d2 anchors (leader + Empor mid-table)', () => {
		const table = computeStandings(d2());
		expect(table[0]?.team).toBe('wartenberger-sv-1974');
		expect(tableRow(table, 'empor')).toEqual({
			team: 'empor',
			sp: 5,
			g: 2,
			u: 1,
			v: 2,
			gf: 7,
			ga: 15
		});
		const idx = table.findIndex((r) => r.team === 'empor');
		expect(idx + 1).toBe(5); // 5th place
	});

	it('allGames counts individually-known results (d1: 24, d2: 21)', () => {
		expect(allGames(d1()).length).toBe(24);
		expect(allGames(d2()).length).toBe(21);
	});

	it('leagueAvg is total goals / games', () => {
		const table = computeStandings(d1());
		const totalGf = table.reduce((s, t) => s + t.gf, 0);
		const totalSp = table.reduce((s, t) => s + t.sp, 0);
		expect(leagueAvg(table)).toBeCloseTo(totalGf / totalSp, 10);
	});

	it('tableRow returns zeroes for an unknown team', () => {
		expect(tableRow([], 'nobody')).toEqual({ sp: 0, g: 0, u: 0, v: 0, gf: 0, ga: 0 });
	});
});
