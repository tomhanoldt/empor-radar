// Runtime-only view types derived from the data contract. The wire shapes (League, Team, Venue,
// Match, ...) live in the shared zod contract ($schema/data-contract); this file adds the types the
// app computes at runtime (decorated matches, prediction, standings, ratings, ...), ported 1:1 from
// the old the original single-file client so the ported algorithms keep the same shapes.

import type { ExtraGame, Score } from '$schema/data-contract';

export type MatchStatus = 'done' | 'next' | 'later';

/** An Empor match after decorateMatches(): date/kickoff parsed, status classified. */
export interface DecoratedMatch {
	date: string;
	time: string;
	home: string;
	away: string;
	venue: string | null;
	score: Score | null;
	st: number | null;
	url: string;
	rueck?: boolean;
	dt: Date;
	kt: number;
	played: boolean;
	future: boolean;
	status: MatchStatus;
	rank?: number;
}

/** A non-league game/tournament after light decoration (parsed date + kickoff instant + status). */
export interface DecoratedExtra extends ExtraGame {
	dt: Date;
	kt: number;
	played: boolean;
	future: boolean;
}

/** One row of the schedule view: a league match or a non-league extra. */
export type ScheduleItem = DecoratedMatch | DecoratedExtra;

/** Anything openMatchDetail()/emporView() can render. home/away are team keys. */
export interface MatchLike {
	home: string;
	away: string;
	score: Score | null;
	dt?: Date | null;
	date?: string;
	time?: string;
	venue?: string | null;
	url?: string;
}

/** A row of the Ligaspiele list (all league games, home/away = team keys). */
export interface LeagueGameRow {
	home: string;
	away: string;
	score: Score | null;
	date?: string;
	dt?: Date | null;
	time?: string;
	venue?: string | null;
	url?: string;
	played: boolean;
	done?: boolean;
	live?: boolean;
}

/** A row of a team's game list (home is a boolean = "this team played at home"). */
export interface TeamGameRow {
	opp: string;
	home: boolean;
	score: Score | null;
	dt: Date | null;
	hasDate: boolean;
	played: boolean;
	date?: string;
	time?: string;
	venue?: string | null;
	url?: string;
}

export interface Prediction {
	lh: number;
	la: number;
	pH: number;
	pD: number;
	pA: number;
	games: number;
	exp: [number, number];
}

export interface EmporView {
	win: number;
	draw: number;
	loss: number;
	opp: string;
	exp: [number, number];
	games: number;
	emHome: boolean;
}

/** The six raw counters of a standings row. */
export interface StatLine {
	sp: number;
	g: number;
	u: number;
	v: number;
	gf: number;
	ga: number;
}

export interface StandingRow extends StatLine {
	team: string;
}

/** A standings row enriched for the table view (goal difference + points). */
export interface TableViewRow extends StandingRow {
	gd: number;
	pts: number;
}

/** One entry of a team's recent form (result letter + tooltip). */
export interface FormEntry {
	r: 'S' | 'U' | 'N';
	txt: string;
}

export interface Ratings {
	att: Record<string, number>;
	def: Record<string, number>;
	H: number;
	mu: number;
	mg: Record<string, number>;
	cover: Record<string, number>;
	ngames: number;
	r: number | null;
}

export interface StrengthInfo {
	att: number;
	def: number;
	games: number;
	mg: number;
	cover: number;
	L: number;
}

/** A single played game reduced to the fields the model needs. */
export interface PlayedLite {
	home: string;
	away: string;
	hs: number;
	as: number;
}

/** A map marker for a venue. */
export interface VenueMark {
	cls: 'next' | 'later' | 'past' | 'extra';
	rank: number;
	league: DecoratedMatch[];
	extra: DecoratedExtra[];
}
