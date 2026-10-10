import { describe, expect, it } from 'vitest';
import { d1 } from '../../tests/leagues';
import { computeStandings } from './standings';
import { computeRatings } from './ratings';
import { emporView, predict } from './prediction';

const league = d1();
const standings = computeStandings(league);
const ratings = computeRatings(league, standings);
const run = (h: string, a: string) => predict(ratings, standings, league.config, h, a);

describe('predict', () => {
	it('returns a normalized probability distribution (pH + pD + pA = 1)', () => {
		const p = run('empor', 'bsc-kickers-1900');
		expect(p.pH + p.pD + p.pA).toBeCloseTo(1, 10);
		for (const v of [p.pH, p.pD, p.pA]) {
			expect(v).toBeGreaterThanOrEqual(0);
			expect(v).toBeLessThanOrEqual(1);
		}
	});

	it('expected score is the rounded expected goals', () => {
		const p = run('empor', 'bsc-kickers-1900');
		expect(p.exp).toEqual([Math.round(p.lh), Math.round(p.la)]);
	});

	it('favors the much stronger home side', () => {
		// Empor (34:3) at home vs a weaker side -> win probability dominates
		const p = run('empor', 'bsc-kickers-1900');
		expect(p.pH).toBeGreaterThan(p.pA);
		expect(p.pH).toBeGreaterThan(0.5);
	});

	it('applies the home advantage symmetrically (swapping sides lowers the same team home edge)', () => {
		const home = run('empor', 'bsc-kickers-1900');
		const away = run('bsc-kickers-1900', 'empor');
		// Empor's win chance is higher at home than away
		expect(home.pH).toBeGreaterThan(away.pA);
	});

	it('is a stable regression against the ported algorithm (golden values)', () => {
		const p = run('empor', 'bsc-kickers-1900');
		// Golden values captured from the ported NegBinom model on public/data.json.
		expect(p.pH).toBeCloseTo(0.64887358, 6);
		expect(p.pD).toBeCloseTo(0.13200592, 6);
		expect(p.pA).toBeCloseTo(0.2191205, 6);
		expect(p.exp).toEqual([4, 2]);
	});
});

describe('emporView', () => {
	it('maps a home game to win=pH, loss=pA, keeps exp in home:away order', () => {
		const m = { home: 'empor', away: 'bsc-kickers-1900', score: null };
		const p = run('empor', 'bsc-kickers-1900');
		const ev = emporView(ratings, standings, league.config, m);
		expect(ev.emHome).toBe(true);
		expect(ev.win).toBeCloseTo(p.pH, 12);
		expect(ev.loss).toBeCloseTo(p.pA, 12);
		expect(ev.opp).toBe('bsc-kickers-1900');
		expect(ev.exp).toEqual(p.exp);
	});

	it('maps an away game to win=pA', () => {
		const m = { home: 'bsc-kickers-1900', away: 'empor', score: null };
		const p = run('bsc-kickers-1900', 'empor');
		const ev = emporView(ratings, standings, league.config, m);
		expect(ev.emHome).toBe(false);
		expect(ev.win).toBeCloseTo(p.pA, 12);
	});
});
