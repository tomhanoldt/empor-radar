<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';
	import type { DecoratedMatch } from '$lib/model/types';
	import { tableRow } from '$lib/model/standings';
	import { teamForm, teamKpis, teamNote, teamRank } from '$lib/model/team';
	import { difficulty, diffLabel, confLabel } from '$lib/model/format';
	import { DOW, localTime } from '$lib/model/time';
	import Badge from '../Badge.svelte';
	import VenueLink from '../VenueLink.svelte';
	import ExtLink from '../ExtLink.svelte';
	import SheetHeader from './SheetHeader.svelte';
	import OddsBig from './OddsBig.svelte';
	import StrengthBlock from './StrengthBlock.svelte';
	import Explain from './Explain.svelte';
	import GamesBlock from './GamesBlock.svelte';

	interface Props {
		model: LeagueModel;
		teamKey: string;
	}
	let { model, teamKey }: Props = $props();

	const meta = $derived(model.team(teamKey));
	const t = $derived(tableRow(model.standings, teamKey));
	const pos = $derived(teamRank(model.standings, teamKey).pos);
	const form = $derived(teamForm(model.league, model.matches, teamKey));
	const kpis = $derived(teamKpis(model.standings, teamKey));
	const homeVenue = $derived(model.teamVenue(teamKey));

	const duel = $derived.by<DecoratedMatch | undefined>(() => {
		if (teamKey === 'empor') return undefined;
		const games = model.matches
			.filter((m) => m.home === teamKey || m.away === teamKey)
			.sort((a, b) => a.dt.getTime() - b.dt.getTime());
		return games.find((m) => !m.score) ?? games[0];
	});
	const duelEv = $derived(duel && !duel.score ? model.emporView(duel) : null);
	const stars = [1, 2, 3, 4, 5];
</script>

<SheetHeader>
	<Badge team={meta} size={38} />
	<h3>{meta.name}</h3>
</SheetHeader>
<div class="body">
	<div class="statgrid">
		<div class="stat">
			<div class="v">{pos || '–'}.</div>
			<div class="k">Platz</div>
		</div>
		<div class="stat">
			<div class="v">{t.g * 3 + t.u}</div>
			<div class="k">Punkte</div>
		</div>
		<div class="stat">
			<div class="v">{t.gf}:{t.ga}</div>
			<div class="k">Tore</div>
		</div>
		<div class="stat">
			<div class="v">{t.sp}</div>
			<div class="k">Spiele</div>
		</div>
	</div>

	<div class="section-t">Form {form.length ? '' : '(noch keine Ergebnisse)'}</div>
	<div class="form">
		{#if form.length}
			{#each form as f, i (i)}<b class={f.r} title={f.txt}>{f.r}</b>{/each}
		{:else}
			<b class="x">–</b>
		{/if}
	</div>

	<div class="note">{teamNote(model.standings, teamKey)}</div>

	{#if homeVenue && model.venues[homeVenue]}
		<div class="section-t">Heimspielort</div>
		<div class="kv">
			<span>Platz</span>
			<b><VenueLink venues={model.venues} venueKey={homeVenue} /></b>
		</div>
	{/if}

	{#if kpis.length}
		<div class="section-t">Kennzahlen</div>
		{#each kpis as kpi (kpi.label)}
			<div class="kv"><span>{kpi.label}</span><b>{kpi.value}</b></div>
		{/each}
	{/if}

	<StrengthBlock {model} {teamKey} />

	{#if teamKey !== 'empor' && duel}
		<div class="section-t">Empor gegen {meta.name}</div>
		<div class="kv">
			<span>Termin</span>
			<b>
				{DOW[duel.dt.getDay()]}
				{duel.dt.getDate()}.{duel.dt.getMonth() + 1}.{duel.dt.getFullYear()}{duel.time
					? ' · ' + localTime(duel.date, duel.time)
					: ''}
			</b>
		</div>
		<div class="kv">
			<span>Ort</span>
			<b>
				{duel.home === 'empor' ? 'Heim' : 'Auswärts'} ·
				<VenueLink venues={model.venues} venueKey={duel.venue} />
			</b>
		</div>
		{#if duel.score}
			<div class="kv"><span>Ergebnis</span><b>{duel.score[0]}:{duel.score[1]}</b></div>
		{:else if duelEv}
			<div class="section-t" style="margin-top:14px">Gewinnchance (Empor)</div>
			<OddsBig w={duelEv.win} d={duelEv.draw} l={duelEv.loss} />
			<div class="kv">
				<span>Schwierigkeit</span>
				<b>
					{diffLabel(duelEv.win)}
					<span class="diff" style="vertical-align:middle">
						{#each stars as n (n)}<s class:on={n <= difficulty(duelEv.win)}></s>{/each}
					</span>
				</b>
			</div>
			<div class="kv">
				<span>Erwartetes Ergebnis</span><b>{duelEv.exp[0]}:{duelEv.exp[1]} (Modell)</b>
			</div>
			<div class="kv"><span>Verlässlichkeit</span><b>{confLabel(duelEv.games)}</b></div>
		{/if}
	{/if}

	{#if teamKey !== 'empor'}
		<Explain {model} />
	{/if}

	<GamesBlock {model} {teamKey} />

	<ExtLink href={model.fussballUrl(teamKey)} label="Zur Mannschaft" />
</div>
