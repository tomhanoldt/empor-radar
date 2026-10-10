<script lang="ts">
	// External link to the match/team source. The href stays (fussball.de), but the visible label is
	// always neutral German (decision C7): no "fussball.de" / "fupa" text anywhere the user sees.
	import Icon from './Icon.svelte';

	interface Props {
		href: string | undefined;
		label: string;
	}
	let { href, label }: Props = $props();
</script>

{#if href}
	<a class="extlink" {href} target="_blank" rel="noopener">
		<Icon name="ext" size={14} />
		{label}
	</a>
{/if}
