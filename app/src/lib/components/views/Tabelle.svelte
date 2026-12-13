<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';
	import type { TableViewRow } from '$lib/model/types';
	import { teamForm } from '$lib/model/team';
	import { getAppState } from '$lib/state.svelte';
	import Badge from '../Badge.svelte';
	import Icon from '../Icon.svelte';

	interface Props {
		model: LeagueModel;
	}
	let { model }: Props = $props();
	const app = getAppState();

	let sortKey = $state('pts');
	let sortDir = $state(-1);
	let showNote = $state(false);

	const SORT_VAL: Record<string, (t: TableViewRow) => number | string> = {
		pts: (t) => t.pts,
		gd: (t) => t.gd,
		gf: (t) => t.gf,
		sp: (t) => t.sp,
		g: (t) => t.g,
		u: (t) => t.u,
		v: (t) => t.v,
		name: (t) => model.team(t.team).name.toLowerCase()
	};

	const COLS: { label: string; key: string; cls?: string }[] = [
		{ label: '#', key: '', cls: 'pos' },
		{ label: 'Mannschaft', key: 'name', cls: 'name' },
		{ label: 'Sp', key: 'sp' },
		{ label: 'Diff', key: 'gd' },
		{ label: 'Pkt', key: 'pts' },
		{ label: 'S', key: 'g' },
		{ label: 'U', key: 'u' },
		{ label: 'N', key: 'v' },
		{ label: 'Tore', key: 'gf' },
		{ label: 'Form', key: '', cls: 'col-form' }
	];

	const base = $derived(model.tableView());
	// real rank is ALWAYS by points, no matter the sort
	const rank = $derived(
		new Map(
			[...base]
				.sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf)
				.map((t, i) => [t.team, i + 1] as const)
		)
	);
	const byPts = (t: TableViewRow): number => t.pts;
	const rows = $derived.by(() => {
		const f = SORT_VAL[sortKey] ?? byPts;
		const d = sortDir;
		return [...base].sort((a, b) => {
			const av = f(a);
			const bv = f(b);
			if (typeof av === 'string' || typeof bv === 'string')
				return d * String(av).localeCompare(String(bv));
			return d * (av - bv) || b.pts - a.pts || b.gd - a.gd || b.gf - a.gf;
		});
	});
	const warning = $derived(model.league.meta.dataWarning);

	function sortBy(key: string) {
		if (!key) return;
		if (sortKey === key) sortDir *= -1;
		else {
			sortKey = key;
			sortDir = key === 'name' ? 1 : -1;
		}
	}
	const arrow = (k: string) => (sortKey === k ? (sortDir < 0 ? ' ▾' : ' ▴') : '');
</script>

<div class="panel">
	<div class="ph">
		<h2>
			Tabelle
			{#if warning}
				<button
					class="warnbtn"
					aria-label="Datenhinweis"
					title={warning}
					onclick={() => (showNote = !showNote)}
				>
					<Icon name="warn" size={15} />
				</button>
			{/if}
		</h2>
		<span class="hint">Zeile antippen für Team-Details</span>
	</div>
	{#if warning && showNote}
		<div class="warn-note">{warning}</div>
	{/if}
	<div class="tbl-scroll">
		<table class="tab">
			<thead>
				<tr>
					{#each COLS as col (col.label)}
						<th
							class="{col.cls ?? ''}{col.key ? ' sortable' : ''}{sortKey === col.key && col.key
								? ' sorted'
								: ''}"
							onclick={() => {
								sortBy(col.key);
							}}
						>
							{col.label}{col.key ? arrow(col.key) : ''}
						</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows as t (t.team)}
					{@const form = teamForm(model.league, model.matches, t.team).slice(-4)}
					<tr
						class:us={t.team === 'empor'}
						onclick={() => {
							app.openTeam(t.team);
						}}
					>
						<td class="pos">{rank.get(t.team)}</td>
						<td class="name">
							<span class="tname">
								<Badge team={model.team(t.team)} size={26} />
								<span class="tnm">{model.team(t.team).name}</span>
							</span>
						</td>
						<td class="mono-num">{t.sp}</td>
						<td class="mono-num">{t.gd > 0 ? '+' : ''}{t.gd}</td>
						<td class="pts">{t.pts}</td>
						<td class="mono-num">{t.g}</td>
						<td class="mono-num">{t.u}</td>
						<td class="mono-num">{t.v}</td>
						<td class="mono-num">{t.gf}:{t.ga}</td>
						<td class="col-form">
							{#if form.length}
								<span class="tform">
									{#each form as f, i (i)}
										<i class={f.r} title={f.txt}>{f.r}</i>
									{/each}
								</span>
							{:else}
								<span class="tform-empty">–</span>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
