import { describe, expect, it } from 'vitest';
import { d1 } from '../../tests/leagues';
import { computeStandings } from './standings';
import { computeRatings } from './ratings';
import { decorateMatches } from './schedule';
import { compareRows, teamForm, teamKpis, teamNote, teamRank } from './team';

const league = d1();
const now = Date.parse('2026-10-10T12:00:00+02:00');
const standings = computeStandings(league);
const ratings = computeRatings(league, standings);
const matches = decorateMatches(league, now);

describe('teamForm', () => {
	it('yields S/U/N letters from a team point of view (Empor is all wins)', () => {
		const form = teamForm(league, matches, 'empor');
		expect(form.length).toBe(4); // 4 played games
		expect(form.every((f) => f.r === 'S')).toBe(true);
		expect(form[0]?.txt).toMatch(/vs .+: \d+:\d+/);
	});
});

describe('teamRank', () => {
	it('ranks by points (Empor 1st of 11 in d1)', () => {
		const { pos, n } = teamRank(standings, 'empor');
		expect(pos).toBe(1);
		expect(n).toBe(11);
	});
});

describe('teamNote', () => {
	it('describes the leader with its record', () => {
		const note = teamNote(standings, 'empor');
		expect(note).toContain('Tabellenführer');
		expect(note).toContain('12 Punkten');
		expect(note).toContain('ohne Punktverlust');
	});
	it('handles a team without games', () => {
		expect(teamNote([], 'nobody')).toBe('Noch kein Ligaspiel absolviert.');
	});
});

describe('teamKpis', () => {
	it('returns the five key figures for a team that has played', () => {
		const kpis = teamKpis(standings, 'empor');
		expect(kpis.map((k) => k.label)).toEqual([
			'Bilanz (S/U/N)',
			'Tordifferenz',
			'Ø Tore / Spiel',
			'Ø Gegentore / Spiel',
			'Punkteschnitt'
		]);
		expect(kpis[0]?.value).toBe('4 / 0 / 0');
		expect(kpis[1]?.value).toBe('+31');
	});
	it('is empty for a team without games', () => {
		expect(teamKpis([], 'nobody')).toEqual([]);
	});
});

describe('compareRows', () => {
	it('flags the better side per metric (1 = a, -1 = b, 0 = tie)', () => {
		const rows = compareRows(standings, ratings, 'empor', 'bsc-kickers-1900');
		expect(rows.map((r) => r.label)).toEqual([
			'Platz',
			'Punkte',
			'Ø Tore',
			'Ø Gegentore',
			'Angriff',
			'Abwehr'
		]);
		// Empor is top of the table, so it is better on rank + points
		expect(rows[0]?.better).toBe(1);
		expect(rows[1]?.better).toBe(1);
	});
});
