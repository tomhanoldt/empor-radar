// The league model: computes standings + ratings once and bundles the ported algorithms with the
// active league's data, so the view components call `model.predict(...)` etc. without re-wiring.
// `now` (ms) is injected so match status / live / countdown are deterministic in tests.

import type { League, ModelConfig, Team, Venue } from '$schema/data-contract';
import type {
	DecoratedExtra,
	DecoratedMatch,
	EmporView,
	LeagueGameRow,
	MatchLike,
	Prediction,
	Ratings,
	ScheduleItem,
	StandingRow,
	StrengthInfo,
	TableViewRow
} from './types';
import { allGames, computeStandings, leagueAvg, tableRow } from './standings';
import { computeRatings, strengthOf } from './ratings';
import { emporView, predict } from './prediction';
import { decorateExtra, decorateMatches, firstUpcoming } from './schedule';
import { leagueGamesList } from './leaguegames';
import { berlinNowWall } from './time';

const FALLBACK_TEAM: Team = { name: '?', short: '?', color: '#888' };

export interface LeagueModel {
	readonly league: League;
	readonly key: string;
	readonly teams: Record<string, Team>;
	readonly venues: Record<string, Venue>;
	readonly config: ModelConfig;
	readonly standings: StandingRow[];
	readonly ratings: Ratings;
	readonly matches: DecoratedMatch[];
	readonly extra: DecoratedExtra[];
	readonly now: number;
	team(key: string): Team;
	venue(key: string | null): Venue | undefined;
	teamVenue(key: string): string | undefined;
	fupaUrl(key: string): string | undefined;
	fussballUrl(key: string): string | undefined;
	tableView(): TableViewRow[];
	predict(home: string, away: string): Prediction;
	emporView(m: MatchLike): EmporView;
	strengthOf(key: string): StrengthInfo;
	leagueGames(): LeagueGameRow[];
	firstUpcoming(): ScheduleItem | null;
	leagueAvg(): number;
}

export function buildLeagueModel(league: League, now: number): LeagueModel {
	const standings = computeStandings(league);
	const ratings = computeRatings(league, standings);
	const matches = decorateMatches(league, now);
	const extra = decorateExtra(league, now);
	const links = league.links ?? {};
	const fussball = league.fussball ?? {};

	return {
		league,
		key: league.key,
		teams: league.teams,
		venues: league.venues,
		config: league.config,
		standings,
		ratings,
		matches,
		extra,
		now,
		team: (key) => league.teams[key] ?? FALLBACK_TEAM,
		venue: (key) => (key ? league.venues[key] : undefined),
		teamVenue: (key) => league.teamVenues?.[key],
		fupaUrl: (key) => links[key],
		fussballUrl: (key) => fussball[key],
		tableView: () => standings.map((t) => ({ ...t, gd: t.gf - t.ga, pts: t.g * 3 + t.u })),
		predict: (home, away) => predict(ratings, standings, league.config, home, away),
		emporView: (m) => emporView(ratings, standings, league.config, m),
		strengthOf: (key) => strengthOf(ratings, standings, key),
		// lgDone/lgLive compare against Berlin wall-clock (wallMs), so pass berlinNowWall, not the
		// real-instant `now` used for the schedule's matchInstant comparisons.
		leagueGames: () => leagueGamesList(league, matches, berlinNowWall(new Date(now))),
		firstUpcoming: () => firstUpcoming(matches, extra),
		leagueAvg: () => leagueAvg(standings)
	};
}

export { allGames, tableRow };
