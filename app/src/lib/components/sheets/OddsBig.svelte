<script lang="ts">
	import { pct } from '$lib/model/format';

	interface Props {
		w: number;
		d: number;
		l: number;
		keyW?: string;
		keyD?: string;
		keyA?: string;
	}
	let { w, d, l, keyW = 'Sieg', keyD = 'Unent.', keyA = 'Niederlage' }: Props = $props();
</script>

<div class="oddsbig">
	<div class="w" style="flex:{Math.max(w, 0.05)}">{pct(w)}%</div>
	<div class="d" style="flex:{Math.max(d, 0.05)}">{pct(d)}%</div>
	<div class="l" style="flex:{Math.max(l, 0.05)}">{pct(l)}%</div>
</div>
<div class="oddskey"><span>{keyW}</span><span>{keyD}</span><span>{keyA}</span></div>
