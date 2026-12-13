// Venue helpers + the self-drawn map projection, ported 1:1 from the original single-file client.

import type { Districts, Venue } from '$schema/data-contract';
import type { DecoratedExtra, DecoratedMatch, VenueMark } from './types';

export const MAP_W = 620;
export const MAP_H = 520;
export const MAP_ZMAX = 6;

const DEFAULT_BOUNDS: [number, number, number, number] = [13.088, 52.338, 13.761, 52.676];

/** Google-Maps directions URL to a venue's address (empty if the venue is unknown). */
export function venueDir(venues: Record<string, Venue>, key: string | null): string {
	const v = key ? venues[key] : undefined;
	return v
		? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(v.address)}`
		: '';
}

/** Short display label for a venue (empty venue -> "Ort noch offen"). */
export function venueLabel(venues: Record<string, Venue>, key: string | null): string {
	const v = key ? venues[key] : undefined;
	return v ? v.name.replace(/\s*\(.*\)/, '') : 'Ort noch offen';
}

/** Short, stripped label used for the map marker text. */
export function venueMarkLabel(name: string): string {
	const stripped = name.replace(/Sportplatz |Friedrich-Ludwig-|-Sportpark.*|\s*\(.*\)/g, '');
	return (stripped.split(',')[0] ?? '').slice(0, 16);
}

/** Classify a venue marker by its upcoming/played games (and extra-only tournaments). */
export function venueMark(
	matches: DecoratedMatch[],
	extra: DecoratedExtra[],
	key: string
): VenueMark {
	const league = matches.filter((m) => m.venue === key);
	const extraHere = extra.filter((x) => x.venue === key);
	const upcoming = league
		.filter((m) => m.status === 'next' || m.status === 'later')
		.sort((a, b) => a.dt.getTime() - b.dt.getTime());
	if (upcoming.some((m) => m.status === 'next'))
		return { cls: 'next', rank: 0, league, extra: extraHere };
	if (upcoming.length)
		return {
			cls: 'later',
			rank: Math.min(...upcoming.map((m) => m.rank ?? 9)),
			league,
			extra: extraHere
		};
	if (league.length) return { cls: 'past', rank: 99, league, extra: extraHere };
	return { cls: 'extra', rank: 98, league, extra: extraHere };
}

/** Build the aspect-correct (near-Mercator) projection, framing Berlin + the venues with markers. */
export function buildProjection(
	venues: Record<string, Venue>,
	matches: DecoratedMatch[],
	extra: DecoratedExtra[],
	districts: Districts,
	zoom: number
): (lng: number, lat: number) => [number, number] {
	const lat0 = 52.53;
	const kx = Math.cos((lat0 * Math.PI) / 180);
	// Only frame venues with a marker (not every ground in the venues dict).
	const vs = Object.keys(venues)
		.filter((k) => matches.some((m) => m.venue === k) || extra.some((x) => x.venue === k))
		.map((k) => venues[k])
		.filter((v): v is Venue => v !== undefined);
	const b = districts.bounds;
	const B: [number, number, number, number] =
		b?.length === 4 ? [b[0] ?? 0, b[1] ?? 0, b[2] ?? 0, b[3] ?? 0] : DEFAULT_BOUNDS;
	let minLng = Math.min(B[0], ...vs.map((v) => v.lng));
	let maxLng = Math.max(B[2], ...vs.map((v) => v.lng));
	let minLat = Math.min(B[1], ...vs.map((v) => v.lat));
	let maxLat = Math.max(B[3], ...vs.map((v) => v.lat));
	const padLng = (maxLng - minLng) * 0.06 + 0.008;
	const padLat = (maxLat - minLat) * 0.06 + 0.008;
	minLng -= padLng;
	maxLng += padLng;
	minLat -= padLat;
	maxLat += padLat;
	const wx = (l: number): number => l * kx;
	const wMinX = wx(minLng);
	const wMaxX = wx(maxLng);
	const wMinY = minLat;
	const wMaxY = maxLat;
	const spanX = wMaxX - wMinX;
	const spanY = wMaxY - wMinY;
	const scale = Math.min(MAP_W / spanX, MAP_H / spanY);
	const offX = (MAP_W - spanX * scale) / 2;
	const offY = (MAP_H - spanY * scale) / 2;
	return (lng: number, lat: number): [number, number] => {
		let x = (wx(lng) - wMinX) * scale + offX;
		let y = MAP_H - ((lat - wMinY) * scale + offY);
		// Zoom around the map center: scales only positions; marker/text sizes stay fixed.
		x = (x - MAP_W / 2) * zoom + MAP_W / 2;
		y = (y - MAP_H / 2) * zoom + MAP_H / 2;
		return [x, y];
	};
}
