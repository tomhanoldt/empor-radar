// Ambient globals for the client. The FIRST <script> in template.html (the generated data block)
// defines these as top-level consts; the app (app.ts) runs in a later classic <script> in the same
// global scope and reads them. Declared here so the app type-checks against them.

import type { League, Districts } from "./types.ts";

declare global {
  /** All leagues, injected via AUTO:leagues (GENERATED_LEAGUES), keyed by league key. */
  const LEAGUES: Record<string, League>;
  /** The leagues in config order (switcher order). */
  const LEAGUES_LIST: League[];
  /** Club crests as data: URIs, one per clubSlug, shared across leagues (AUTO:logos). */
  const SCRAPED_LOGOS: Record<string, string>;
  /** Berlin district polygons + bounds for the self-drawn map (__DISTRICTS__). */
  const DISTRICTS: Districts;

  /** iOS Safari pinch gesture event (WebKit-only, not in the standard DOM lib). */
  interface IosGestureEvent extends Event {
    readonly scale: number;
  }
}
