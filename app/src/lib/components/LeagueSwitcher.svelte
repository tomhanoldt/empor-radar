<script lang="ts">
	interface Props {
		leagues: readonly { key: string; switchLabel: string }[];
		activeKey: string;
		onselect: (key: string) => void;
	}
	let { leagues, activeKey, onselect }: Props = $props();
</script>

<span class="lseg" role="group" aria-label="Mannschaft wählen">
	{#each leagues as league (league.key)}
		<button
			type="button"
			class="lseg-btn"
			class:active={league.key === activeKey}
			aria-pressed={league.key === activeKey}
			onclick={() => {
				onselect(league.key);
			}}
		>
			{league.switchLabel}
		</button>
	{/each}
</span>
