<script lang="ts" module>
	// Single-color line icons (currentColor), ported from the ICON map in the original single-file client.
	interface Part {
		t: 'path' | 'circle';
		a: Record<string, string>;
	}
	const ICONS: Record<string, Part[]> = {
		cal: [
			{
				t: 'path',
				a: {
					d: 'M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z'
				}
			}
		],
		clock: [
			{ t: 'circle', a: { cx: '12', cy: '12', r: '8.5' } },
			{ t: 'path', a: { d: 'M12 7.4V12l3.1 2' } }
		],
		pin: [
			{
				t: 'path',
				a: { d: 'M12 21s6.4-5.5 6.4-10.3A6.4 6.4 0 0 0 5.6 10.7C5.6 15.5 12 21 12 21Z' }
			},
			{ t: 'circle', a: { cx: '12', cy: '10.4', r: '2.3' } }
		],
		nav: [{ t: 'path', a: { d: 'M3 11 22 2l-9 19-2-8-8-2Z' } }],
		theme: [
			{ t: 'circle', a: { cx: '12', cy: '12', r: '8.5' } },
			{
				t: 'path',
				a: { d: 'M12 3.5v17a8.5 8.5 0 0 0 0-17Z', fill: 'currentColor', stroke: 'none' }
			}
		],
		check: [{ t: 'path', a: { d: 'M4 12.5 9 17.5 20 6.5' } }],
		ext: [
			{ t: 'path', a: { d: 'M14 4h6v6' } },
			{ t: 'path', a: { d: 'M20 4 11 13' } },
			{ t: 'path', a: { d: 'M17 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h6' } }
		],
		warn: [
			{ t: 'path', a: { d: 'M12 3.2 2.2 20.2h19.6L12 3.2Z' } },
			{ t: 'path', a: { d: 'M12 9.6v4.6' } },
			{ t: 'circle', a: { cx: '12', cy: '17.4', r: '.9', fill: 'currentColor', stroke: 'none' } }
		]
	};
</script>

<script lang="ts">
	interface Props {
		name: keyof typeof ICONS;
		size?: number;
	}
	let { name, size = 16 }: Props = $props();
	const parts = $derived(ICONS[name] ?? []);
</script>

<svg
	class="ic"
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#each parts as part, i (i)}
		<svelte:element this={part.t} {...part.a} />
	{/each}
</svg>
