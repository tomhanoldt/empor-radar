<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';
	import { strengthView } from '$lib/model/team';

	interface Props {
		model: LeagueModel;
		teamKey: string;
	}
	let { model, teamKey }: Props = $props();
	const s = $derived(strengthView(model.strengthOf(teamKey)));
</script>

<div class="section-t">Stärke – gegner-bereinigt</div>
<div class="kv">
	<span>Angriff</span>
	<b>{s.att}× <span style="color:var(--muted);font-weight:500">(1,00 = Ligaschnitt)</span></b>
</div>
<div class="kv">
	<span>Abwehr</span>
	<b
		>{s.def}×
		<span style="color:var(--muted);font-weight:500">(niedriger = weniger Gegentore)</span></b
	>
</div>
<div class="kv"><span>Datenbasis</span><b>{s.source}</b></div>
