<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';
	import { DOW, localTime } from '$lib/model/time';
	import Badge from '../Badge.svelte';
	import ExtraBadge from '../ExtraBadge.svelte';
	import VenueLink from '../VenueLink.svelte';
	import ExtLink from '../ExtLink.svelte';
	import SheetHeader from './SheetHeader.svelte';

	interface Props {
		model: LeagueModel;
		index: number;
	}
	let { model, index }: Props = $props();
	const x = $derived(model.extra[index]);
</script>

{#if x}
	<SheetHeader>
		{#if x.empHome === null}
			<ExtraBadge name={x.opp} size={38} />
			<h3>{x.opp}</h3>
		{:else}
			<Badge team={model.team('empor')} size={30} />
			<h3 style="font-size:15.5px;display:flex;align-items:center;gap:7px;flex-wrap:wrap">
				{model.team('empor').name}
				<span class="vs-dash">–</span>
				<ExtraBadge name={x.opp} size={22} />
				{x.opp}
			</h3>
		{/if}
	</SheetHeader>
	<div class="body">
		<div class="kv"><span>Art</span><b>{x.comp}</b></div>
		{#if x.empHome !== null}
			<div class="kv"><span>Heim / Auswärts</span><b>{x.empHome ? 'Heim' : 'Auswärts'}</b></div>
		{/if}
		<div class="kv">
			<span>Termin</span>
			<b>
				{DOW[x.dt.getDay()]}
				{x.dt.getDate()}.{x.dt.getMonth() + 1}.{x.dt.getFullYear()}{x.time
					? ' · ' + localTime(x.date, x.time)
					: ''}
			</b>
		</div>
		{#if x.venue}
			<div class="kv">
				<span>Ort</span><b><VenueLink venues={model.venues} venueKey={x.venue} /></b>
			</div>
		{/if}
		{#if x.score}
			<div class="kv"><span>Ergebnis</span><b>{x.score[0]}:{x.score[1]}</b></div>
		{/if}
		{#if x.note}
			<div class="note" style="margin-top:12px">{x.note}</div>
		{/if}
		<ExtLink href={x.url} label="Zum Spiel" />
	</div>
{/if}
