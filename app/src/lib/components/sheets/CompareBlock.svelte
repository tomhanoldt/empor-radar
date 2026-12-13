<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';
	import { compareRows } from '$lib/model/team';
	import Badge from '../Badge.svelte';

	interface Props {
		model: LeagueModel;
		a: string;
		b: string;
	}
	let { model, a, b }: Props = $props();
	const show = $derived(Boolean(model.teams[a] && model.teams[b]) && a !== b);
	const rows = $derived(show ? compareRows(model.standings, model.ratings, a, b) : []);
</script>

{#if show}
	<div class="section-t" style="margin-top:14px">Vergleich</div>
	<div class="cmp">
		<div class="cmp-head">
			<span class="cmp-a"><Badge team={model.team(a)} size={20} /> {model.team(a).name}</span>
			<span class="cmp-mid"></span>
			<span class="cmp-b">{model.team(b).name} <Badge team={model.team(b)} size={20} /></span>
		</div>
		{#each rows as r (r.label)}
			<div class="cmp-row">
				<span class="cmp-a" class:best={r.better === 1}>{r.a}</span>
				<span class="cmp-mid">{r.label}</span>
				<span class="cmp-b" class:best={r.better === -1}>{r.b}</span>
			</div>
		{/each}
	</div>
{/if}
