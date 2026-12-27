<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';
	import { getAppState } from '$lib/state.svelte';
	import Badge from '../Badge.svelte';
	import ExtraBadge from '../ExtraBadge.svelte';
	import Icon from '../Icon.svelte';
	import VenueLink from '../VenueLink.svelte';
	import SheetHeader from './SheetHeader.svelte';
	import { localTime } from '$lib/model/time';

	interface Props {
		model: LeagueModel;
		venueKey: string;
	}
	let { model, venueKey }: Props = $props();
	const app = getAppState();

	const venue = $derived(model.venues[venueKey]);
	const leagueHere = $derived(model.matches.filter((m) => m.venue === venueKey));
	const extraHere = $derived(model.extra.filter((x) => x.venue === venueKey));

	const isMobile = () =>
		typeof window !== 'undefined' && window.matchMedia('(max-width:820px)').matches;

	function pickMatch(mi: number) {
		app.closeOv();
		app.selMatch = mi;
		app.selVenue = model.matches[mi]?.venue ?? null;
		if (isMobile()) app.section = 'karte';
	}
	function pickExtra(xi: number) {
		app.closeOv();
		app.openExtra(xi);
	}
</script>

{#if venue}
	<SheetHeader>
		<span class="badge-logo" style="background:var(--brand)"><Icon name="pin" size={18} /></span>
		<h3>{venue.name}</h3>
	</SheetHeader>
	<div class="venue-popover">
		<div class="note" style="border-left-color:var(--next)">{venue.address}</div>
		<VenueLink venues={model.venues} {venueKey} variant="route" />

		{#if leagueHere.length}
			<div class="section-t">Empor-Spiele an diesem Ort</div>
			<div class="gmlist">
				{#each leagueHere as m (m.home + m.away + m.date)}
					{@const mi = model.matches.indexOf(m)}
					{@const emHome = m.home === 'empor'}
					{@const opp = emHome ? m.away : m.home}
					{@const kg = m.score ? (emHome ? m.score[0] : m.score[1]) : null}
					{@const og = m.score ? (emHome ? m.score[1] : m.score[0]) : null}
					{@const res = kg != null && og != null ? (kg > og ? 'S' : kg < og ? 'N' : 'U') : 'up'}
					<div
						class="gm"
						class:next={m.status === 'next'}
						role="button"
						tabindex="0"
						onclick={() => {
							pickMatch(mi);
						}}
						onkeydown={(e) => {
							if (e.key === 'Enter') pickMatch(mi);
						}}
					>
						<span class="gm-loc">{emHome ? 'H' : 'A'}</span>
						<span class="gm-opp">
							<Badge team={model.team(opp)} size={20} />
							{model.team(opp).name}
						</span>
						<span class="gm-res r-{res}">
							{#if kg != null && og != null}{kg}:{og}{:else}{m.dt.getDate()}.{m.dt.getMonth() +
									1}.{/if}
						</span>
					</div>
				{/each}
			</div>
		{/if}

		{#if extraHere.length}
			<div class="section-t">Turniere / weitere Spiele</div>
			<div class="gmlist">
				{#each extraHere as x (x.date + x.opp)}
					{@const xi = model.extra.indexOf(x)}
					{@const loc = x.empHome === null ? '·' : x.empHome ? 'H' : 'A'}
					<div
						class="gm"
						role="button"
						tabindex="0"
						onclick={() => {
							pickExtra(xi);
						}}
						onkeydown={(e) => {
							if (e.key === 'Enter') pickExtra(xi);
						}}
					>
						<span class="gm-loc">{loc}</span>
						<span class="gm-opp"><ExtraBadge name={x.opp} size={20} /> {x.opp}</span>
						<span class="gm-res">
							{#if x.score}{x.score[0]}:{x.score[1]}{:else if x.time}{localTime(
									x.date,
									x.time
								)}{:else}{x.dt.getDate()}.{x.dt.getMonth() + 1}.{/if}
						</span>
					</div>
				{/each}
			</div>
		{/if}

		{#if !leagueHere.length && !extraHere.length}
			<div style="color:var(--muted)">Keine Spiele.</div>
		{/if}
	</div>
{/if}
