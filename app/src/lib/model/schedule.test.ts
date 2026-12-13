import { describe, expect, it } from 'vitest';
import { d1, d2 } from '../../tests/leagues';
import type { Match } from '$schema/data-contract';
import { decorateExtra, decorateMatches, firstRueckKt, firstUpcoming, isExtra } from './schedule';

describe('decorateMatches', () => {
	const fixedNow = Date.parse('2026-09-20T12:00:00+02:00');

	it('sorts chronologically and classifies exactly one "next" game', () => {
		const list = decorateMatches(d1(), fixedNow);
		for (let i = 1; i < list.length; i++)
			expect(list[i]?.kt).toBeGreaterThanOrEqual(list[i - 1]?.kt ?? 0);
		expect(list.filter((m) => m.status === 'next')).toHaveLength(1);
	});

	it('played games are "done"; the first future game is "next", later ones "later"', () => {
		const list = decorateMatches(d1(), fixedNow);
		for (const m of list) {
			if (m.score) {
				expect(m.played).toBe(true);
				expect(m.status).toBe('done');
			}
		}
		const next = list.find((m) => m.status === 'next');
		expect(next?.played).toBe(false);
		expect(next?.rank).toBe(0);
		const laters = list.filter((m) => m.status === 'later');
		laters.forEach((m) => {
			expect(m.future).toBe(true);
		});
	});

	it('late in the season (now after all games) there is no "next"', () => {
		const list = decorateMatches(d1(), Date.parse('2027-07-01T00:00:00Z'));
		expect(list.every((m) => m.status === 'done')).toBe(true);
	});
});

describe('decorateExtra', () => {
	it('decorates tournaments/friendlies and keeps them out of league matches', () => {
		const extra = decorateExtra(d2(), Date.parse('2026-10-10T12:00:00+02:00'));
		expect(extra.length).toBe((d2().extra ?? []).length);
		expect(extra.every((e) => isExtra(e))).toBe(true);
	});
});

describe('firstRueckKt (Rückrunde divider)', () => {
	const now = Date.parse('2026-10-10T12:00:00+02:00');
	const mk = (date: string, rueck?: boolean): Match => ({
		date,
		time: '10:00',
		home: 'empor',
		away: 'x',
		venue: null,
		score: null,
		st: null,
		url: '',
		...(rueck ? { rueck: true } : {})
	});

	it('is null when the schedule has no Rückrunde game', () => {
		const list = decorateMatches({ ...d1(), matches: [mk('2026-09-06'), mk('2026-09-13')] }, now);
		expect(firstRueckKt(list)).toBeNull();
	});

	it('returns the kickoff of the first Rückrunde game (chronologically)', () => {
		const list = decorateMatches(
			{ ...d1(), matches: [mk('2026-09-06'), mk('2027-03-07', true), mk('2027-03-14', true)] },
			now
		);
		const firstRueck = list.find((m) => m.rueck);
		expect(firstRueck).toBeDefined();
		expect(firstRueckKt(list)).toBe(firstRueck?.kt ?? null);
	});
});

describe('firstUpcoming', () => {
	it('returns the single earliest future game across league + extra', () => {
		const now = Date.parse('2026-09-20T12:00:00+02:00');
		const matches = decorateMatches(d1(), now);
		const extra = decorateExtra(d1(), now);
		const next = firstUpcoming(matches, extra);
		expect(next).not.toBeNull();
		expect(next?.future).toBe(true);
		// nothing future may sit earlier
		const all = [...matches, ...extra].filter((m) => m.future).sort((a, b) => a.kt - b.kt);
		expect(next?.kt).toBe(all[0]?.kt);
	});

	it('returns null when nothing is upcoming', () => {
		const late = Date.parse('2027-07-01T00:00:00Z');
		expect(firstUpcoming(decorateMatches(d1(), late), decorateExtra(d1(), late))).toBeNull();
	});
});
