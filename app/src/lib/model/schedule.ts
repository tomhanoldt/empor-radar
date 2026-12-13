// Match / extra decoration + "next game" selection, ported 1:1 from the original single-file client.
// Status is time-based: "next" switches automatically ~80 min after kickoff.

import type { League } from '$schema/data-contract';
import type { DecoratedExtra, DecoratedMatch, ScheduleItem } from './types';
import { matchInstant, parseDate } from './time';

const LIVE_WINDOW_MS = 48e5; // kickoff + 80 min: still counts as "current"

/** Type guard: a schedule item that is a non-league game / tournament. */
export function isExtra(x: ScheduleItem): x is DecoratedExtra {
	return 'comp' in x;
}

/** Kickoff time of the first Rückrunde (second-leg) league game in a chronologically sorted list,
 *  used to place the "Rückrunde" divider in the schedule. null when there is no Rückrunde game. */
export function firstRueckKt(items: ScheduleItem[]): number | null {
	return items.find((it) => !isExtra(it) && it.rueck)?.kt ?? null;
}

export function decorateMatches(league: League, now: number): DecoratedMatch[] {
	const list: DecoratedMatch[] = league.matches
		.map((m): DecoratedMatch => ({
			...m,
			dt: parseDate(m.date),
			kt: matchInstant(m.date, m.time).getTime(),
			played: false,
			future: false,
			status: 'done'
		}))
		.sort((a, b) => a.kt - b.kt);
	let nextIdx = -1;
	list.forEach((m, i) => {
		m.played = !!m.score;
		m.future = !m.played && m.kt >= now - LIVE_WINDOW_MS;
		if (m.future && nextIdx < 0) nextIdx = i;
	});
	let rank = 0;
	list.forEach((m, i) => {
		if (m.played) m.status = 'done';
		else if (i === nextIdx) {
			m.status = 'next';
			m.rank = 0;
			rank = 1;
		} else if (m.future) {
			m.status = 'later';
			m.rank = rank++;
		} else m.status = 'done';
	});
	return list;
}

/** Non-league games / tournaments: light decoration. Kept OUT of matches (table/model stay league-only). */
export function decorateExtra(league: League, now: number): DecoratedExtra[] {
	return (league.extra ?? [])
		.map((e) => {
			const kt = matchInstant(e.date, e.time || '00:00').getTime();
			const played = !!e.score;
			return {
				...e,
				dt: parseDate(e.date),
				kt,
				played,
				future: !played && kt >= now - LIVE_WINDOW_MS
			};
		})
		.sort((a, b) => a.kt - b.kt);
}

/** The single next upcoming game across league + non-league (chronological) - for the spotlight. */
export function firstUpcoming(
	matches: DecoratedMatch[],
	extra: DecoratedExtra[]
): ScheduleItem | null {
	const all: ScheduleItem[] = [...matches, ...extra].sort((a, b) => a.kt - b.kt);
	return all.find((m) => m.future) ?? null;
}
