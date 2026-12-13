// Negative-Binomial match prediction with opponent-adjusted strength (Poisson fallback), ported 1:1
// from the original single-file client. Mirrors the scraper's scraper/src/models (nbPmf/estimateR).

import type { ModelConfig } from '$schema/data-contract';
import type { EmporView, MatchLike, Prediction, Ratings, StandingRow } from './types';
import { tableRow } from './standings';

function fact(n: number): number {
	let f = 1;
	for (let i = 2; i <= n; i++) f *= i;
	return f;
}

function pois(k: number, l: number): number {
	return (Math.exp(-l) * l ** k) / fact(k);
}

/** Lanczos approximation of ln Γ(x). */
function lgammaf(x: number): number {
	const g = 7;
	const c = [
		0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
		-176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
		1.5056327351493116e-7
	];
	if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgammaf(1 - x);
	const z = x - 1;
	let a = c[0] ?? 0;
	const t = z + g + 0.5;
	for (let i = 1; i < g + 2; i++) a += (c[i] ?? 0) / (z + i);
	return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}

function nbin(k: number, lam: number, r: number): number {
	const p = r / (r + lam);
	return Math.exp(
		lgammaf(k + r) - lgammaf(r) - lgammaf(k + 1) + r * Math.log(p) + k * Math.log(1 - p)
	);
}

export function predict(
	ratings: Ratings,
	standings: StandingRow[],
	config: ModelConfig,
	homeKey: string,
	awayKey: string
): Prediction {
	const R = ratings;
	const L = R.mu;
	let lh = L * (R.att[homeKey] ?? 1) * (R.def[awayKey] ?? 1) * R.H;
	let la = (L * (R.att[awayKey] ?? 1) * (R.def[homeKey] ?? 1)) / R.H;
	lh = Math.max(0.12, lh);
	la = Math.max(0.12, la);
	const M = config.maxGoals;
	let pH = 0;
	let pD = 0;
	let pA = 0;
	const rr = R.r;
	const pm = rr ? (k: number, l: number) => nbin(k, l, rr) : (k: number, l: number) => pois(k, l);
	for (let i = 0; i <= M; i++)
		for (let j = 0; j <= M; j++) {
			const p = pm(i, lh) * pm(j, la);
			if (i > j) pH += p;
			else if (i === j) pD += p;
			else pA += p;
		}
	const s = pH + pD + pA;
	pH /= s;
	pD /= s;
	pA /= s;
	const games = Math.min(tableRow(standings, homeKey).sp, tableRow(standings, awayKey).sp);
	return { lh, la, pH, pD, pA, games, exp: [Math.round(lh), Math.round(la)] };
}

/** Prediction from Empor's point of view (win/draw/loss, opponent, expected score home:away). */
export function emporView(
	ratings: Ratings,
	standings: StandingRow[],
	config: ModelConfig,
	m: MatchLike
): EmporView {
	const p = predict(ratings, standings, config, m.home, m.away);
	const emHome = m.home === 'empor';
	const win = emHome ? p.pH : p.pA;
	const loss = emHome ? p.pA : p.pH;
	const draw = p.pD;
	const opp = emHome ? m.away : m.home;
	// exp stays in home:away order - consistent with the header and the played result.
	return { win, draw, loss, opp, exp: p.exp, games: p.games, emHome };
}
