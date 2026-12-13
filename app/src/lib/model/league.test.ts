import { describe, expect, it } from 'vitest';
import { d1 } from '../../tests/leagues';
import { buildLeagueModel } from './league';
import { matchInstant } from './time';

describe('buildLeagueModel · leagueGames judges live/done in Berlin wall-clock', () => {
	it('marks a fixture live during its Berlin kickoff window, given a real-instant now', () => {
		// Regression guard: lgDone/lgLive compare against Berlin wall time (wallMs), so leagueGames
		// must receive berlinNowWall(now), not the raw real-instant `now` (that was off by the
		// Berlin UTC offset and flipped live/done status by 1-2h).
		const league = structuredClone(d1());
		league.results = []; // keep the synthetic pairing out of the "already played" set
		const keys = Object.keys(league.teams).filter((k) => k !== 'empor');
		const home = keys[0];
		const away = keys[1];
		if (!home || !away) throw new Error('fixture needs two non-empor teams');
		const date = '2026-06-01'; // summer: Berlin is UTC+2, so wall time and the real instant differ
		const time = '12:00';
		league.fixtures = [{ home, away, date, time }];

		// A real instant 30 min after kickoff -> inside the 80-minute live window (in Berlin time).
		const now = matchInstant(date, time).getTime() + 30 * 60000;
		const row = buildLeagueModel(league, now)
			.leagueGames()
			.find((g) => g.home === home && g.away === away);

		expect(row?.live).toBe(true); // with the bug (raw real-instant now) this was false
		expect(row?.done).toBe(false);
	});
});
