<script lang="ts">
	import type { Districts } from '$schema/data-contract';
	import type { LeagueModel } from '$lib/model/league';
	import {
		MAP_H,
		MAP_W,
		MAP_ZMAX,
		buildProjection,
		venueMark,
		venueMarkLabel
	} from '$lib/model/venue';
	import { getAppState } from '$lib/state.svelte';

	interface Props {
		model: LeagueModel;
		districts: Districts | null;
	}
	let { model, districts }: Props = $props();
	const app = getAppState();

	// iOS Safari pinch uses the non-standard gesture* events (not in the DOM lib types).
	interface IosGestureEvent extends Event {
		scale?: number;
	}

	let hostEl = $state<HTMLDivElement | null>(null);
	let liveRatio = $state<number | null>(null);

	const proj = $derived(
		districts
			? buildProjection(model.venues, model.matches, model.extra, districts, app.mapZoom)
			: null
	);
	const paths = $derived(
		proj && districts
			? districts.polys.map(
					(poly) =>
						'M' +
						poly
							.map(([lng, lat]) => {
								const [x, y] = proj(lng, lat);
								return x.toFixed(1) + ' ' + y.toFixed(1);
							})
							.join('L') +
						'Z'
				)
			: []
	);

	interface Mark {
		key: string;
		x: number;
		y: number;
		r: number;
		cls: string;
		sel: boolean;
		ring: boolean;
		label: string;
	}
	const marks = $derived.by<Mark[]>(() => {
		const P = proj;
		if (!P) return [];
		const out: Mark[] = [];
		for (const key of Object.keys(model.venues)) {
			const mk = venueMark(model.matches, model.extra, key);
			if (!mk.league.length && !mk.extra.length) continue;
			const v = model.venues[key];
			if (!v) continue;
			const [x, y] = P(v.lng, v.lat);
			const sel = app.selVenue === key;
			let r =
				mk.cls === 'next'
					? 12
					: mk.cls === 'later'
						? Math.max(6, 11 - mk.rank * 1.6)
						: mk.cls === 'extra'
							? 7
							: 6;
			if (sel) r += 2;
			out.push({
				key,
				x,
				y,
				r,
				cls: mk.cls,
				sel,
				ring: mk.cls === 'next',
				label: venueMarkLabel(v.name)
			});
		}
		return out;
	});

	const panTransform = $derived(
		liveRatio != null
			? `translate(${String(app.panX)} ${String(app.panY)}) translate(${String(MAP_W / 2)} ${String(MAP_H / 2)}) scale(${String(liveRatio)}) translate(${String(-MAP_W / 2)} ${String(-MAP_H / 2)})`
			: `translate(${String(app.panX)} ${String(app.panY)})`
	);

	function setZoom(z: number) {
		const prev = app.mapZoom;
		const nz = Math.max(1, Math.min(MAP_ZMAX, Math.round(z * 10) / 10));
		app.mapZoom = nz;
		if (nz === 1) {
			app.panX = 0;
			app.panY = 0;
		} else {
			app.panX *= nz / prev;
			app.panY *= nz / prev;
		}
		app.saveMapState(model.key);
	}

	// ---- imperative pan / pinch gestures (ported from setupMapInteractions in app.ts) ----
	$effect(() => {
		const host = hostEl;
		if (!host) return;
		const bin: [string, (e: Event) => void, AddEventListenerOptions?][] = [];
		const on = (type: string, fn: (e: Event) => void, opts?: AddEventListenerOptions) => {
			host.addEventListener(type, fn, opts);
			bin.push([type, fn, opts]);
		};
		const svgRect = () =>
			host.querySelector('svg')?.getBoundingClientRect() ?? {
				width: MAP_W,
				height: MAP_H,
				left: 0,
				top: 0
			};
		const closest = (e: Event, sel: string): boolean =>
			e.target instanceof Element && e.target.closest(sel) !== null;
		const commitZoom = (z0: number, ratio: number) => {
			liveRatio = null;
			setZoom(z0 * ratio);
		};

		// mouse (pointer, not touch) = pan
		let md: { x: number; y: number; px: number; py: number; moved: boolean } | null = null;
		on('pointerdown', (e) => {
			const pe = e as PointerEvent;
			if (
				pe.pointerType === 'touch' ||
				app.mapZoom <= 1 ||
				closest(e, '.mapzoom') ||
				closest(e, '.vmark')
			)
				return;
			md = { x: pe.clientX, y: pe.clientY, px: app.panX, py: app.panY, moved: false };
		});
		on('pointermove', (e) => {
			const pe = e as PointerEvent;
			if (!md || pe.pointerType === 'touch') return;
			const r = svgRect();
			const sx = MAP_W / r.width;
			const sy = MAP_H / r.height;
			if (Math.abs(pe.clientX - md.x) + Math.abs(pe.clientY - md.y) > 3) md.moved = true;
			app.panX = md.px + (pe.clientX - md.x) * sx;
			app.panY = md.py + (pe.clientY - md.y) * sy;
		});
		const mup = () => {
			if (md?.moved) app.saveMapState(model.key);
			md = null;
		};
		on('pointerup', mup);
		on('pointercancel', mup);
		on('pointerleave', mup);

		// iOS Safari pinch via gesture* events (touch* fire in parallel, so guard with `ios`)
		let ios = false;
		let gz0 = 1;
		let gscale = 1;
		on(
			'gesturestart',
			(e) => {
				e.preventDefault();
				ios = true;
				tp = null;
				gz0 = app.mapZoom;
				gscale = (e as IosGestureEvent).scale ?? 1;
			},
			{ passive: false }
		);
		on(
			'gesturechange',
			(e) => {
				if (!ios) return;
				e.preventDefault();
				gscale = (e as IosGestureEvent).scale ?? 1;
				liveRatio = gscale;
			},
			{ passive: false }
		);
		on(
			'gestureend',
			(e) => {
				if (!ios) return;
				e.preventDefault();
				tp = null;
				commitZoom(gz0, gscale);
				setTimeout(() => {
					ios = false;
				}, 50);
			},
			{ passive: false }
		);

		// touch: 1 finger pan / 2 finger pinch (Android + fallback)
		type TouchGesture =
			| { mode: 'pinch'; d0: number; z0: number; ratio: number }
			| { mode: 'pan'; x: number; y: number; px: number; py: number };
		let tp: TouchGesture | null = null;
		const tdist = (t: TouchList) =>
			Math.hypot(
				(t[0]?.clientX ?? 0) - (t[1]?.clientX ?? 0),
				(t[0]?.clientY ?? 0) - (t[1]?.clientY ?? 0)
			);
		on(
			'touchstart',
			(e) => {
				if (ios) return;
				const te = e as TouchEvent;
				if (te.touches.length === 2) {
					te.preventDefault();
					tp = { mode: 'pinch', d0: tdist(te.touches) || 1, z0: app.mapZoom, ratio: 1 };
				} else if (
					te.touches.length === 1 &&
					app.mapZoom > 1 &&
					!closest(e, '.vmark') &&
					!closest(e, '.mapzoom')
				) {
					const t0 = te.touches[0];
					if (t0) tp = { mode: 'pan', x: t0.clientX, y: t0.clientY, px: app.panX, py: app.panY };
				} else tp = null;
			},
			{ passive: false }
		);
		on(
			'touchmove',
			(e) => {
				if (!tp || ios) return;
				const te = e as TouchEvent;
				if (tp.mode === 'pinch' && te.touches.length >= 2) {
					te.preventDefault();
					tp.ratio = tdist(te.touches) / tp.d0;
					liveRatio = tp.ratio;
				} else if (tp.mode === 'pan' && te.touches.length === 1) {
					te.preventDefault();
					const r = svgRect();
					const sx = MAP_W / r.width;
					const sy = MAP_H / r.height;
					const t0 = te.touches[0];
					if (t0) {
						app.panX = tp.px + (t0.clientX - tp.x) * sx;
						app.panY = tp.py + (t0.clientY - tp.y) * sy;
					}
				}
			},
			{ passive: false }
		);
		const tend = (e: Event) => {
			if (ios || !tp) return;
			const te = e as TouchEvent;
			if (tp.mode === 'pinch') {
				commitZoom(tp.z0, tp.ratio);
				tp = null;
			} else if (te.touches.length === 0) {
				app.saveMapState(model.key);
				tp = null;
			}
		};
		on('touchend', tend, { passive: false });
		on('touchcancel', tend, { passive: false });

		return () => {
			for (const [type, fn, opts] of bin) host.removeEventListener(type, fn, opts);
		};
	});
</script>

<div class="panel mapwrap">
	<div class="ph">
		<h2>Spielorte</h2>
		<span class="hint">Alle Plätze der Saison</span>
	</div>
	<div id="mapMount" bind:this={hostEl}>
		<div class="mapzoom">
			<button
				type="button"
				aria-label="Vergrößern"
				disabled={app.mapZoom >= MAP_ZMAX}
				onclick={() => {
					setZoom(app.mapZoom + 0.5);
				}}
			>
				+
			</button>
			<button
				type="button"
				aria-label="Verkleinern"
				disabled={app.mapZoom <= 1}
				onclick={() => {
					setZoom(app.mapZoom - 0.5);
				}}
			>
				−
			</button>
		</div>
		<svg
			class="map"
			class:draggable={app.mapZoom > 1}
			viewBox="0 0 {MAP_W} {MAP_H}"
			role="img"
			aria-label="Karte der Spielorte"
		>
			<g id="mapPan" transform={panTransform}>
				{#each paths as d, i (i)}
					<path class="dpath" {d} />
				{/each}
				{#each marks as m (m.key)}
					<g
						class="vmark {m.cls}"
						class:selp={m.sel}
						data-venue={m.key}
						role="button"
						tabindex="-1"
						aria-label={m.label}
						onclick={() => {
							app.selVenue = m.key;
							app.openVenueSheet(m.key);
						}}
						onkeydown={(e) => {
							if (e.key === 'Enter') {
								app.selVenue = m.key;
								app.openVenueSheet(m.key);
							}
						}}
					>
						{#if m.sel}
							<circle class="selhalo" cx={m.x} cy={m.y} r={m.r + 11} />
							<circle class="selring" cx={m.x} cy={m.y} r={m.r + 5} />
						{/if}
						{#if m.ring}
							<circle class="ring" cx={m.x} cy={m.y} r="12" />
						{/if}
						<circle class="dot" cx={m.x} cy={m.y} r={m.r} />
						<text class="vlabel" x={m.x} y={m.y - m.r - 5} text-anchor="middle">{m.label}</text>
					</g>
				{/each}
			</g>
		</svg>
	</div>
	<div class="maplegend">
		<span><i style="background:var(--next)"></i>Nächstes Spiel</span>
		<span><i style="background:var(--brand)"></i>Kommend (je näher, desto größer)</span>
		<span><i style="background:var(--draw)"></i>Gespielt</span>
		<span><i style="background:var(--extra)"></i>Turnier / Freundschaft</span>
	</div>
</div>
