import type { League } from '$schema/data-contract';
import { parseDataFile } from '$lib/data/api';
import { readPublic } from './fixtures';

/** The real, contract-validated leagues from repo-root public/data.json (test fixtures). */
const data = parseDataFile(JSON.parse(readPublic('data.json')) as unknown);

export function league(key: string): League {
	const l = data.leagues.find((x) => x.key === key);
	if (!l) throw new Error(`league ${key} missing from data.json`);
	return l;
}

export const d1 = (): League => league('d1');
export const d2 = (): League => league('d2');

/** A fixed "now" inside the season, so time-based status is deterministic in tests. */
export const NOW = Date.parse('2026-10-10T12:00:00+02:00');
