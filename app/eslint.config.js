import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
	{ ignores: ['.svelte-kit/**', 'node_modules/**', 'build/**'] },
	js.configs.recommended,
	...ts.configs.strictTypeChecked,
	...ts.configs.stylisticTypeChecked,
	...svelte.configs['flat/recommended'],
	...svelte.configs['flat/prettier'],
	prettier,
	{
		languageOptions: {
			globals: { ...globals.browser, ...globals.node },
			parserOptions: {
				projectService: { allowDefaultProject: ['*.js'] },
				tsconfigRootDir: import.meta.dirname,
				extraFileExtensions: ['.svelte']
			}
		},
		rules: {
			// typescript-eslint recommends against no-undef on TypeScript projects.
			'no-undef': 'off',
			// This SPA only links OUT (fussball.de match pages, Google Maps routes) - there is no
			// in-app SvelteKit navigation that would need resolve() for a base path.
			'svelte/no-navigation-without-resolve': 'off'
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: { parserOptions: { parser: ts.parser } }
	},
	{
		// jest-dom v8 ships its matcher types per test framework; tsc / svelte-check resolve the
		// vitest augmentation (via tsconfig `types`) and fully type-check these files, but
		// typescript-eslint's projectService does not pick it up, so `expect(...).toX()` reads as a
		// call on an unresolved type. Scope only those two rules off here — svelte-check still guards
		// type safety in tests.
		files: ['**/*.test.ts'],
		rules: {
			'@typescript-eslint/no-unsafe-call': 'off',
			'@typescript-eslint/no-unsafe-member-access': 'off'
		}
	},
	{
		// Plain JS config files are not part of the TS project.
		files: ['*.js'],
		extends: [ts.configs.disableTypeChecked]
	}
);
