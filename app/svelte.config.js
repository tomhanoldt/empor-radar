import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	compilerOptions: {
		// Force runes mode for the project (all dependencies stay in their own mode).
		runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
	},
	kit: {
		adapter: adapter({
			// SPA output goes to the repo-root dist/ (the published site root).
			pages: '../dist',
			assets: '../dist',
			// 404.html is the SPA fallback (GitHub Pages serves it for unknown paths).
			fallback: '404.html',
			precompress: false,
			strict: true
		}),
		files: {
			// Repo-root public/ is the single source of truth for data.json, districts.json and
			// logos/. SvelteKit serves it in dev and copies it into dist/ on build.
			assets: '../public'
		},
		alias: {
			// The shared zod data contract (also used by the scraper).
			$schema: '../schema'
		}
	}
};

export default config;
