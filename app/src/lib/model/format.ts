// Small formatting + labelling helpers, ported 1:1 from the original single-file client.

/** Probability (0..1) as an integer percentage. */
export const pct = (x: number): number => Math.round(x * 100);

/** One decimal, German comma. */
export const fmt1 = (x: number): string =>
	(Math.round((x || 0) * 10) / 10).toString().replace('.', ',');

/** Two decimals, German comma. */
export const fmt2 = (x: number): string => (x || 0).toFixed(2).replace('.', ',');

/** Difficulty bucket from Empor's win probability: 1 easy .. 5 very hard. */
export function difficulty(win: number): number {
	if (win >= 0.55) return 1;
	if (win >= 0.42) return 2;
	if (win >= 0.3) return 3;
	if (win >= 0.2) return 4;
	return 5;
}

export const DIFF_LABEL = ['', 'Machbar', 'Ausgeglichen', 'Fordernd', 'Schwer', 'Sehr schwer'];

export const diffLabel = (win: number): string => DIFF_LABEL[difficulty(win)] ?? '';

/** Reliability bucket from the number of games behind a forecast. */
export function confLabel(g: number): string {
	return g <= 1 ? 'niedrig' : g <= 3 ? 'mittel' : 'hoch';
}

/** Up-to-two-letter monogram for a non-league opponent / tournament (no crest in the league data). */
export function extraMonogram(name: string): string {
	const words = (name || '')
		.replace(/[^0-9A-Za-zÄÖÜäöüß ]/g, '')
		.trim()
		.split(/\s+/)
		.filter(Boolean);
	const mono =
		words.length >= 2
			? words
					.slice(0, 2)
					.map((w) => w[0] ?? '')
					.join('')
			: (words[0] ?? '·').slice(0, 2);
	return mono.toUpperCase();
}

// Fuzzy search: normalize (lowercase, strip diacritics/special chars) and test whether the query is
// a subsequence of the name (e.g. "bpankow" -> "Borussia Pankow 1960").
export const lgNorm = (s: string): string =>
	(s || '')
		.toLowerCase()
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.replace(/[^a-z0-9]/g, '');

export function lgFuzzy(name: string, q: string): boolean {
	if (!q) return true;
	const h = lgNorm(name);
	const n = lgNorm(q);
	if (!n) return true;
	let i = 0;
	for (const c of h) {
		if (c === n[i] && ++i >= n.length) return true;
	}
	return false;
}
