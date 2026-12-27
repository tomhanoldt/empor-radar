// "Heimspiele": the matches of all club teams at the home ground, reduced to what is still worth
// going to - running now or kicking off within the next two weeks.

import type { HomeGame } from '$schema/data-contract';
import { MATCH_DURATION_MIN, berlinNowWall, wallMs } from './time';

export const HOME_WINDOW_DAYS = 14;

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

export interface HomeGameRow extends HomeGame {
	live: boolean;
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

/** Running + upcoming matches of the next {@link HOME_WINDOW_DAYS} days, grouped by day. A match
 *  without a kickoff time stays listed for its whole day and is never "live". */
export function upcomingHomeGames(games: HomeGame[], nowMs: number): HomeGameDay[] {
	const now = berlinNowWall(new Date(nowMs));
	const lastDay = now - (now % DAY) + HOME_WINDOW_DAYS * DAY;
	const days: HomeGameDay[] = [];
	const sorted = [...games].sort(
		(a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
	);
	for (const g of sorted) {
		const start = wallMs(g.date, g.time || undefined);
		const end = start + (g.time ? matchMinutes(g.ageClass) * MIN : DAY);
		if (end <= now || wallMs(g.date) > lastDay) continue;
		const row = { ...g, live: g.time !== '' && start <= now };
		const day = days.at(-1);
		if (day?.date === g.date) day.games.push(row);
		else days.push({ date: g.date, games: [row] });
	}
	return days;
}
