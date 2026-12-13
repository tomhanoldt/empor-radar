import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Raw text of the real repo-root public/<name> (the single source of truth for runtime data). */
export const readPublic = (name: string): string =>
	readFileSync(resolve(import.meta.dirname, '../../../public', name), 'utf8');

/** A fetch stand-in that serves the given path -> body map (404 otherwise). */
export function fakeFetch(files: Record<string, string>): typeof fetch {
	return (input) => {
		const url =
			typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
		const body = files[new URL(url, 'http://localhost').pathname];
		return Promise.resolve(
			body === undefined ? new Response('not found', { status: 404 }) : new Response(body)
		);
	};
}
