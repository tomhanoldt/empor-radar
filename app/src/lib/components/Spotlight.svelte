<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';
	import { isExtra } from '$lib/model/schedule';
	import { DOW, MONTH, localTime, matchInstant, pad2 } from '$lib/model/time';
	import { diffLabel, pct } from '$lib/model/format';
	import { getAppState } from '$lib/state.svelte';
	import Badge from './Badge.svelte';
	import ExtraBadge from './ExtraBadge.svelte';
	import CompTag from './CompTag.svelte';
	import Icon from './Icon.svelte';
	import VenueLink from './VenueLink.svelte';

	interface Props {
		model: LeagueModel;
	}
	let { model }: Props = $props();
	const app = getAppState();

	const next = $derived(model.firstUpcoming());

	// live countdown pill, recomputed every second via app.now
	const GAMEDUR = 48e5;
	const countdown = $derived.by(() => {
		if (!next?.time) return null;
		const kick = matchInstant(next.date, next.time).getTime();
		const diff = kick - app.now;
		if (diff > 0) {
			let txt: string;
			if (diff > 864e5) {
				const hT = Math.ceil(diff / 36e5);
				const d = Math.floor(hT / 24);
				const h = hT % 24;
				txt = `${String(d)} ${d === 1 ? 'Tag' : 'Tage'} ${pad2(h)} Std`;
			} else {
				const h = Math.floor(diff / 36e5);
				const m = Math.floor((diff % 36e5) / 6e4);
				txt = `${pad2(h)} Std ${pad2(m)} Min`;
			}
			return { state: diff < 36e5 ? 'soon' : 'count', txt } as const;
		}
		if (diff > -GAMEDUR) return { state: 'live', txt: '' } as const;
		return { state: 'done', txt: '' } as const;
	});

	const ev = $derived(next && !isExtra(next) ? model.emporView(next) : null);

	function openNext() {
		if (!next) return;
		if (isExtra(next)) app.openExtra(model.extra.indexOf(next));
		else app.openMatch(next);
	}
</script>

<div id="spotMount">
	{#if !next}
		<div class="spot">
			<span class="spot-eyebrow">Saison</span>
			<div class="match" style="margin-top:12px">Keine weiteren Spiele geplant.</div>
		</div>
	{:else if isExtra(next)}
		<div
			class="spot"
			style="cursor:pointer"
			title="Für Details tippen"
			role="button"
			tabindex="0"
			onclick={openNext}
			onkeydown={(e) => {
				if (e.key === 'Enter') openNext();
			}}
		>
			<div class="spot-head">
				<span class="spot-eyebrow"><b></b> Nächstes · {next.comp}</span>
			</div>
			<div class="match">
				{#if next.empHome === null}
					<span class="team"><ExtraBadge name={next.opp} size={30} /> {next.opp}</span>
				{:else}
					<span class="team">
						<Badge team={model.team('empor')} size={30} />
						{model.team('empor').name}
					</span>
					<span class="vs">gegen</span>
					<span class="team"><ExtraBadge name={next.opp} size={30} /> {next.opp}</span>
				{/if}
			</div>
			<div class="spot-grid">
				<div class="when">
					<span>
						<Icon name="cal" size={15} />
						{DOW[next.dt.getDay()]}, {next.dt.getDate()}. {MONTH[next.dt.getMonth()]}
						{next.dt.getFullYear()}
					</span>
					{#if next.time}
						<span><Icon name="clock" size={15} /> {localTime(next.date, next.time)}</span>
					{/if}
					{#if countdown}
						<span
							class="cd-pill"
							class:soon={countdown.state === 'soon'}
							class:live={countdown.state === 'live'}
							class:done={countdown.state === 'done'}
						>
							{#if countdown.state === 'live'}
								<span class="cd-dot"></span> Live
							{:else if countdown.state === 'done'}
								<Icon name="check" size={14} /> Beendet
							{:else}
								<Icon name="clock" size={14} />
								<span class="cd-lab">Anpfiff in</span>
								<span class="cd-n">{countdown.txt}</span>
							{/if}
						</span>
					{/if}
				</div>
				<div class="spot-xmeta">
					<CompTag label={next.comp} />
					{#if next.note}<span class="xnote">{next.note}</span>{/if}
				</div>
			</div>
			<div class="cta">
				<VenueLink venues={model.venues} venueKey={next.venue} variant="btn" stop />
			</div>
		</div>
	{:else if ev}
		<div
			class="spot"
			style="cursor:pointer"
			title="Für Prognose-Details tippen"
			role="button"
			tabindex="0"
			onclick={openNext}
			onkeydown={(e) => {
				if (e.key === 'Enter') openNext();
			}}
		>
			<div class="spot-head">
				<span class="spot-eyebrow"><b></b> Nächstes Spiel · {diffLabel(ev.win)}</span>
				<CompTag label="Ligaspiel" />
			</div>
			<div class="match">
				<span
					class="team"
					style="cursor:pointer"
					role="button"
					tabindex="0"
					onclick={(e) => {
						e.stopPropagation();
						app.openTeam(next.home);
					}}
					onkeydown={(e) => {
						if (e.key === 'Enter') {
							e.stopPropagation();
							app.openTeam(next.home);
						}
					}}
				>
					<Badge team={model.team(next.home)} size={30} />
					{model.team(next.home).name}
				</span>
				<span class="vs">gegen</span>
				<span
					class="team"
					style="cursor:pointer"
					role="button"
					tabindex="0"
					onclick={(e) => {
						e.stopPropagation();
						app.openTeam(next.away);
					}}
					onkeydown={(e) => {
						if (e.key === 'Enter') {
							e.stopPropagation();
							app.openTeam(next.away);
						}
					}}
				>
					<Badge team={model.team(next.away)} size={30} />
					{model.team(next.away).name}
				</span>
			</div>
			<div class="spot-grid">
				<div class="when">
					<span>
						<Icon name="cal" size={15} />
						{DOW[next.dt.getDay()]}, {next.dt.getDate()}. {MONTH[next.dt.getMonth()]}
						{next.dt.getFullYear()}
					</span>
					{#if next.time}
						<span><Icon name="clock" size={15} /> {localTime(next.date, next.time)}</span>
					{/if}
					{#if countdown}
						<span
							class="cd-pill"
							class:soon={countdown.state === 'soon'}
							class:live={countdown.state === 'live'}
							class:done={countdown.state === 'done'}
						>
							{#if countdown.state === 'live'}
								<span class="cd-dot"></span> Live
							{:else if countdown.state === 'done'}
								<Icon name="check" size={14} /> Beendet
							{:else}
								<Icon name="clock" size={14} />
								<span class="cd-lab">Anpfiff in</span>
								<span class="cd-n">{countdown.txt}</span>
							{/if}
						</span>
					{/if}
				</div>
				<div class="spot-odds">
					<div class="odds-labels"><span>Sieg</span><span>Unent.</span><span>Nieder.</span></div>
					<div class="odds" title="Für Prognose-Details tippen">
						<div class="w" style="flex:{Math.max(ev.win, 0.06)}">{pct(ev.win)}%</div>
						<div class="d" style="flex:{Math.max(ev.draw, 0.06)}">{pct(ev.draw)}%</div>
						<div class="l" style="flex:{Math.max(ev.loss, 0.06)}">{pct(ev.loss)}%</div>
					</div>
				</div>
			</div>
			<div class="cta">
				<VenueLink venues={model.venues} venueKey={next.venue} variant="btn" stop />
				<button
					class="btn ghost"
					onclick={(e) => {
						e.stopPropagation();
						openNext();
					}}
				>
					Head 2 Head
				</button>
			</div>
		</div>
	{/if}
</div>
