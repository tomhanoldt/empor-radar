<script lang="ts">
	import type { Team } from '$schema/data-contract';

	interface Props {
		team: Team;
		size?: number;
	}
	let { team, size = 34 }: Props = $props();
</script>

{#if team.logo}
	<span class="badge-logo has-img" style="width:{size}px;height:{size}px">
		<img src="/logos/{team.logo}" alt={team.name} />
	</span>
{:else}
	<span
		class="badge-logo"
		style="background:{team.color};width:{size}px;height:{size}px;font-size:{size * 0.38}px"
	>
		{team.short.slice(0, 3)}
	</span>
{/if}
