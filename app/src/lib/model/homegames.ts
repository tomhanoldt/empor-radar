// "Heimspiele": the matches of all club teams at the home ground - what is still worth going to
// (running now or kicking off within the next two weeks) and the results of the last week.

import type { HomeGame } from '$schema/data-contract';
import { MATCH_DURATION_MIN, berlinNowWall, wallMs } from './time';

export const HOME_WINDOW_DAYS = 14;
export const HOME_RESULT_DAYS = 7;

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

export interface HomeGameRow extends HomeGame {
	live: boolean;
	done: boolean;
}

export interface HomeGameDay {
	date: string;
	games: HomeGameRow[];
}

/** Rough minutes from kickoff to the final whistle (half-time and some stoppage time included). */
export function matchMinutes(ageClass: string): number {
	if (ageClass.includes('Ü')) return 90;
	if (/^(Herren|Frauen|A-)/.test(ageClass)) return 110;
	if (ageClass.startsWith('B-')) return 100;
	if (ageClass.startsWith('C-')) return 90;
	return MATCH_DURATION_MIN;
}

/** The matches between `from` and `to` (days relative to today, both included), by day and kickoff.
 *  A match is done once it has a score or its estimated end has passed; without a kickoff time it
 *  stays open for its whole day and is never "live". */
function rowsByDay(
	games: HomeGame[],
	nowMs: number,
	from: number,
	to: number,
	done: boolean
): HomeGameDay[] {
	const now = berlinNowWall(new Date(nowMs));
	const today = now - (now % DAY);
	const days: HomeGameDay[] = [];
	const sorted = [...games].sort(
		(a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
	);
	for (const g of sorted) {
		const date = wallMs(g.date);
		if (date < today + from * DAY || date > today + to * DAY) continue;
		const start = wallMs(g.date, g.time || undefined);
		const end = start + (g.time ? matchMinutes(g.ageClass) * MIN : DAY);
		const isDone = g.score !== undefined || end <= now;
		if (isDone !== done) continue;
		const row = { ...g, done, live: !done && g.time !== '' && start <= now };
		const day = days.at(-1);
		if (day?.date === g.date) day.games.push(row);
		else days.push({ date: g.date, games: [row] });
	}
	return days;
}

/** Running + upcoming matches of the next {@link HOME_WINDOW_DAYS} days, grouped by day. */
export const upcomingHomeGames = (games: HomeGame[], nowMs: number): HomeGameDay[] =>
	rowsByDay(games, nowMs, 0, HOME_WINDOW_DAYS, false);

/** Finished matches of the last {@link HOME_RESULT_DAYS} days and today, latest day first. */
export const recentHomeGames = (games: HomeGame[], nowMs: number): HomeGameDay[] =>
	rowsByDay(games, nowMs, -HOME_RESULT_DAYS, 0, true).reverse();
