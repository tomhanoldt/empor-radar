// Date / time helpers, ported 1:1 from the original single-file client. Kickoff times are Berlin wall-clock; the
// helpers convert to real instants and to the viewer's local display time, timezone-correct.

export const MONTH = [
	'Jan',
	'Feb',
	'Mär',
	'Apr',
	'Mai',
	'Jun',
	'Jul',
	'Aug',
	'Sep',
	'Okt',
	'Nov',
	'Dez'
];
export const DOW = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

export const MATCH_DURATION_MIN = 80;
export const MATCH_TZ = 'Europe/Berlin';

export const pad2 = (n: number): string => String(n).padStart(2, '0');

/** Parse a "YYYY-MM-DD" date as a local-midnight Date. */
export const parseDate = (s: string): Date => {
	const [y, m, d] = s.split('-').map(Number);
	return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};

/** Wall-clock time as pseudo-UTC (comparable, TZ-independent): "YYYY-MM-DD" + "HH:MM". */
export function wallMs(date: string, time?: string): number {
	const [y, mo, d] = date.split('-').map(Number);
	const [h, mi] = (time ?? '0:0').split(':').map(Number);
	return Date.UTC(y ?? 1970, (mo ?? 1) - 1, d ?? 1, h ?? 0, mi ?? 0);
}

/** Current Berlin wall clock as pseudo-UTC - so "done" is judged in Berlin, wherever the viewer is. */
export function berlinNowWall(now: Date = new Date()): number {
	const p = new Intl.DateTimeFormat('en-US', {
		timeZone: MATCH_TZ,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: 'h23'
	}).formatToParts(now);
	const v = (t: string): number => Number(p.find((x) => x.type === t)?.value ?? 0);
	return Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'));
}

/** Timezone offset (ms) for a given instant in a given zone. */
function tzAheadMs(instant: Date, tz: string): number {
	const p = new Intl.DateTimeFormat('en-US', {
		timeZone: tz,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hourCycle: 'h23'
	}).formatToParts(instant);
	const v = (t: string): number => Number(p.find((x) => x.type === t)?.value ?? 0);
	return (
		Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second')) -
		instant.getTime()
	);
}

/** Kickoff as a real instant: Berlin wall clock -> UTC (TZ offset determined for that time). */
export function matchInstant(date: string, time: string): Date {
	const g = wallMs(date, time);
	return new Date(g - tzAheadMs(new Date(g), MATCH_TZ));
}

/** Show the time in the browser's timezone + locale (unchanged for Berlin, converted otherwise). */
export function localTime(date: string, time: string): string {
	if (!time) return '';
	try {
		return matchInstant(date, time).toLocaleTimeString(undefined, {
			hour: '2-digit',
			minute: '2-digit'
		});
	} catch {
		return time;
	}
}

/** "Mo 6.9.2026" style day label for a "YYYY-MM-DD" string. */
export function fmtDay(ds: string | undefined): string {
	if (!ds) return '';
	const d = parseDate(ds);
	return `${DOW[d.getDay()] ?? ''} ${String(d.getDate())}.${String(d.getMonth() + 1)}.${String(d.getFullYear())}`;
}
