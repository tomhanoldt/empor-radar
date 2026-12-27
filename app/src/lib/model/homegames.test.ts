import { describe, expect, it } from 'vitest';
import type { HomeGame } from '$schema/data-contract';
import { matchMinutes, upcomingHomeGames } from './homegames';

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
