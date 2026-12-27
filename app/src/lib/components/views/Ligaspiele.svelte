<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';
	import type { LeagueGameRow } from '$lib/model/types';
	import { lgMatchTeam } from '$lib/model/leaguegames';
	import { fmtDay, localTime } from '$lib/model/time';
	import { pct } from '$lib/model/format';
	import { getAppState } from '$lib/state.svelte';
	import Badge from '../Badge.svelte';

	interface Props {
		model: LeagueModel;
	}
	let { model }: Props = $props();
	const app = getAppState();

	type Item =
		| { t: 'sep' }
		| { t: 'day'; date: string | undefined }
		| { t: 'row'; g: LeagueGameRow; i: number };

	const FILTERS = [
		{ id: 'all', label: 'Alle' },
		{ id: 'upcoming', label: 'Kommend' },
		{ id: 'played', label: 'Gespielt' }
	];

	const rendered = $derived.by<Item[]>(() => {
		let list = model.leagueGames();
		if (app.lgFilter === 'upcoming') list = list.filter((g) => !g.played);
		else if (app.lgFilter === 'played') list = list.filter((g) => g.played);
		const q = app.lgQuery;
		if (q)
			list = list.filter(
				(g) => lgMatchTeam(model.teams, g.home, q) || lgMatchTeam(model.teams, g.away, q)
			);
		const sepIndex = app.lgFilter === 'all' ? list.findIndex((g) => !g.done) : -1;
		const out: Item[] = [];
		let lastDate = ' ';
		list.forEach((g, i) => {
			if (i === sepIndex && sepIndex > 0) {
				out.push({ t: 'sep' });
				lastDate = '';
			}
			if (g.date !== lastDate) {
				lastDate = g.date ?? '';
				out.push({ t: 'day', date: g.date });
			}
			out.push({ t: 'row', g, i });
		});
		return out;
	});

	let mountEl = $state<HTMLDivElement | null>(null);
	function scrollToBoundary() {
		if (!mountEl) return;
		const sep = mountEl.querySelector<HTMLElement>('.lg-sep');
		mountEl.scrollTop = sep ? Math.max(0, sep.offsetTop - 4) : 0;
	}
	// jump to the played->upcoming boundary when the view opens or filter/query change
	$effect(() => {
		// depend on view/filter/query so the list re-jumps to the boundary when they change
		const trigger = `${app.section}|${app.lgFilter}|${app.lgQuery}`;
		if (trigger) requestAnimationFrame(scrollToBoundary);
	});

	function center(g: LeagueGameRow): string {
		return !g.played && g.time ? localTime(g.date ?? '', g.time) : '–';
	}
	function foreTitle(g: LeagueGameRow): string {
		const p = model.predict(g.home, g.away);
		return `${model.team(g.home).short} ${String(pct(p.pH))}% · Unent. ${String(pct(p.pD))}% · ${model.team(g.away).short} ${String(pct(p.pA))}%`;
	}
</script>

<div class="panel">
	<div class="ph">
		<h2>Ligaspiele</h2>
		<input
			class="lg-search"
			type="search"
			placeholder="Team suchen…"
			autocomplete="off"
			aria-label="Nach Team filtern"
			bind:value={app.lgQuery}
		/>
	</div>
	<div class="lgfilter">
		{#each FILTERS as f (f.id)}
			<button
				class:on={app.lgFilter === f.id}
				onclick={() => {
					app.lgFilter = f.id;
				}}
			>
				{f.label}
			</button>
		{/each}
	</div>
	<div id="lgMount" bind:this={mountEl}>
		{#if rendered.length === 0}
			<div class="lg-empty">Keine Spiele.</div>
		{:else}
			{#each rendered as item, idx (idx)}
				{#if item.t === 'sep'}
					<div class="lg-sep" title="Kommende Spiele">
						<span class="lab">
							<svg
								viewBox="0 0 28 24"
								fill="none"
								stroke="currentColor"
								stroke-width="3.4"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<path d="M5 5l7 7-7 7" />
								<path d="M15 5l7 7-7 7" />
							</svg>
						</span>
					</div>
				{:else if item.t === 'day'}
					<div class="lg-day">{fmtDay(item.date)}</div>
				{:else}
					{@const g = item.g}
					<div
						class="lg-row"
						class:emp={g.home === 'empor' || g.away === 'empor'}
						class:live={g.live}
						role="button"
						tabindex="0"
						onclick={() => {
							app.openMatch(g);
						}}
						onkeydown={(e) => {
							if (e.key === 'Enter') app.openMatch(g);
						}}
					>
						<span class="lg-h">
							<Badge team={model.team(g.home)} size={26} /><span class="lg-nm">
								{model.team(g.home).name}
							</span>
						</span>
						<span class="lg-vs">
							{#if g.live}
								<span class="lg-live"><span class="dot"></span>Live</span>
							{:else}
								{center(g)}
							{/if}
						</span>
						<span class="lg-a">
							<span class="lg-nm">{model.team(g.away).name}</span><Badge
								team={model.team(g.away)}
								size={26}
							/>
						</span>
						<span class="lg-right">
							{#if g.played && g.score}
								<span class="lg-score">{g.score[0]}:{g.score[1]}</span>
							{:else}
								{@const p = model.predict(g.home, g.away)}
								<span class="lg-fore">
									<span class="bar" title={foreTitle(g)}>
										<i class="w" style="width:{pct(p.pH)}%"></i>
										<i class="d" style="width:{pct(p.pD)}%"></i>
										<i class="l" style="width:{pct(p.pA)}%"></i>
									</span>
									<span class="lg-exp">{p.exp[0]}:{p.exp[1]}</span>
								</span>
							{/if}
						</span>
					</div>
				{/if}
			{/each}
		{/if}
	</div>
</div>
