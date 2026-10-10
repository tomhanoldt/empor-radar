<script lang="ts">
	import { extraMonogram } from '$lib/model/format';

	interface Props {
		name: string;
		size?: number;
	}
	let { name, size = 30 }: Props = $props();
</script>

<span
	class="badge-logo extra-badge"
	style="width:{size}px;height:{size}px;font-size:{size * 0.36}px"
>
	{extraMonogram(name)}
</span>
