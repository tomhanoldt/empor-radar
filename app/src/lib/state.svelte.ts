// Shared, reactive UI state (Svelte 5 runes). One instance is created in the Shell and shared via
// context, so every view + overlay reads the same active league, selection, filters and sheet stack.
// Mirrors the module-global state of the original single-file client, but scoped and test-friendly.

import { getContext, setContext } from 'svelte';
import type { MatchLike } from './model/types';

export type Theme = 'auto' | 'light' | 'dark';

/** One open detail sheet. The stack supports the "back" navigation of the old overlay. */
export type Sheet =
	| { kind: 'team'; key: string }
	| { kind: 'match'; match: MatchLike }
	| { kind: 'venue'; key: string }
	| { kind: 'extra'; index: number };

interface MapView {
	z: number;
	x: number;
	y: number;
}

const ls = {
	get(key: string): string | null {
		try {
			return localStorage.getItem(key);
		} catch {
			return null;
		}
	},
	set(key: string, value: string): void {
		try {
			localStorage.setItem(key, value);
		} catch {
			/* private mode / disabled storage: ignore */
		}
	}
};

export const MAP_ZMAX = 6;

/** `activeKey` of the "Heimspiele" view, which sits next to the leagues in the title switcher. */
export const HOME_KEY = 'heimspiele';

export class AppState {
	/** ms clock, ticked by the Shell; keeps match status + countdown live. */
	now = $state(Date.now());
	theme = $state<Theme>('auto');
	section = $state('spiele'); // mobile tab
	activeKey = $state<string | null>(null);
	spFilter = $state('all');
	lgFilter = $state('all');
	lgQuery = $state('');
	selMatch = $state<number | null>(null);
	selVenue = $state<string | null>(null);
	sheetStack = $state<Sheet[]>([]);
	mapZoom = $state(1);
	panX = $state(0);
	panY = $state(0);
	private mapByLeague: Record<string, MapView> = {};

	constructor() {
		const t = ls.get('empor-theme');
		if (t === 'dark' || t === 'light') this.theme = t;
		this.activeKey = ls.get('empor-league');
		this.spFilter = ls.get('empor-spfilter') ?? 'all';
		this.applyTheme();
	}

	applyTheme(): void {
		if (typeof document === 'undefined') return;
		const root = document.documentElement;
		if (this.theme === 'dark' || this.theme === 'light')
			root.setAttribute('data-theme', this.theme);
		else root.removeAttribute('data-theme');
	}

	toggleTheme = (): void => {
		let isDark: boolean;
		try {
			const attr =
				typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme');
			isDark =
				attr === 'dark' ||
				(!attr &&
					typeof window !== 'undefined' &&
					window.matchMedia('(prefers-color-scheme: dark)').matches);
		} catch {
			isDark = false;
		}
		this.theme = isDark ? 'light' : 'dark';
		ls.set('empor-theme', this.theme);
		this.applyTheme();
	};

	setLeague = (key: string): void => {
		if (key === this.activeKey) return;
		this.activeKey = key;
		ls.set('empor-league', key);
		this.selMatch = null;
		this.selVenue = null;
		this.sheetStack = [];
		this.loadMapState(key);
	};

	setSpFilter = (f: string): void => {
		this.spFilter = f;
		ls.set('empor-spfilter', f);
	};

	// ---- map pan/zoom (persisted per league) ----
	loadMapState(key: string): void {
		this.mapZoom = 1;
		this.panX = 0;
		this.panY = 0;
		const raw = ls.get('empor-map-' + key);
		if (!raw) return;
		try {
			const s = JSON.parse(raw) as Partial<MapView>;
			if (typeof s.z === 'number' && s.z >= 1 && s.z <= MAP_ZMAX) this.mapZoom = s.z;
			if (typeof s.x === 'number') this.panX = s.x;
			if (typeof s.y === 'number') this.panY = s.y;
		} catch {
			/* ignore malformed stored state */
		}
	}

	saveMapState(key: string): void {
		this.mapByLeague[key] = { z: this.mapZoom, x: Math.round(this.panX), y: Math.round(this.panY) };
		ls.set('empor-map-' + key, JSON.stringify(this.mapByLeague[key]));
	}

	// ---- overlay / sheet stack ----
	private push(sheet: Sheet): void {
		if (!this.sheetStack.length) this.sheetStack = [sheet];
		else this.sheetStack = [...this.sheetStack, sheet];
	}
	openTeam = (key: string): void => {
		this.push({ kind: 'team', key });
	};
	openMatch = (match: MatchLike): void => {
		this.push({ kind: 'match', match });
	};
	openVenueSheet = (key: string): void => {
		this.push({ kind: 'venue', key });
	};
	openExtra = (index: number): void => {
		this.push({ kind: 'extra', index });
	};
	sheetBack = (): void => {
		if (this.sheetStack.length <= 1) this.closeOv();
		else this.sheetStack = this.sheetStack.slice(0, -1);
	};
	closeOv = (): void => {
		this.sheetStack = [];
	};

	get topSheet(): Sheet | null {
		return this.sheetStack[this.sheetStack.length - 1] ?? null;
	}
}

const KEY = Symbol('app-state');
export const setAppState = (s: AppState): AppState => setContext(KEY, s);
export const getAppState = (): AppState => getContext<AppState>(KEY);
