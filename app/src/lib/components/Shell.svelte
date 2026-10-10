<script lang="ts">
	import { useData } from '$lib/data/queries';
	import LeagueSwitcher from './LeagueSwitcher.svelte';
	import type { League } from '$schema/data-contract';

	const query = useData();

	let selectedKey = $state<string | null>(null);

	const leagues = $derived(query.data?.leagues ?? []);
	const active = $derived<League | undefined>(
		leagues.find((l) => l.key === selectedKey) ?? leagues[0]
	);

	const teamName = (league: League, slug: string) => league.teams[slug]?.name ?? slug;
	const formatScore = (score: readonly [number, number] | null) =>
		score ? `${String(score[0])} : ${String(score[1])}` : '–';
</script>

<div class="mx-auto max-w-[1160px] px-[clamp(14px,3vw,26px)] pb-10">
	<header
		class="my-4 rounded-[22px] bg-linear-to-br from-[#1f57e0] to-[#0e2a72] px-[clamp(16px,3.2vw,26px)] py-5 text-white shadow-[0_18px_44px_rgba(18,42,107,0.34)]"
	>
		<p class="text-[11.5px] font-bold tracking-wider text-white/85 uppercase">
			{active?.kicker ?? 'D-Juniorinnen'}
		</p>
		<h1 class="mt-1 flex flex-wrap items-center gap-2.5 text-[clamp(22px,4.6vw,33px)] text-white">
			SV Empor Berlin
			{#if leagues.length > 0 && active}
				<LeagueSwitcher
					{leagues}
					activeKey={active.key}
					onselect={(key: string) => {
						selectedKey = key;
					}}
				/>
			{/if}
		</h1>
		{#if active}
			<p class="mt-1 text-[12.5px] text-white/80">
				Saison {active.meta.season} · Stand {active.meta.updated}
			</p>
		{/if}
	</header>

	{#if query.isPending}
		<p class="rounded-card bg-surface p-4 text-muted shadow-card" role="status">Lade Daten …</p>
	{:else if query.isError}
		<div class="rounded-card border border-loss bg-surface p-4 shadow-card" role="alert">
			<p class="font-semibold text-loss">Die Daten konnten nicht geladen werden.</p>
			<p class="mt-1 text-sm text-muted">{query.error.message}</p>
			<button
				type="button"
				class="mt-3 cursor-pointer rounded-lg bg-brand px-3 py-2 text-sm font-bold text-white"
				onclick={() => void query.refetch()}
			>
				Erneut versuchen
			</button>
		</div>
	{:else if !active || active.matches.length === 0}
		<p class="rounded-card bg-surface p-4 text-muted shadow-card">Keine Spiele vorhanden.</p>
	{:else}
		<section class="rounded-card border border-line bg-surface shadow-card">
			<h2 class="px-4 pt-4 pb-2 text-base">Spielplan</h2>
			<table class="w-full text-sm">
				<tbody>
					{#each active.matches as match (match.url)}
						<tr class="border-t border-line">
							<td class="px-4 py-2 whitespace-nowrap text-muted">{match.date} · {match.time}</td>
							<td class="px-2 py-2">
								{teamName(active, match.home)} – {teamName(active, match.away)}
							</td>
							<td class="px-4 py-2 text-right font-display font-semibold tabular-nums">
								{formatScore(match.score)}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</section>
	{/if}
</div>
