// Team-detail computations (games, form, note, key figures, comparison), ported 1:1 from app.ts.
// Returns structured data; the Svelte components render it (no HTML strings here).

import type { League } from '$schema/data-contract';
import type {
	DecoratedMatch,
	FormEntry,
	Ratings,
	StandingRow,
	StrengthInfo,
	TeamGameRow
} from './types';
import { tableRow } from './standings';
import { strengthOf } from './ratings';
import { fmt1, fmt2 } from './format';

/** All of a team's games: Empor's matches + the league's results + remaining fixtures, sorted. */
export function teamGames(league: League, matches: DecoratedMatch[], key: string): TeamGameRow[] {
	const teams = league.teams;
	const out: TeamGameRow[] = [];
	matches.forEach((m) => {
		if (m.home === key || m.away === key)
			out.push({
				opp: m.home === key ? m.away : m.home,
				home: m.home === key,
				score: m.score,
				dt: m.dt,
				hasDate: true,
				played: !!m.score,
				date: m.date,
				time: m.time,
				venue: m.venue,
				url: m.url
			});
	});
	(league.results ?? []).forEach((r) => {
		if (r.home === key || r.away === key)
			out.push({
				opp: r.home === key ? r.away : r.home,
				home: r.home === key,
				score: [r.hs, r.as],
				dt: r.date ? new Date(r.date + 'T12:00:00') : null,
				hasDate: !!r.date,
				played: true,
				date: r.date,
				url: r.url
			});
	});
	(league.fixtures ?? []).forEach((f) => {
		if (!(f.home === key || f.away === key)) return;
		const opp = f.home === key ? f.away : f.home;
		if (!teams[opp]) return;
		out.push({
			opp,
			home: f.home === key,
			score: null,
			dt: new Date(f.date + 'T12:00:00'),
			hasDate: true,
			played: false,
			date: f.date,
			time: f.time,
			url: f.url
		});
	});
	return out.sort(
		(a, b) =>
			(a.hasDate ? (a.dt?.getTime() ?? 0) : a.played ? 0 : 9e15) -
			(b.hasDate ? (b.dt?.getTime() ?? 0) : b.played ? 0 : 9e15)
	);
}

/** A team's form from all known games (Empor's matches[] + the league's results[]). */
export function teamForm(league: League, matches: DecoratedMatch[], key: string): FormEntry[] {
	const teams = league.teams;
	return teamGames(league, matches, key)
		.filter((g) => g.played && g.score)
		.map((g) => {
			const score = g.score ?? [0, 0];
			const gf = g.home ? score[0] : score[1];
			const ga = g.home ? score[1] : score[0];
			return {
				r: gf > ga ? 'S' : gf < ga ? 'N' : 'U',
				txt: `${g.home ? 'H' : 'A'} vs ${teams[g.opp]?.name ?? g.opp}: ${String(gf)}:${String(ga)}`
			} satisfies FormEntry;
		});
}

/** Table rank (always by points) + the number of teams. */
export function teamRank(standings: StandingRow[], key: string): { pos: number; n: number } {
	const r = standings
		.map((x) => ({ ...x, pts: x.g * 3 + x.u, gd: x.gf - x.ga }))
		.sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);
	return { pos: r.findIndex((x) => x.team === key) + 1, n: r.length };
}

function leagueSuper(standings: StandingRow[]): { maxGf: number; minGa: number; maxGa: number } {
	const t = standings.filter((x) => x.sp > 0);
	if (!t.length) return { maxGf: 0, minGa: 0, maxGa: 0 };
	return {
		maxGf: Math.max(...t.map((x) => x.gf)),
		minGa: Math.min(...t.map((x) => x.ga)),
		maxGa: Math.max(...t.map((x) => x.ga))
	};
}

/** The generated prose team note (from the table data, never stale). */
export function teamNote(standings: StandingRow[], key: string): string {
	const t = tableRow(standings, key);
	if (!t.sp) return 'Noch kein Ligaspiel absolviert.';
	const { pos, n } = teamRank(standings, key);
	const pts = t.g * 3 + t.u;
	const gd = t.gf - t.ga;
	const S = leagueSuper(standings);
	const spW = t.sp === 1 ? '1 Spiel' : `${String(t.sp)} Spielen`;
	const lead =
		pos === 1
			? 'Tabellenführer'
			: pos >= n
				? 'Tabellenschlusslicht'
				: `Tabellenplatz ${String(pos)}`;
	const bits: string[] = [];
	if (t.g === t.sp && t.sp >= 2) bits.push('noch ohne Punktverlust');
	else if (t.v === 0 && t.sp >= 2) bits.push('noch ungeschlagen');
	else if (t.g === 0 && t.sp >= 2) bits.push('noch ohne Sieg');
	if (t.gf === S.maxGf) bits.push(`stärkste Offensive der Staffel (Ø ${fmt1(t.gf / t.sp)} Tore)`);
	if (t.ga === 0) bits.push('noch ohne Gegentor');
	else if (t.ga === S.minGa) bits.push('beste Abwehr der Staffel');
	else if (t.ga === S.maxGa) bits.push(`anfällige Defensive (Ø ${fmt1(t.ga / t.sp)} Gegentore)`);
	const tail = bits.length ? ' – ' + bits.join(', ') + '.' : '.';
	return `${lead} mit ${String(pts)} Punkten aus ${spW} (${String(t.gf)}:${String(t.ga)}, ${gd >= 0 ? '+' : ''}${String(gd)})${tail}`;
}

export interface Kpi {
	label: string;
	value: string;
}

/** The "Kennzahlen" rows (empty when the team has not played yet). */
export function teamKpis(standings: StandingRow[], key: string): Kpi[] {
	const t = tableRow(standings, key);
	if (!t.sp) return [];
	const pts = t.g * 3 + t.u;
	const gd = t.gf - t.ga;
	return [
		{ label: 'Bilanz (S/U/N)', value: `${String(t.g)} / ${String(t.u)} / ${String(t.v)}` },
		{ label: 'Tordifferenz', value: `${gd >= 0 ? '+' : ''}${String(gd)}` },
		{ label: 'Ø Tore / Spiel', value: fmt1(t.gf / t.sp) },
		{ label: 'Ø Gegentore / Spiel', value: fmt1(t.ga / t.sp) },
		{ label: 'Punkteschnitt', value: fmt1(pts / t.sp) }
	];
}

/** The "Stärke – gegner-bereinigt" block data. */
export interface StrengthView {
	att: string;
	def: string;
	source: string;
}

export function strengthView(info: StrengthInfo): StrengthView {
	const fx = (x: number): string => x.toFixed(2).replace('.', ',');
	const source =
		info.mg > 0
			? `${String(info.mg)} Einzelspiel${info.mg > 1 ? 'e' : ''} gewichtet${info.cover < 1 ? ' · Rest aus Tabelle' : ''}`
			: 'aus Tabellen-Toren';
	return { att: fx(info.att), def: fx(info.def), source };
}

/** One row of the Empor ↔ opponent comparison. `better` is 1 (a) | -1 (b) | 0 (tie). */
export interface CompareRow {
	label: string;
	a: string;
	b: string;
	better: number;
}

export function compareRows(
	standings: StandingRow[],
	ratings: Ratings,
	a: string,
	b: string
): CompareRow[] {
	const ta = tableRow(standings, a);
	const tb = tableRow(standings, b);
	const sa = strengthOf(ratings, standings, a);
	const sb = strengthOf(ratings, standings, b);
	const ra = teamRank(standings, a).pos;
	const rb = teamRank(standings, b).pos;
	const ptsa = ta.g * 3 + ta.u;
	const ptsb = tb.g * 3 + tb.u;
	const gpa = ta.sp ? ta.gf / ta.sp : 0;
	const gpb = tb.sp ? tb.gf / tb.sp : 0;
	const gaa = ta.sp ? ta.ga / ta.sp : 0;
	const gab = tb.sp ? tb.ga / tb.sp : 0;
	const cmp = (x: number, y: number, low?: boolean): number =>
		x === y ? 0 : (low ? x < y : x > y) ? 1 : -1;
	return [
		{ label: 'Platz', a: `${String(ra)}.`, b: `${String(rb)}.`, better: cmp(ra, rb, true) },
		{ label: 'Punkte', a: String(ptsa), b: String(ptsb), better: cmp(ptsa, ptsb) },
		{ label: 'Ø Tore', a: fmt1(gpa), b: fmt1(gpb), better: cmp(gpa, gpb) },
		{ label: 'Ø Gegentore', a: fmt1(gaa), b: fmt1(gab), better: cmp(gaa, gab, true) },
		{ label: 'Angriff', a: fmt2(sa.att) + '×', b: fmt2(sb.att) + '×', better: cmp(sa.att, sb.att) },
		{
			label: 'Abwehr',
			a: fmt2(sa.def) + '×',
			b: fmt2(sb.def) + '×',
			better: cmp(sa.def, sb.def, true)
		}
	];
}
