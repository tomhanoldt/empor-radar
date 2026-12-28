import { describe, expect, it } from 'vitest';
import type { HomeGame } from '$schema/data-contract';
import { matchMinutes, recentHomeGames, upcomingHomeGames } from './homegames';

const game = (date: string, time: string, over: Partial<HomeGame> = {}): HomeGame => ({
	date,
	time,
	ageClass: 'Herren',
	comp: 'Verbandsliga',
	home: 'SV Empor Berlin',
	away: 'Gast',
	...over
});
// Saturday 2027-03-13, 14:30 in Berlin
const NOW = Date.parse('2027-03-13T13:30:00Z');

describe('upcomingHomeGames', () => {
	it('groups by day, sorts by kickoff and marks the running match', () => {
		const days = upcomingHomeGames(
			[game('2027-03-14', '10:00'), game('2027-03-13', '16:00'), game('2027-03-13', '14:00')],
			NOW
		);
		expect(days.map((d) => [d.date, d.games.map((g) => [g.time, g.live])])).toEqual([
			[
				'2027-03-13',
				[
					['14:00', true],
					['16:00', false]
				]
			],
			['2027-03-14', [['10:00', false]]]
		]);
	});

	it('drops finished matches; how long one runs depends on the age class', () => {
		const at = (ageClass: string) =>
			upcomingHomeGames([game('2027-03-13', '12:55', { ageClass })], NOW).length;
		expect(at('Herren')).toBe(1); // 95 minutes after kickoff
		expect(at('D-Juniorinnen')).toBe(0);
		expect(matchMinutes('Herren Ü50')).toBeLessThan(matchMinutes('Herren'));
	});

	it('covers today plus 14 days, the last day included', () => {
		const days = upcomingHomeGames([game('2027-03-27', '20:00'), game('2027-03-28', '09:00')], NOW);
		expect(days.map((d) => d.date)).toEqual(['2027-03-27']);
	});

	it('keeps a match without a kickoff time for its whole day, never live', () => {
		const days = upcomingHomeGames([game('2027-03-12', ''), game('2027-03-13', '')], NOW);
		expect(days).toHaveLength(1);
		expect(days[0]?.games[0]).toMatchObject({ date: '2027-03-13', live: false });
	});
});

describe('recentHomeGames', () => {
	it('lists finished matches of the last 7 days, latest day first, by kickoff within a day', () => {
		const days = recentHomeGames(
			[
				game('2027-03-05', '18:00'), // 8 days ago
				game('2027-03-06', '10:00', { score: [2, 1] }),
				game('2027-03-12', '19:00', { score: [0, 0] }),
				game('2027-03-12', '17:00'), // no result reported
				game('2027-03-13', '14:00'), // running
				game('2027-03-14', '10:00')
			],
			NOW
		);
		expect(days.map((d) => [d.date, d.games.map((g) => [g.time, g.score])])).toEqual([
			[
				'2027-03-12',
				[
					['17:00', undefined],
					['19:00', [0, 0]]
				]
			],
			['2027-03-06', [['10:00', [2, 1]]]]
		]);
	});

	it('moves a match over as soon as it has a score, so none is listed twice or lost', () => {
		const early = [game('2027-03-13', '13:30', { score: [3, 1] })]; // estimated end: 15:20
		expect(upcomingHomeGames(early, NOW)).toEqual([]);
		expect(recentHomeGames(early, NOW)[0]?.games[0]).toMatchObject({ done: true, live: false });
	});
});
