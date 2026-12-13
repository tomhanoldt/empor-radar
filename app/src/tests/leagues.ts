import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { League } from '$schema/data-contract';
import { parseDataFile } from '$lib/data/api';

// FROZEN fixture: a captured public/data.json (generatedAt 2026-10-10, d1=24 / d2=21 games), NOT the
// live repo-root file. The hourly cron rewrites public/data.json every scrape, so the model's exact
// "golden/anchor" tests (dispersion, game counts, standings rows, prediction regression) must read a
// stable snapshot or they would go red after every data refresh and make the deploy gate useless.
// Live-data validity is guarded separately by `make validate-data` (zod + referential cross-checks).
// NOW below matches this snapshot's date so time-based status stays deterministic.
const data = parseDataFile(
	JSON.parse(readFileSync(resolve(import.meta.dirname, 'data.snapshot.json'), 'utf8')) as unknown
);

export function league(key: string): League {
	const l = data.leagues.find((x) => x.key === key);
	if (!l) throw new Error(`league ${key} missing from data.json`);
	return l;
}

export const d1 = (): League => league('d1');
export const d2 = (): League => league('d2');

/** A fixed "now" inside the season, so time-based status is deterministic in tests. */
export const NOW = Date.parse('2026-10-10T12:00:00+02:00');
