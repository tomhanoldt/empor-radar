<script lang="ts">
	import type { HomeGames } from '$schema/data-contract';
	import {
		HOME_RESULT_DAYS,
		HOME_WINDOW_DAYS,
		recentHomeGames,
		upcomingHomeGames
	} from '$lib/model/homegames';
	import type { HomeGameRow } from '$lib/model/homegames';
	import { DOW, MONTH, localTime, parseDate } from '$lib/model/time';
	import { getAppState } from '$lib/state.svelte';
	import CompTag from '../CompTag.svelte';
	import ExtraBadge from '../ExtraBadge.svelte';
	import Icon from '../Icon.svelte';
	import NextMark from '../NextMark.svelte';
	import NowSep from '../NowSep.svelte';

	interface Props {
		homeGames: HomeGames;
	}
	let { homeGames }: Props = $props();
	const app = getAppState();

	const upcoming = $derived(upcomingHomeGames(homeGames.games, app.now));
	const recent = $derived(recentHomeGames(homeGames.games, app.now));
	/** The next kickoff - like in the league schedule, a running match is not "next". */
	const next = $derived(upcoming.find((g) => !g.live));
	/** Changes when a match ends or the next one moves up - not with every status tick. */
	const boundary = $derived.by(() => {
		const first = upcoming[0];
		return `${String(recent.length)}|${first ? first.date + first.time + first.home : ''}`;
	});
	const route = $derived(
		`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(homeGames.venue.address)}`
	);

	let boxEl = $state<HTMLElement>();
	let openEl = $state<HTMLElement>();

	/** Puts the next match at the top of the box, the played ones above it. The box shrinks to a short
	 *  upcoming part (and that part fills the box), else the played matches would push into view. */
	function showNext() {
		if (!boxEl || !openEl) return;
		boxEl.style.height = openEl.style.minHeight = '';
		if (recent.length === 0) return;
		const height = `${String(Math.min(boxEl.clientHeight, Math.max(220, openEl.offsetHeight)))}px`;
		boxEl.style.height = openEl.style.minHeight = height;
		boxEl.scrollTop = openEl.offsetTop;
	}
	let width = window.innerWidth;
	/** Only a new width re-wraps the rows. Phones also fire this when the address bar slides away,
	 *  which must not pull a reader out of the played matches. */
	function onResize() {
		if (window.innerWidth === width) return;
		width = window.innerWidth;
		showNext();
	}
	$effect(() => {
		if (boundary) requestAnimationFrame(showNext);
	});
</script>

<svelte:window onresize={onResize} />

{#snippet row(g: HomeGameRow)}
	{@const dt = parseDate(g.date)}
	<svelte:element
		this={g.url ? 'a' : 'div'}
		class="mrow hg-row"
		class:next={g === next}
		class:live={g.live}
		{...g.url ? { href: g.url, target: '_blank', rel: 'noopener', title: 'Zum Spiel' } : {}}
	>
		<div class="mdate">
			<span class="dow">{DOW[dt.getDay()]}</span>
			<span class="d">{dt.getDate()}</span>
			<span class="mo">{MONTH[dt.getMonth()]}</span>
		</div>
		<div class="mmain">
			<div class="mopp">
				<ExtraBadge name={g.opp} size={24} /><span class="oname">{g.opp}</span>
			</div>
			<div class="mmeta">
				<span class="ha home">{g.team}</span>
				<span class="mtime">
					<Icon name="clock" size={13} />
					{g.time ? localTime(g.date, g.time) : 'offen'}
				</span>
				<CompTag label={g.comp} />
				{#if g.pitch}
					<span class="mvenue"><Icon name="pin" size={13} /> {g.pitch}</span>
				{/if}
			</div>
		</div>
		<div class="mright">
			{#if g.own}
				{@const [us, them] = g.own}
				<div class="score {us > them ? 'win' : us < them ? 'loss' : 'draw'}">{us}:{them}</div>
				{#if g.scoreNote}<small class="hg-note">{g.scoreNote}</small>{/if}
			{:else if g.live}
				<span class="lg-live"><span class="dot"></span>Live</span>
			{:else if g === next}
				<NextMark />
			{:else if g.done && g.away !== null}
				<span class="hg-open" title="Kein Ergebnis veröffentlicht">–:–</span>
			{/if}
		</div>
	</svelte:element>
{/snippet}

<div class="panel hg">
	<div class="ph">
		<h2>Heimspiele</h2>
		<a class="hint hg-route" href={route} target="_blank" rel="noopener">
			<Icon name="pin" size={13} />
			{homeGames.venue.name}
		</a>
	</div>
	<div class="mlist hg-box" bind:this={boxEl}>
		{#each recent as g, i (i)}
			{@render row(g)}
		{/each}
		<div bind:this={openEl}>
			{#if recent.length > 0}<NowSep />{/if}
			{#each upcoming as g, i (i)}
				{@render row(g)}
			{:else}
				<p class="lg-empty">
					In den nächsten {HOME_WINDOW_DAYS} Tagen ist hier kein Spiel angesetzt.
				</p>
			{/each}
		</div>
	</div>
	<p class="hg-foot">
		Alle Mannschaften des Vereins, nächste {HOME_WINDOW_DAYS} Tage. Ansetzungen können sich noch ändern.
		{#if recent.length > 0}Hochscrollen zeigt die letzten {HOME_RESULT_DAYS} Tage.{/if}
	</p>
</div>
