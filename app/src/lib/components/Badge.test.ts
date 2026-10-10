import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { Team } from '$schema/data-contract';
import Badge from './Badge.svelte';

afterEach(cleanup);

describe('Badge (crest with monogram fallback)', () => {
	it('renders the crest image when the team has a logo file', () => {
		const team: Team = {
			name: 'SV Empor Berlin',
			short: 'EMP',
			color: '#1b4fd8',
			logo: 'empor.png'
		};
		const { container } = render(Badge, { team, size: 34 });
		const img = container.querySelector('img');
		expect(img).toHaveAttribute('src', '/logos/empor.png');
		expect(img).toHaveAttribute('alt', 'SV Empor Berlin');
	});

	it('falls back to a coloured monogram (short name) when no logo file exists', () => {
		const team: Team = { name: 'Beispiel Verein', short: 'BSPV', color: '#d0342c' };
		const { container } = render(Badge, { team });
		expect(container.querySelector('img')).toBeNull();
		const badge = container.querySelector('.badge-logo');
		expect(badge).toBeInstanceOf(HTMLElement);
		if (!(badge instanceof HTMLElement)) return;
		expect(badge.classList.contains('has-img')).toBe(false);
		expect(badge).toHaveTextContent('BSP'); // short.slice(0, 3)
		expect(badge.style.background).toBe('rgb(208, 52, 44)'); // jsdom normalises the hex colour
	});
});
