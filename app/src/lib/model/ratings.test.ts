import { describe, expect, it } from 'vitest';
import { d1, d2 } from '../../tests/leagues';
import { computeStandings } from './standings';
import { computeRatings, estimateDisp, strengthOf } from './ratings';
import { allGames } from './standings';

describe('estimateDisp', () => {
	it('returns null without enough goals', () => {
		expect(estimateDisp([{ home: 'a', away: 'b', hs: 1, as: 0 }])).toBeNull();
	});

	it('matches the method-of-moments dispersion of the real data (exact anchors)', () => {
		// Derived from public/data.json: d1 mean 2.8333 var 6.9722 -> r≈1.9396
		expect(estimateDisp(allGames(d1()))).toBeCloseTo(1.939597, 5);
		expect(estimateDisp(allGames(d2()))).toBeCloseTo(1.095731, 5);
	});
});

describe('computeRatings', () => {
	it('reports the exact number of known games', () => {
		const r1 = computeRatings(d1(), computeStandings(d1()));
		expect(r1.ngames).toBe(24);
		const r2 = computeRatings(d2(), computeStandings(d2()));
		expect(r2.ngames).toBe(21);
	});

	it('normalizes attack and defense around the league mean of ~1', () => {
		const league = d1();
		const r = computeRatings(league, computeStandings(league));
		const keys = Object.keys(league.teams);
		const mean = (o: Record<string, number>) =>
			keys.reduce((s, k) => s + (o[k] ?? 0), 0) / keys.length;
		// att/def are a blend of the mean-1 opponent-adjusted ratings and the shrunk table strengths,
		// so the fleet mean stays near 1 (not exactly 1).
		expect(mean(r.att)).toBeGreaterThan(0.9);
		expect(mean(r.att)).toBeLessThan(1.1);
		expect(mean(r.def)).toBeGreaterThan(0.9);
		expect(mean(r.def)).toBeLessThan(1.1);
		for (const k of keys) {
			expect(Number.isFinite(r.att[k])).toBe(true);
			expect(Number.isFinite(r.def[k])).toBe(true);
		}
	});

	it('clamps the home advantage into [1, 1.5]', () => {
		const r = computeRatings(d1(), computeStandings(d1()));
		expect(r.H).toBeGreaterThanOrEqual(1);
		expect(r.H).toBeLessThanOrEqual(1.5);
	});

	it('ranks the unbeaten top side above the weakest side on attack', () => {
		const league = d1();
		const r = computeRatings(league, computeStandings(league));
		// Empor (34:3 in 4 games) must out-attack a bottom side
		expect(r.att.empor ?? 0).toBeGreaterThan(1);
	});

	it('strengthOf exposes att/def/games/mg/cover for a team', () => {
		const league = d1();
		const standings = computeStandings(league);
		const r = computeRatings(league, standings);
		const s = strengthOf(r, standings, 'empor');
		expect(s.games).toBe(4);
		expect(s.att).toBeGreaterThan(0);
		expect(s.def).toBeGreaterThan(0);
		expect(s.L).toBeCloseTo(r.mu, 10);
	});
});
