// "Heimspiele": the matches of all club teams at the home ground - what is still worth going to
// (running now or kicking off within the next two weeks) and the results of the last week.

import type { HomeGame, Score } from '$schema/data-contract';
import { MATCH_DURATION_MIN, berlinNowWall, wallMs } from './time';

export const HOME_WINDOW_DAYS = 14;
export const HOME_RESULT_DAYS = 7;

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

export interface HomeGameRow extends HomeGame {
	live: boolean;
	done: boolean;
	/** Which of our teams plays: "Herren II", "C-Junioren U14". */
	team: string;
	opp: string;
	/** The score from our team's view, like in the league schedule. */
	own?: Score;
}

/** Rough minutes from kickoff to the final whistle (half-time and some stoppage time included). */
export function matchMinutes(ageClass: string): number {
	if (ageClass.includes('Ü')) return 90;
	if (/^(Herren|Frauen|A-)/.test(ageClass)) return 110;
	if (ageClass.startsWith('B-')) return 100;
	if (ageClass.startsWith('C-')) return 90;
	return MATCH_DURATION_MIN;
}

const CLUB = /^SV Empor Berlin\b\s*/;

/** Our team and its opponent. If two of our teams meet, it is the view of the home team. */
export function clubView(g: HomeGame): Pick<HomeGameRow, 'team' | 'opp' | 'own'> {
	const away = g.away !== null && !CLUB.test(g.home) && CLUB.test(g.away);
	const name = (away ? g.away : g.home) ?? '';
	// "SV Empor Berlin U10 - Berliner Runde U11" -> "U10"
	const suffix = name.replace(CLUB, '').replace(/\s+-\s.*$/, '');
	return {
		team: suffix ? `${g.ageClass} ${suffix}` : g.ageClass,
		opp: away ? g.home : (g.away ?? 'Kinderfestival'),
		...(g.score && { own: away ? [g.score[1], g.score[0]] : g.score })
	};
}

/** The matches between `from` and `to` (days relative to today, both included), by kickoff.
 *  A match is done once it has a score or its estimated end has passed; without a kickoff time it
 *  stays open for its whole day and is never "live". */
function rows(
	games: HomeGame[],
	nowMs: number,
	from: number,
	to: number,
	done: boolean
): HomeGameRow[] {
	const now = berlinNowWall(new Date(nowMs));
	const today = now - (now % DAY);
	const out: HomeGameRow[] = [];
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
		out.push({ ...g, ...clubView(g), done, live: !done && g.time !== '' && start <= now });
	}
	return out;
}

/** Running + upcoming matches of the next {@link HOME_WINDOW_DAYS} days. */
export const upcomingHomeGames = (games: HomeGame[], nowMs: number): HomeGameRow[] =>
	rows(games, nowMs, 0, HOME_WINDOW_DAYS, false);

/** Finished matches of the last {@link HOME_RESULT_DAYS} days and today, oldest first. */
export const recentHomeGames = (games: HomeGame[], nowMs: number): HomeGameRow[] =>
	rows(games, nowMs, -HOME_RESULT_DAYS, 0, true);
