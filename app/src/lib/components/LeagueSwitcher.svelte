<script lang="ts">
	interface Props {
		leagues: readonly { key: string; switchLabel: string }[];
		activeKey: string;
		onselect: (key: string) => void;
	}

	let { leagues, activeKey, onselect }: Props = $props();
</script>

<div
	class="inline-flex gap-[3px] rounded-[11px] border border-white/20 bg-white/10 p-[3px]"
	role="group"
	aria-label="Mannschaft wählen"
>
	{#each leagues as league (league.key)}
		<button
			type="button"
			class="cursor-pointer rounded-lg border-0 px-3 py-0.5 font-display text-lg leading-snug font-bold transition {league.key ===
			activeKey
				? 'bg-white text-brand-deep'
				: 'bg-transparent text-white/70 hover:text-white'}"
			aria-pressed={league.key === activeKey}
			onclick={() => {
				onselect(league.key);
			}}
		>
			{league.switchLabel}
		</button>
	{/each}
</div>
