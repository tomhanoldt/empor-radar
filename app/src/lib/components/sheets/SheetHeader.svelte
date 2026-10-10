<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getAppState } from '$lib/state.svelte';

	interface Props {
		children: Snippet;
	}
	let { children }: Props = $props();
	const app = getAppState();
	const canBack = $derived(app.sheetStack.length > 1);
</script>

<div class="sh">
	{#if canBack}
		<button class="backbtn" title="Zurück" aria-label="Zurück" onclick={app.sheetBack}>‹</button>
	{/if}
	{@render children()}
	<button class="cx" aria-label="Schließen" onclick={app.closeOv}>×</button>
</div>
