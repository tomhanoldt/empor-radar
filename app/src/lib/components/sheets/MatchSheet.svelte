<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';
	import type { MatchLike } from '$lib/model/types';
	import { difficulty, diffLabel, confLabel } from '$lib/model/format';
	import { DOW, localTime, parseDate } from '$lib/model/time';
	import { getAppState } from '$lib/state.svelte';
	import Badge from '../Badge.svelte';
	import VenueLink from '../VenueLink.svelte';
	import ExtLink from '../ExtLink.svelte';
	import SheetHeader from './SheetHeader.svelte';
	import OddsBig from './OddsBig.svelte';
	import CompareBlock from './CompareBlock.svelte';
	import Explain from './Explain.svelte';

	interface Props {
		model: LeagueModel;
		match: MatchLike;
	}
	let { model, match }: Props = $props();
	const app = getAppState();

	const valid = $derived(Boolean(model.teams[match.home] && model.teams[match.away]));
	const hasEmpor = $derived(match.home === 'empor' || match.away === 'empor');
	const opp = $derived(hasEmpor ? (match.home === 'empor' ? match.away : match.home) : null);
	const d = $derived(match.dt ?? (match.date ? parseDate(match.date) : new Date()));
	const ev = $derived(!match.score && hasEmpor ? model.emporView(match) : null);
	const p = $derived(
		!match.score && !hasEmpor && valid ? model.predict(match.home, match.away) : null
	);
	const stars = [1, 2, 3, 4, 5];
</script>

{#if valid}
	<SheetHeader>
		<h3 style="font-size:15.5px;display:flex;align-items:center;gap:7px;flex-wrap:wrap">
			<Badge team={model.team(match.home)} size={22} />
			{model.team(match.home).name}
			<span class="vs-dash">–</span>
			<Badge team={model.team(match.away)} size={22} />
			{model.team(match.away).name}
		</h3>
	</SheetHeader>
	<div class="body">
		<div class="kv">
			<span>Termin</span>
			<b>
				{DOW[d.getDay()]}
				{d.getDate()}.{d.getMonth() + 1}.{d.getFullYear()}{match.time
					? ' · ' + localTime(match.date ?? '', match.time)
					: ''}
			</b>
		</div>
		{#if match.venue}
			<div class="kv">
				<span>Ort</span><b><VenueLink venues={model.venues} venueKey={match.venue} /></b>
			</div>
		{/if}

		{#if match.score}
			<div class="kv"><span>Ergebnis</span><b>{match.score[0]}:{match.score[1]}</b></div>
		{:else if ev}
			<div class="section-t" style="margin-top:14px">Gewinnchance (Empor)</div>
			<OddsBig w={ev.win} d={ev.draw} l={ev.loss} />
			<div class="kv">
				<span>Schwierigkeit</span>
				<b>
					{diffLabel(ev.win)}
					<span class="diff" style="vertical-align:middle">
						{#each stars as n (n)}<s class:on={n <= difficulty(ev.win)}></s>{/each}
					</span>
				</b>
			</div>
			<div class="kv"><span>Erwartetes Ergebnis</span><b>{ev.exp[0]}:{ev.exp[1]} (Modell)</b></div>
			<div class="kv"><span>Verlässlichkeit</span><b>{confLabel(ev.games)}</b></div>
		{:else if p}
			<div class="section-t" style="margin-top:14px">Gewinnchance</div>
			<OddsBig
				w={p.pH}
				d={p.pD}
				l={p.pA}
				keyW="{model.team(match.home).short} Sieg"
				keyD="Unent."
				keyA="{model.team(match.away).short} Sieg"
			/>
			<div class="kv"><span>Erwartetes Ergebnis</span><b>{p.exp[0]}:{p.exp[1]} (Modell)</b></div>
			<div class="kv"><span>Verlässlichkeit</span><b>{confLabel(p.games)}</b></div>
		{/if}

		{#if hasEmpor && opp}
			<CompareBlock {model} a="empor" b={opp} />
		{:else}
			<CompareBlock {model} a={match.home} b={match.away} />
		{/if}

		<div class="section-t" style="margin-top:14px">Mannschaften</div>
		<div class="gmlist">
			{#each [match.home, match.away] as k (k)}
				<div
					class="gm"
					role="button"
					tabindex="0"
					onclick={() => {
						app.openTeam(k);
					}}
					onkeydown={(e) => {
						if (e.key === 'Enter') app.openTeam(k);
					}}
				>
					<span class="gm-loc">{match.home === k ? 'H' : 'A'}</span>
					<span class="gm-opp"><Badge team={model.team(k)} size={20} /> {model.team(k).name}</span>
					<span class="gm-res r-up">Details ›</span>
				</div>
			{/each}
		</div>

		<ExtLink href={match.url} label="Zum Spiel" />
		<Explain {model} />
	</div>
{/if}
