<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';
	import type { MatchLike } from '$lib/model/types';
	import { teamGames } from '$lib/model/team';
	import { getAppState } from '$lib/state.svelte';
	import Badge from '../Badge.svelte';

	interface Props {
		model: LeagueModel;
		teamKey: string;
	}
	let { model, teamKey }: Props = $props();
	const app = getAppState();
	const games = $derived(teamGames(model.league, model.matches, teamKey));

	function toMatch(g: (typeof games)[number]): MatchLike {
		return {
			home: g.home ? teamKey : g.opp,
			away: g.home ? g.opp : teamKey,
			score: g.score,
			dt: g.dt,
			date: g.date,
			time: g.time,
			venue: g.venue,
			url: g.url
		};
	}
</script>

{#if games.length}
	<div class="section-t">Spiele ({games.length})</div>
	<div class="gmlist">
		{#each games as g, i (i)}
			{@const kg = g.home ? g.score?.[0] : g.score?.[1]}
			{@const og = g.home ? g.score?.[1] : g.score?.[0]}
			{@const res =
				g.played && kg != null && og != null ? (kg > og ? 'S' : kg < og ? 'N' : 'U') : 'up'}
			<div
				class="gm"
				role="button"
				tabindex="0"
				onclick={() => {
					app.openMatch(toMatch(g));
				}}
				onkeydown={(e) => {
					if (e.key === 'Enter') app.openMatch(toMatch(g));
				}}
			>
				<span class="gm-loc">{g.home ? 'H' : 'A'}</span>
				<span
					class="gm-opp"
					role="button"
					tabindex="0"
					onclick={(e) => {
						e.stopPropagation();
						app.openTeam(g.opp);
					}}
					onkeydown={(e) => {
						if (e.key === 'Enter') {
							e.stopPropagation();
							app.openTeam(g.opp);
						}
					}}
				>
					<Badge team={model.team(g.opp)} size={20} />
					{model.team(g.opp).name}
				</span>
				<span class="gm-res r-{res}">
					{#if g.played && kg != null && og != null}
						{kg}:{og}
					{:else if g.hasDate && g.dt}
						{g.dt.getDate()}.{g.dt.getMonth() + 1}.
					{:else}
						—
					{/if}
				</span>
			</div>
		{/each}
	</div>
{/if}
