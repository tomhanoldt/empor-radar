// Opponent-adjusted attack/defense ratings, ported 1:1 from the original single-file client (computeRatings).
// Strength is solved iteratively from all known individual results (accounting for WHOM goals were
// scored against), then blended with the pure table-goal strength by how complete the results are.

import type { League, ModelConfig } from '$schema/data-contract';
import type { PlayedLite, Ratings, StandingRow, StrengthInfo } from './types';
import { allGames, leagueAvg, tableRow } from './standings';

/** Dispersion r estimated from the known goals (method of moments); null -> Poisson fallback. */
export function estimateDisp(G: PlayedLite[]): number | null {
	const goals: number[] = [];
	G.forEach((g) => {
		goals.push(g.hs, g.as);
	});
	if (goals.length < 6) return null;
	const m = goals.reduce((s, x) => s + x, 0) / goals.length;
	const v = goals.reduce((s, x) => s + (x - m) * (x - m), 0) / goals.length;
	if (m <= 0 || v <= m) return null;
	return (m * m) / (v - m);
}

export function computeRatings(
	league: League,
	standings: StandingRow[],
	config: ModelConfig = league.config
): Ratings {
	const teams = Object.keys(league.teams);
	const G = allGames(league);
	const L = leagueAvg(standings);
	const norm = (o: Record<string, number>): void => {
		let s = 0;
		let n = 0;
		teams.forEach((t) => {
			s += o[t] ?? 0;
			n++;
		});
		const mean = n ? s / n : 1;
		if (mean > 0)
			teams.forEach((t) => {
				o[t] = (o[t] ?? 0) / mean;
			});
	};
	// data-driven home advantage (damped), otherwise fallback
	let hg = 0;
	let ag = 0;
	G.forEach((x) => {
		hg += x.hs;
		ag += x.as;
	});
	let H = G.length >= 6 && ag > 0 ? Math.sqrt(hg / Math.max(ag, 0.1)) : config.homeAdvFallback;
	H = Math.min(1.5, Math.max(1.0, H));
	if (!Number.isFinite(H)) H = config.homeAdvFallback;
	const mu = G.length ? G.reduce((s, x) => s + x.hs + x.as, 0) / (2 * G.length) : L;
	const a: Record<string, number> = {};
	const d: Record<string, number> = {};
	const mg: Record<string, number> = {};
	teams.forEach((t) => {
		a[t] = 1;
		d[t] = 1;
		mg[t] = 0;
	});
	G.forEach((x) => {
		mg[x.home] = (mg[x.home] ?? 0) + 1;
		mg[x.away] = (mg[x.away] ?? 0) + 1;
	});
	for (let it = 0; it < config.iters; it++) {
		const an: Record<string, number> = {};
		const ad: Record<string, number> = {};
		teams.forEach((t) => {
			an[t] = 0;
			ad[t] = 0;
		});
		G.forEach((x) => {
			an[x.home] = (an[x.home] ?? 0) + x.hs;
			ad[x.home] = (ad[x.home] ?? 0) + mu * (d[x.away] ?? 1) * H; // Heim greift an (Heimbonus)
			an[x.away] = (an[x.away] ?? 0) + x.as;
			ad[x.away] = (ad[x.away] ?? 0) + (mu * (d[x.home] ?? 1)) / H; // Gast greift an (gedämpft)
		});
		teams.forEach((t) => {
			if ((ad[t] ?? 0) > 0) a[t] = (an[t] ?? 0) / (ad[t] ?? 1);
		});
		const cn: Record<string, number> = {};
		const cd: Record<string, number> = {};
		teams.forEach((t) => {
			cn[t] = 0;
			cd[t] = 0;
		});
		G.forEach((x) => {
			cn[x.home] = (cn[x.home] ?? 0) + x.as;
			cd[x.home] = (cd[x.home] ?? 0) + (mu * (a[x.away] ?? 1)) / H; // Heim kassiert Gast-Angriff
			cn[x.away] = (cn[x.away] ?? 0) + x.hs;
			cd[x.away] = (cd[x.away] ?? 0) + mu * (a[x.home] ?? 1) * H; // Gast kassiert Heim-Angriff
		});
		teams.forEach((t) => {
			if ((cd[t] ?? 0) > 0) d[t] = (cn[t] ?? 0) / (cd[t] ?? 1);
		});
		norm(a);
		norm(d);
	}
	const k = config.pseudoGames;
	const att: Record<string, number> = {};
	const def: Record<string, number> = {};
	const cover: Record<string, number> = {};
	teams.forEach((t) => {
		// opponent-adjusted, shrunk towards 1 by the number of known individual games
		const games = mg[t] ?? 0;
		const w = games / (games + k);
		const adjA = w * (a[t] ?? 1) + (1 - w);
		const adjD = w * (d[t] ?? 1) + (1 - w);
		// pure table strength (all games, without opponent weighting), also shrunk
		const r = tableRow(standings, t);
		const sp = r.sp;
		const wr = sp / (sp + k);
		const rawA = wr * ((sp ? r.gf / sp : L) / L) + (1 - wr);
		const rawD = wr * ((sp ? r.ga / sp : L) / L) + (1 - wr);
		// blend: the more complete the individual results, the stronger the opponent-adjusted view
		const c = sp > 0 ? Math.min(1, games / sp) : games > 0 ? 1 : 0;
		cover[t] = c;
		att[t] = c * adjA + (1 - c) * rawA;
		def[t] = c * adjD + (1 - c) * rawD;
	});
	return { att, def, H, mu: L, mg, cover, ngames: G.length, r: estimateDisp(G) };
}

export function strengthOf(ratings: Ratings, standings: StandingRow[], key: string): StrengthInfo {
	return {
		att: ratings.att[key] ?? 1,
		def: ratings.def[key] ?? 1,
		games: tableRow(standings, key).sp,
		mg: ratings.mg[key] ?? 0,
		cover: ratings.cover[key] ?? 0,
		L: ratings.mu
	};
}
