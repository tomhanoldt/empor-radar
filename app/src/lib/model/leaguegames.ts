// Ligaspiele row building (all league games + live/done status), ported 1:1 from the original single-file client.

import type { League, Team } from '$schema/data-contract';
import type { DecoratedMatch, LeagueGameRow } from './types';
import { lgFuzzy } from './format';
import { MATCH_DURATION_MIN, wallMs } from './time';

/** A game counts as "done" if a result exists OR kickoff+duration (Berlin) has passed. */
export function lgDone(g: LeagueGameRow, now: number): boolean {
	if (g.played) return true;
	if (g.date && g.time) return wallMs(g.date, g.time) + MATCH_DURATION_MIN * 60000 < now;
	return g.date ? wallMs(g.date, '00:00') + 864e5 <= now : false;
}

/** "Live": kickoff reached but not kickoff+duration yet (only with a time, no result). */
export function lgLive(g: LeagueGameRow, now: number): boolean {
	if (g.played || !g.date || !g.time) return false;
	const k = wallMs(g.date, g.time);
	return k <= now && now < k + MATCH_DURATION_MIN * 60000;
}

export function lgMatchTeam(teams: Record<string, Team>, key: string, q: string): boolean {
	const t = teams[key];
	if (!t) return false;
	return lgFuzzy(t.name, q) || lgFuzzy(t.short, q);
}

/** Build the full league-games list: Empor's matches + other teams' results + remaining fixtures. */
export function leagueGamesList(
	league: League,
	matches: DecoratedMatch[],
	now: number
): LeagueGameRow[] {
	const teams = league.teams;
	const out: LeagueGameRow[] = [];
	const played = new Set<string>(); // home|away of already-played games (Hinrunde: once per pairing)
	matches.forEach((m) => {
		out.push({
			home: m.home,
			away: m.away,
			score: m.score,
			date: m.date,
			dt: m.dt,
			time: m.time,
			venue: m.venue,
			url: m.url,
			played: !!m.score
		});
		if (m.score) played.add(m.home + '|' + m.away);
	});
	(league.results ?? []).forEach((r) => {
		if (teams[r.home] && teams[r.away]) {
			out.push({
				home: r.home,
				away: r.away,
				score: [r.hs, r.as],
				date: r.date,
				url: r.url,
				played: true
			});
			played.add(r.home + '|' + r.away);
		}
	});
	// fupa fixtures (PRE) are often stale: only show a fixture if the pairing has NO result yet.
	(league.fixtures ?? []).forEach((f) => {
		if (teams[f.home] && teams[f.away] && !played.has(f.home + '|' + f.away))
			out.push({
				home: f.home,
				away: f.away,
				score: null,
				date: f.date,
				time: f.time,
				url: f.url,
				played: false
			});
	});
	out.forEach((g) => {
		g.done = lgDone(g, now);
		g.live = lgLive(g, now);
	});
	// first all done, then all upcoming - each chronological; so the single "now" marker splits cleanly.
	return out.sort((a, b) =>
		a.done === b.done
			? (a.date ?? '').localeCompare(b.date ?? '') || a.home.localeCompare(b.home)
			: a.done
				? -1
				: 1
	);
}
