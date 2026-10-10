// Cross-checks for public/data.json BEYOND the zod shape: referential integrity (team/venue keys)
// and crest files present. Pure (no I/O) so it is unit-testable; the CLI (cli/validate-data.ts)
// wraps it with the zod parse + a filesystem `logoExists` predicate. Returns the list of problems
// (empty = all good).

import type { DataFile } from "../../../schema/data-contract.ts";

/**
 * Runs the integrity cross-checks on an already shape-valid {@link DataFile}:
 *  - every team key used in matches / results / fixtures / teamVenues exists in `teams`;
 *  - every `teamVenues` value and non-null `match.venue` exists in `venues`;
 *  - every `Team.logo` filename exists in the crest store (via `logoExists`);
 *  - `leagues[].key` values are unique;
 *  - at least one league has a non-empty `teams` map.
 *
 * `logoExists(filename)` answers whether `<logoDir>/<filename>` is present.
 */
export function crossCheckDataFile(
  data: DataFile,
  logoExists: (filename: string) => boolean,
): string[] {
  const errors: string[] = [];

  const keys = new Set<string>();
  for (const lg of data.leagues) {
    if (keys.has(lg.key)) errors.push(`duplicate league key "${lg.key}"`);
    keys.add(lg.key);
  }

  if (!data.leagues.some((lg) => Object.keys(lg.teams).length > 0)) {
    errors.push("no league has a non-empty teams map");
  }

  for (const lg of data.leagues) {
    const teamKeys = new Set(Object.keys(lg.teams));
    const venueKeys = new Set(Object.keys(lg.venues));
    const where = (what: string): string => `league "${lg.key}": ${what}`;
    const needTeam = (k: string, ctx: string): void => {
      if (!teamKeys.has(k)) errors.push(where(`${ctx} references unknown team "${k}"`));
    };
    const needVenue = (slug: string, ctx: string): void => {
      if (!venueKeys.has(slug)) errors.push(where(`${ctx} references unknown venue "${slug}"`));
    };

    for (const m of lg.matches) {
      needTeam(m.home, "match.home");
      needTeam(m.away, "match.away");
      if (m.venue !== null) needVenue(m.venue, "match.venue");
    }
    for (const r of lg.results ?? []) {
      needTeam(r.home, "results.home");
      needTeam(r.away, "results.away");
    }
    for (const fx of lg.fixtures ?? []) {
      needTeam(fx.home, "fixtures.home");
      needTeam(fx.away, "fixtures.away");
    }
    for (const [teamKey, slug] of Object.entries(lg.teamVenues ?? {})) {
      needTeam(teamKey, "teamVenues key");
      needVenue(slug, `teamVenues["${teamKey}"]`);
    }

    for (const [key, team] of Object.entries(lg.teams)) {
      if (team.logo && !logoExists(team.logo)) {
        errors.push(where(`team "${key}" logo "${team.logo}" is missing in the crest store`));
      }
    }
  }

  return errors;
}
