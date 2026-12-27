<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';
	import type { ScheduleItem } from '$lib/model/types';
	import { firstRueckKt, isExtra } from '$lib/model/schedule';
	import { DOW, MONTH, localTime } from '$lib/model/time';
	import { pct } from '$lib/model/format';
	import { venueLabel } from '$lib/model/venue';
	import { getAppState } from '$lib/state.svelte';
	import Badge from '../Badge.svelte';
	import ExtraBadge from '../ExtraBadge.svelte';
	import CompTag from '../CompTag.svelte';
	import Icon from '../Icon.svelte';
	import NextMark from '../NextMark.svelte';

	interface Props {
		model: LeagueModel;
	}
	let { model }: Props = $props();
	const app = getAppState();
	let listEl = $state<HTMLElement>();

	const hasExtra = $derived(model.extra.length > 0);
	const items = $derived<ScheduleItem[]>(
		(app.spFilter === 'liga' && hasExtra
			? [...model.matches]
			: [...model.matches, ...model.extra]
		).sort((a, b) => a.kt - b.kt)
	);
	const next = $derived(model.firstUpcoming());
	// kickoff of the first Rückrunde league game (separator inserted before it)
	const rueckKt = $derived(firstRueckKt(items));

	const isMobile = () =>
		typeof window !== 'undefined' && window.matchMedia('(max-width:820px)').matches;

	// Ported from the legacy layoutSchedule(): on desktop match the scroll box height to the map
	// panel beside it (the grid is align-items:start, so panels don't auto-equalize), and optionally
	// scroll the current (sel) or next game into the middle so it isn't buried under the played games.
	function layoutSchedule(center: boolean) {
		const box = listEl;
		if (!box) return;
		requestAnimationFrame(() => {
			const mapPanel = document.querySelector<HTMLElement>('.panel.mapwrap');
			if (window.matchMedia('(min-width:821px)').matches && mapPanel && mapPanel.offsetHeight > 0) {
				const ph = box.closest<HTMLElement>('.panel')?.querySelector<HTMLElement>('.ph');
				const h = Math.max(240, mapPanel.offsetHeight - (ph?.offsetHeight ?? 0) - 2);
				box.style.maxHeight = `${String(h)}px`;
			} else {
				box.style.maxHeight = '';
			}
			if (center) {
				const row =
					box.querySelector<HTMLElement>('.mrow.sel') ??
					box.querySelector<HTMLElement>('.mrow.next');
				if (row) {
					const br = box.getBoundingClientRect();
					const rr = row.getBoundingClientRect();
					box.scrollTop += rr.top - br.top - box.clientHeight / 2 + rr.height / 2;
				}
			}
		});
	}

	// Re-centre on first render and on every league / filter change. The key also carries the next
	// game's kickoff (stable across the 1 s status tick, but it appears once the async data arrives and
	// changes when the next game advances), so the first paint after load centres and routine ticks
	// don't — an open schedule is never yanked once a second.
	let lastLayoutKey = '';
	$effect(() => {
		const key = `${app.activeKey ?? ''}:${app.spFilter}:${String(next?.kt ?? '')}`;
		if (!listEl || key === lastLayoutKey) return;
		lastLayoutKey = key;
		layoutSchedule(true);
	});

	// Re-match the height (not re-centre) when the window resizes, so the side-by-side columns stay level.
	$effect(() => {
		const onResize = () => {
			layoutSchedule(false);
		};
		window.addEventListener('resize', onResize);
		return () => {
			window.removeEventListener('resize', onResize);
		};
	});

	function selectMatch(mi: number) {
		app.selMatch = mi;
		app.selVenue = model.matches[mi]?.venue ?? null;
		if (isMobile()) {
			app.section = 'karte';
			return;
		}
		// Desktop: keep the chosen row in view (nearest edge, smooth) as the legacy app did.
		requestAnimationFrame(() => {
			listEl
				?.querySelector<HTMLElement>('.mrow.sel')
				?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
		});
	}

	function scoreClass(kg: number, og: number) {
		return kg > og ? 'win' : kg < og ? 'loss' : 'draw';
	}
</script>

<div class="panel">
	<div class="ph">
		<h2>Spielplan</h2>
		<span class="hint">Tippen für Ort auf der Karte</span>
	</div>
	{#if hasExtra}
		<div class="lgfilter spfilter">
			<button
				class:on={app.spFilter === 'all'}
				onclick={() => {
					app.setSpFilter('all');
				}}
			>
				Alle
			</button>
			<button
				class:on={app.spFilter === 'liga'}
				onclick={() => {
					app.setSpFilter('liga');
				}}
			>
				Nur Liga
			</button>
		</div>
	{/if}
	<div class="mlist" bind:this={listEl}>
		{#each items as item, i (isExtra(item) ? 'x' + item.date + item.opp : 'm' + item.home + item.away + item.date)}
			{#if !isExtra(item) && item.rueck && item.kt === rueckKt && i > 0}
				<div class="mround-sep">Rückrunde</div>
			{/if}
			{#if isExtra(item)}
				<div
					class="mrow extra"
					class:next={item === next}
					role="button"
					tabindex="0"
					onclick={() => {
						app.openExtra(model.extra.indexOf(item));
					}}
					onkeydown={(e) => {
						if (e.key === 'Enter') app.openExtra(model.extra.indexOf(item));
					}}
				>
					<div class="mdate">
						<span class="dow">{DOW[item.dt.getDay()]}</span>
						<span class="d">{item.dt.getDate()}</span>
						<span class="mo">{MONTH[item.dt.getMonth()]}</span>
					</div>
					<div class="mmain">
						<div class="mopp">
							<ExtraBadge name={item.opp} size={24} /><span class="oname">{item.opp}</span>
						</div>
						<div class="mmeta">
							<CompTag label={item.comp} />
							{#if item.empHome !== null}
								<span class="ha {item.empHome ? 'home' : 'away'}">
									{item.empHome ? 'Heim' : 'Auswärts'}
								</span>
							{/if}
							{#if item.time}
								<span class="mtime">
									<Icon name="clock" size={13} />
									{localTime(item.date, item.time)}
								</span>
							{/if}
							{#if item.venue}
								<span class="mvenue">
									<Icon name="pin" size={13} />
									{venueLabel(model.venues, item.venue)}
								</span>
							{/if}
						</div>
					</div>
					<div class="mright">
						{#if item.played && item.score}
							{@const kg = item.empHome === false ? item.score[1] : item.score[0]}
							{@const og = item.empHome === false ? item.score[0] : item.score[1]}
							<div class="score {item.empHome === null ? 'draw' : scoreClass(kg, og)}">
								{kg}:{og}
							</div>
						{:else if item === next}
							<NextMark />
						{/if}
					</div>
				</div>
			{:else}
				{@const mi = model.matches.indexOf(item)}
				{@const emHome = item.home === 'empor'}
				{@const opp = emHome ? item.away : item.home}
				{@const ev = model.emporView(item)}
				<div
					class="mrow"
					class:sel={app.selMatch === mi}
					class:next={item === next}
					role="button"
					tabindex="0"
					onclick={() => {
						selectMatch(mi);
					}}
					onkeydown={(e) => {
						if (e.key === 'Enter') selectMatch(mi);
					}}
				>
					<div class="mdate">
						<span class="dow">{DOW[item.dt.getDay()]}</span>
						<span class="d">{item.dt.getDate()}</span>
						<span class="mo">{MONTH[item.dt.getMonth()]}</span>
					</div>
					<div class="mmain">
						<div class="mopp">
							<Badge team={model.team(opp)} size={24} />
							<span
								class="oname tname"
								role="button"
								tabindex="0"
								onclick={(e) => {
									e.stopPropagation();
									app.openTeam(opp);
								}}
								onkeydown={(e) => {
									if (e.key === 'Enter') {
										e.stopPropagation();
										app.openTeam(opp);
									}
								}}
							>
								{model.team(opp).name}
							</span>
						</div>
						<div class="mmeta">
							<span class="ha {emHome ? 'home' : 'away'}">{emHome ? 'Heim' : 'Auswärts'}</span>
							{#if item.time}
								<span class="mtime">
									<Icon name="clock" size={13} />
									{localTime(item.date, item.time)}
								</span>
							{/if}
							<span class="mvenue">
								<Icon name="pin" size={13} />
								{venueLabel(model.venues, item.venue)}
							</span>
						</div>
					</div>
					<div class="mright">
						{#if item.played && item.score}
							{@const kg = emHome ? item.score[0] : item.score[1]}
							{@const og = emHome ? item.score[1] : item.score[0]}
							<div class="score {scoreClass(kg, og)}">{kg}:{og}</div>
						{:else if item === next}
							<NextMark />
						{:else}
							<div
								class="mwin"
								title="Prognose-Details"
								role="button"
								tabindex="0"
								onclick={(e) => {
									e.stopPropagation();
									app.openMatch(item);
								}}
								onkeydown={(e) => {
									if (e.key === 'Enter') {
										e.stopPropagation();
										app.openMatch(item);
									}
								}}
							>
								<div class="bar">
									<i class="w" style="width:{pct(ev.win)}%"></i>
									<i class="d" style="width:{pct(ev.draw)}%"></i>
									<i class="l" style="width:{pct(ev.loss)}%"></i>
								</div>
								<span class="pct">{pct(ev.win)}%</span>
							</div>
						{/if}
					</div>
				</div>
			{/if}
		{/each}
	</div>
</div>
