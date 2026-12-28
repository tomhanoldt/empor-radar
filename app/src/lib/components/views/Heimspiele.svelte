<script lang="ts">
	import type { HomeGames } from '$schema/data-contract';
	import {
		HOME_RESULT_DAYS,
		HOME_WINDOW_DAYS,
		recentHomeGames,
		upcomingHomeGames
	} from '$lib/model/homegames';
	import type { HomeGameDay, HomeGameRow } from '$lib/model/homegames';
	import { fmtDay, localTime } from '$lib/model/time';
	import { getAppState } from '$lib/state.svelte';
	import CompTag from '../CompTag.svelte';
	import Icon from '../Icon.svelte';

	interface Props {
		homeGames: HomeGames;
	}
	let { homeGames }: Props = $props();
	const app = getAppState();

	const days = $derived(upcomingHomeGames(homeGames.games, app.now));
	const recent = $derived(recentHomeGames(homeGames.games, app.now));
	const route = $derived(
		`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(homeGames.venue.address)}`
	);
</script>

{#snippet body(g: HomeGameRow)}
	<span class="hg-time">
		{#if g.live}
			<span class="lg-live"><span class="dot"></span>Live</span>
		{/if}
		{g.time ? localTime(g.date, g.time) : 'offen'}
	</span>
	<span class="hg-main">
		<span class="hg-teams">
			{g.home}
			<span class="hg-vs">{g.away === null ? '·' : 'gegen'}</span>
			{g.away ?? 'Kinderfestival'}
		</span>
		<span class="hg-meta">
			<CompTag label={g.ageClass} />
			<span>{g.comp}</span>
			{#if g.pitch}
				<span class="hg-pitch"><Icon name="pin" size={13} /> {g.pitch}</span>
			{/if}
		</span>
	</span>
	{#if g.done && g.away !== null}
		<span
			class="hg-score"
			class:open={!g.score}
			title={g.score ? undefined : 'Kein Ergebnis veröffentlicht'}
		>
			{g.score ? g.score.join(':') : '–:–'}
			{#if g.scoreNote}<small>{g.scoreNote}</small>{/if}
		</span>
	{/if}
{/snippet}

{#snippet dayList(day: HomeGameDay)}
	<h3 class="lg-day">{fmtDay(day.date)}</h3>
	{#each day.games as g, i (i)}
		{#if g.url}
			<a
				class="hg-row"
				class:live={g.live}
				href={g.url}
				target="_blank"
				rel="noopener"
				title="Zum Spiel"
			>
				{@render body(g)}
				<span class="hg-ext"><Icon name="ext" size={14} /></span>
			</a>
		{:else}
			<div class="hg-row" class:live={g.live}>{@render body(g)}</div>
		{/if}
	{/each}
{/snippet}

<div class="panel hg">
	<div class="ph">
		<h2>Heimspiele</h2>
		<a class="hint hg-route" href={route} target="_blank" rel="noopener">
			<Icon name="pin" size={13} />
			{homeGames.venue.name}
		</a>
	</div>
	{#each days as day (day.date)}
		{@render dayList(day)}
	{:else}
		<p class="lg-empty">
			In den nächsten {HOME_WINDOW_DAYS} Tagen ist hier kein Spiel angesetzt.
		</p>
	{/each}
	<p class="hg-note">
		Alle Mannschaften des Vereins, nächste {HOME_WINDOW_DAYS} Tage. Ansetzungen können sich noch ändern.
	</p>
</div>

{#if recent.length > 0}
	<div class="panel hg">
		<div class="ph">
			<h2>Ergebnisse</h2>
			<span class="hint">letzte {HOME_RESULT_DAYS} Tage</span>
		</div>
		{#each recent as day (day.date)}
			{@render dayList(day)}
		{/each}
	</div>
{/if}
