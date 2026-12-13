import { z } from 'zod';
import {
	DataFileSchema,
	DistrictsSchema,
	type DataFile,
	type Districts
} from '$schema/data-contract';

/** Raised when a fetched payload is not valid JSON, has a bad HTTP status or violates the contract. */
export class DataError extends Error {
	constructor(message: string, options?: ErrorOptions) {
		super(message, options);
		this.name = 'DataError';
	}
}

function describeIssues(error: z.ZodError): string {
	return error.issues
		.slice(0, 5)
		.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
		.join('; ');
}

/** Validate an unknown payload against a schema; contract violations become a `DataError`. */
export function parseWith<T>(
	schema: z.ZodType<T, z.ZodTypeDef, unknown>,
	raw: unknown,
	what: string
): T {
	const result = schema.safeParse(raw);
	if (!result.success) {
		throw new DataError(
			`${what} entspricht nicht dem Datenvertrag: ${describeIssues(result.error)}`,
			{
				cause: result.error
			}
		);
	}
	return result.data;
}

export const parseDataFile = (raw: unknown): DataFile =>
	parseWith(DataFileSchema, raw, 'data.json');
export const parseDistricts = (raw: unknown): Districts =>
	parseWith(DistrictsSchema, raw, 'districts.json');

async function fetchJson(path: string, fetchFn: typeof fetch): Promise<unknown> {
	const res = await fetchFn(path);
	if (!res.ok)
		throw new DataError(`${path} konnte nicht geladen werden (HTTP ${String(res.status)})`);
	try {
		return await res.json();
	} catch (cause) {
		throw new DataError(`${path} ist kein gültiges JSON`, { cause });
	}
}

/** Fetch + validate `/data.json` (runtime fetch, never imported at build time). */
export async function fetchData(fetchFn: typeof fetch = fetch): Promise<DataFile> {
	return parseDataFile(await fetchJson('/data.json', fetchFn));
}

/** Fetch + validate `/districts.json` (static Berlin map geometry). */
export async function fetchDistricts(fetchFn: typeof fetch = fetch): Promise<Districts> {
	return parseDistricts(await fetchJson('/districts.json', fetchFn));
}
