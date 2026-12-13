// Client-side standings, ported 1:1 from the original single-file client (mirrors the scraper's buildTable).
// Nothing is pre-generated: the table is computed from all individually known results.

import type { League } from '$schema/data-contract';
import type { PlayedLite, StandingRow, StatLine } from './types';

const EMPTY_STAT: StatLine = { sp: 0, g: 0, u: 0, v: 0, gf: 0, ga: 0 };

/** All known individual results: other league games (results[]) + Empor's played games (matches[]). */
export function allGames(league: League): PlayedLite[] {
	const teams = league.teams;
	const g: PlayedLite[] = [];
	(league.results ?? []).forEach((r) => {
		if (teams[r.home] && teams[r.away]) g.push({ home: r.home, away: r.away, hs: r.hs, as: r.as });
	});
	league.matches.forEach((m) => {
		if (m.score) g.push({ home: m.home, away: m.away, hs: m.score[0], as: m.score[1] });
	});
	return g;
}

/** Compute the table client-side from all played games, sorted like the real standings. */
export function computeStandings(league: League): StandingRow[] {
	const rows: Record<string, StandingRow> = {};
	Object.keys(league.teams).forEach((t) => {
		rows[t] = { team: t, sp: 0, g: 0, u: 0, v: 0, gf: 0, ga: 0 };
	});
	allGames(league).forEach((gm) => {
		const sides: [string, number, number][] = [
			[gm.home, gm.hs, gm.as],
			[gm.away, gm.as, gm.hs]
		];
		sides.forEach(([k, gf, ga]) => {
			const r = rows[k];
			if (!r) return;
			r.sp++;
			r.gf += gf;
			r.ga += ga;
			if (gf > ga) r.g++;
			else if (gf === ga) r.u++;
			else r.v++;
		});
	});
	return Object.values(rows).sort((a, b) => {
		const pa = a.g * 3 + a.u;
		const pb = b.g * 3 + b.u;
		return pb - pa || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.team.localeCompare(b.team);
	});
}

/** The raw counters for one team (the old tableRow fallback: zeroes when unknown). */
export function tableRow(standings: StandingRow[], key: string): StatLine {
	return standings.find((x) => x.team === key) ?? { ...EMPTY_STAT };
}

/** League-wide goals per game (fallback 3 when nothing is played yet). */
export function leagueAvg(standings: StandingRow[]): number {
	let g = 0;
	let goals = 0;
	standings.forEach((t) => {
		g += t.sp;
		goals += t.gf;
	});
	return g > 0 ? goals / g : 3;
}
