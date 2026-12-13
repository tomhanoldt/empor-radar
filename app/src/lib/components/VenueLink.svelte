<script lang="ts">
	// Unified venue/route link, ported from venueLink() in the original single-file client. Robust against a missing
	// venue (the scraper may return venue: null). variant: "text" | "btn" | "route".
	import type { Venue } from '$schema/data-contract';
	import { venueDir, venueLabel } from '$lib/model/venue';
	import Icon from './Icon.svelte';

	interface Props {
		venues: Record<string, Venue>;
		venueKey: string | null;
		variant?: 'text' | 'btn' | 'route';
		stop?: boolean;
		size?: number;
	}
	let { venues, venueKey, variant = 'text', stop = false, size = 15 }: Props = $props();

	const dir = $derived(venueDir(venues, venueKey));
	const label = $derived(venueLabel(venues, venueKey));

	function onclick(e: MouseEvent) {
		if (stop) e.stopPropagation();
	}
</script>

{#if variant === 'route'}
	{#if dir}
		<a
			class="btn primary"
			style="margin:14px 0 6px;background:var(--brand);color:#fff"
			href={dir}
			target="_blank"
			rel="noopener"
			{onclick}
		>
			<Icon name="nav" /> Route in Google Maps öffnen
		</a>
	{:else}
		<span class="btn primary" style="margin:14px 0 6px;opacity:.7">
			<Icon name="nav" /> Ort noch offen
		</span>
	{/if}
{:else if variant === 'btn'}
	{#if dir}
		<a class="btn ghost" href={dir} target="_blank" rel="noopener" {onclick}>
			<Icon name="pin" />
			{label}
		</a>
	{:else}
		<span class="btn ghost" style="opacity:.7"><Icon name="pin" /> Ort noch offen</span>
	{/if}
{:else if dir}
	<a class="venuelink" href={dir} target="_blank" rel="noopener" {onclick}>
		<Icon name="pin" {size} />
		{label}
	</a>
{:else}
	<span><Icon name="pin" {size} /> {label}</span>
{/if}
