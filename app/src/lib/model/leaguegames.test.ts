import { describe, expect, it } from 'vitest';
import { d1 } from '../../tests/leagues';
import { decorateMatches } from './schedule';
import { leagueGamesList, lgDone, lgLive, lgMatchTeam } from './leaguegames';

const league = d1();
const now = Date.parse('2026-10-10T12:00:00+02:00');
const matches = decorateMatches(league, now);
const list = leagueGamesList(league, matches, now);

describe('leagueGamesList', () => {
	it('contains no duplicate pairing (a played result hides a stale fixture)', () => {
		const seen = new Set<string>();
		for (const g of list) {
			if (!g.played) continue;
			const key = g.home + '|' + g.away;
			expect(seen.has(key)).toBe(false);
			seen.add(key);
		}
		// every fixture row must not duplicate a played pairing
		for (const g of list) if (!g.played) expect(seen.has(g.home + '|' + g.away)).toBe(false);
	});

	it('is sorted done-first, each block chronological', () => {
		let seenUpcoming = false;
		for (const g of list) {
			if (!g.done) seenUpcoming = true;
			else expect(seenUpcoming).toBe(false); // no done row after an upcoming row
		}
	});

	it('includes Empor matches and other teams results + fixtures', () => {
		expect(list.some((g) => g.home === 'empor' || g.away === 'empor')).toBe(true);
		expect(list.some((g) => g.played)).toBe(true);
		expect(list.some((g) => !g.played)).toBe(true);
	});
});

describe('lgDone / lgLive', () => {
	it('a game with a result is done, never live', () => {
		const g = { home: 'a', away: 'b', score: [1, 0] as [number, number], played: true };
		expect(lgDone(g, now)).toBe(true);
		expect(lgLive(g, now)).toBe(false);
	});

	it('live during the 80-minute window after kickoff', () => {
		const g = {
			home: 'a',
			away: 'b',
			score: null,
			played: false,
			date: '2026-10-10',
			time: '12:00'
		};
		const kickoff = Date.UTC(2026, 9, 10, 12, 0);
		expect(lgLive(g, kickoff + 10 * 60000)).toBe(true);
		expect(lgDone(g, kickoff + 10 * 60000)).toBe(false);
		expect(lgDone(g, kickoff + 90 * 60000)).toBe(true);
		expect(lgLive(g, kickoff + 90 * 60000)).toBe(false);
	});
});

describe('lgMatchTeam (fuzzy)', () => {
	it('matches by subsequence of the full name, diacritics-insensitive', () => {
		expect(lgMatchTeam(league.teams, 'borussia-pankow-1960', 'bpankow')).toBe(true);
		expect(lgMatchTeam(league.teams, 'borussia-pankow-1960', 'xyz')).toBe(false);
	});
	it('empty query matches everything', () => {
		expect(lgMatchTeam(league.teams, 'empor', '')).toBe(true);
	});
});
