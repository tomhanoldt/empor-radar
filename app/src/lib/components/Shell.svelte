<script lang="ts">
	import { untrack } from 'svelte';
	import { useData, useDistricts } from '$lib/data/queries';
	import { buildLeagueModel } from '$lib/model/league';
	import { AppState, HOME_KEY, setAppState } from '$lib/state.svelte';
	import type { League } from '$schema/data-contract';
	import LeagueSwitcher from './LeagueSwitcher.svelte';
	import Icon from './Icon.svelte';
	import Spotlight from './Spotlight.svelte';
	import Spielplan from './views/Spielplan.svelte';
	import Karte from './views/Karte.svelte';
	import Tabelle from './views/Tabelle.svelte';
	import Ligaspiele from './views/Ligaspiele.svelte';
	import Heimspiele from './views/Heimspiele.svelte';
	import Overlay from './Overlay.svelte';
	import '../styles/ported.css';

	const data = useData();
	const districts = useDistricts();
	const app = new AppState();
	setAppState(app);

	const available = (l: League) => Object.keys(l.teams).length > 0;
	const leagues = $derived(data.data?.leagues ?? []);
	const avail = $derived(leagues.filter(available));
	const activeLeague = $derived(
		avail.find((l) => l.key === (app.activeKey ?? 'd2')) ?? avail[0] ?? null
	);
	const model = $derived(activeLeague ? buildLeagueModel(activeLeague, app.now) : null);

	const homeGames = $derived(data.data?.homeGames ?? null);
	const showHome = $derived(app.activeKey === HOME_KEY && homeGames !== null);
	const switchItems = $derived(
		homeGames ? [...avail, { key: HOME_KEY, switchLabel: 'Heimspiele' }] : avail
	);

	const DISCLAIMER =
		'Privates, nicht-kommerzielles Projekt für die Mannschaft — keine offizielle Vereinsseite.';

	const TABS = [
		{ id: 'spiele', label: 'Spiele' },
		{ id: 'karte', label: 'Karte' },
		{ id: 'tabelle', label: 'Tabelle' },
		{ id: 'ligaspiele', label: 'Ligaspiele' }
	];

	// tick the clock so match status + the countdown stay live
	$effect(() => {
		const id = setInterval(() => {
			app.now = Date.now();
		}, 1000);
		return () => {
			clearInterval(id);
		};
	});

	// adopt a default active league once the data is known
	$effect(() => {
		if (app.activeKey === null && activeLeague) app.activeKey = activeLeague.key;
	});

	// on league change: load its map state and pre-select the next game (highlighted in list + map)
	$effect(() => {
		const lg = activeLeague;
		if (!lg || showHome) return; // re-runs when leaving Heimspiele
		untrack(() => {
			app.loadMapState(lg.key);
			const m = buildLeagueModel(lg, app.now);
			const j = m.matches.findIndex((x) => x.status === 'next');
			app.selMatch = j >= 0 ? j : null;
			app.selVenue = j >= 0 ? (m.matches[j]?.venue ?? null) : null;
		});
	});

	const deDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('.');
	const subline = $derived.by(() => {
		if (!model) return '';
		const updated = showHome && homeGames ? homeGames.updated : model.league.meta.updated;
		return `Saison ${model.league.meta.season} · Stand ${deDate(updated)}`;
	});
	const pageTitle = $derived.by(() => {
		if (!model) return 'SV Empor Berlin D-Juniorinnen';
		return showHome ? 'Heimspiele · SV Empor Berlin' : `${model.league.title} · D-Juniorinnen`;
	});
</script>

<svelte:head>
	<title>{pageTitle}</title>
</svelte:head>

<div class="wrap">
	<header class="top">
		<div class="brandrow">
			{#if model?.team('empor').logo}
				<span class="crest logo" role="img" aria-label={model.league.title}>
					<img src="/logos/{model.team('empor').logo}" alt={model.league.title} />
				</span>
			{:else}
				<span class="crest" role="img" aria-label="SV Empor Berlin">
					<svg viewBox="0 0 54 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
						<path d="M3 4h48v30c0 13.5-11 21-24 25C14 55 3 47.5 3 34Z" fill="#fff" />
						<path d="M3 4h48v9H3Z" fill="#1b4fd8" />
						<text
							x="27"
							y="35"
							text-anchor="middle"
							font-family="Space Grotesk,Arial,sans-serif"
							font-weight="700"
							font-size="19"
							fill="#122a6b"
							letter-spacing="1"
						>
							EB
						</text>
						<circle cx="27" cy="46" r="6.8" fill="#1b4fd8" />
						<path d="M27 42.6l3.4 2.35-1.3 3.85h-4.2L23.6 45z" fill="#fff" />
					</svg>
				</span>
			{/if}
			<div class="id">
				{#if model}
					{#if showHome}
						<span class="kick">Alle Mannschaften</span>
					{:else if model.league.meta.fupa}
						<a class="kick link" href={model.league.meta.fupa} target="_blank" rel="noopener">
							{model.league.kicker}
						</a>
					{:else}
						<span class="kick">{model.league.kicker}</span>
					{/if}
					<h1>
						{#if switchItems.length > 1}
							SV Empor Berlin
							<LeagueSwitcher
								leagues={switchItems}
								activeKey={showHome ? HOME_KEY : model.key}
								onselect={app.setLeague}
							/>
						{:else}
							{model.league.title}
						{/if}
					</h1>
					<div class="sub">{subline}</div>
				{:else}
					<h1>SV Empor Berlin</h1>
				{/if}
			</div>
			<div class="tools">
				<button
					class="iconbtn"
					title="Hell/Dunkel"
					aria-label="Hell/Dunkel"
					onclick={app.toggleTheme}
				>
					<Icon name="theme" size={17} />
				</button>
			</div>
		</div>
	</header>

	{#if data.isPending}
		<p class="panel" style="padding:16px" role="status">Lade Daten …</p>
	{:else if data.isError}
		<div class="panel" style="padding:16px" role="alert">
			<p style="color:var(--loss);font-weight:700">Die Daten konnten nicht geladen werden.</p>
			<p style="color:var(--muted);margin-top:4px">{data.error.message}</p>
			<button class="btn primary" style="margin-top:12px" onclick={() => void data.refetch()}>
				Erneut versuchen
			</button>
		</div>
	{:else if !model}
		<p class="panel" style="padding:16px">Keine Spiele vorhanden.</p>
	{:else if showHome && homeGames}
		<Heimspiele {homeGames} />

		<div class="foot">{DISCLAIMER}</div>
	{:else}
		<Spotlight {model} />

		<nav class="seg" aria-label="Ansicht wählen">
			{#each TABS as tab (tab.id)}
				<button
					class:on={app.section === tab.id}
					onclick={() => {
						app.section = tab.id;
					}}
				>
					{tab.label}
				</button>
			{/each}
		</nav>

		<div class="grid">
			<section data-sec="spiele" class:active={app.section === 'spiele'}>
				<Spielplan {model} />
			</section>
			<section data-sec="karte" class:active={app.section === 'karte'}>
				<Karte {model} districts={districts.data ?? null} />
			</section>
		</div>

		<section data-sec="tabelle" class="tablewrap" class:active={app.section === 'tabelle'}>
			<Tabelle {model} />
		</section>

		<section data-sec="ligaspiele" class="tablewrap" class:active={app.section === 'ligaspiele'}>
			<Ligaspiele {model} />
		</section>

		<div class="foot">
			{DISCLAIMER}<br />
			Prognosen sind ein statistisches Modell, kein Orakel.
		</div>

		<Overlay {model} />
	{/if}
</div>
