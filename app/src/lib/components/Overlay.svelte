<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';
	import { getAppState } from '$lib/state.svelte';
	import TeamSheet from './sheets/TeamSheet.svelte';
	import MatchSheet from './sheets/MatchSheet.svelte';
	import VenueSheet from './sheets/VenueSheet.svelte';
	import ExtraSheet from './sheets/ExtraSheet.svelte';

	interface Props {
		model: LeagueModel;
	}
	let { model }: Props = $props();
	const app = getAppState();

	const open = $derived(app.sheetStack.length > 0);
	const top = $derived(app.topSheet);

	let sheetEl = $state<HTMLDivElement | null>(null);
	// reset scroll when the visible sheet changes (new push / back)
	$effect(() => {
		const current = top; // establish the dependency so a push/back resets scroll
		if (sheetEl && current) sheetEl.scrollTop = 0;
	});

	function onBackdrop(e: MouseEvent) {
		if (e.target === e.currentTarget) app.closeOv();
	}
	function onKey(e: KeyboardEvent) {
		if (e.key === 'Escape' && open) app.sheetBack();
	}
</script>

<svelte:window onkeydown={onKey} />

{#if open && top}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="ov on" onclick={onBackdrop}>
		<div class="sheet" bind:this={sheetEl}>
			{#if top.kind === 'team'}
				<TeamSheet {model} teamKey={top.key} />
			{:else if top.kind === 'match'}
				<MatchSheet {model} match={top.match} />
			{:else if top.kind === 'venue'}
				<VenueSheet {model} venueKey={top.key} />
			{:else}
				<ExtraSheet {model} index={top.index} />
			{/if}
		</div>
	</div>
{/if}
