import { describe, expect, it } from 'vitest';
import { fakeFetch, readPublic } from '../../tests/fixtures';
import { DataError, fetchData, fetchDistricts, parseDataFile } from './api';

describe('data loading', () => {
	it('parses the real public/data.json through the zod contract', () => {
		const data = parseDataFile(JSON.parse(readPublic('data.json')));
		expect(data.leagues.map((l) => l.key)).toEqual(['d1', 'd2']);
		expect(data.leagues.every((l) => l.matches.length > 0)).toBe(true);
	});

	it('rejects a malformed payload with a DataError', () => {
		expect(() => parseDataFile({ generatedAt: 'nope', leagues: [] })).toThrow(DataError);
		expect(() => parseDataFile(null)).toThrow(/Datenvertrag/);
	});

	it('rejects a data: URI logo (contract guard)', () => {
		const raw = JSON.parse(readPublic('data.json')) as {
			leagues: { teams: Record<string, { logo?: string }> }[];
		};
		const team = Object.values(raw.leagues[0]?.teams ?? {})[0];
		if (team) team.logo = 'data:image/png;base64,AAAA';
		expect(() => parseDataFile(raw)).toThrow(DataError);
	});

	it('fetchData resolves with parsed data', async () => {
		const data = await fetchData(fakeFetch({ '/data.json': readPublic('data.json') }));
		expect(data.leagues).toHaveLength(2);
	});

	it('fetchData surfaces schema failures, HTTP errors and bad JSON as rejections', async () => {
		await expect(fetchData(fakeFetch({ '/data.json': '{"leagues": []}' }))).rejects.toThrow(
			DataError
		);
		await expect(fetchData(fakeFetch({}))).rejects.toThrow(/HTTP 404/);
		await expect(fetchData(fakeFetch({ '/data.json': '<html>' }))).rejects.toThrow(/JSON/);
	});

	it('fetchDistricts parses the real public/districts.json', async () => {
		const d = await fetchDistricts(fakeFetch({ '/districts.json': readPublic('districts.json') }));
		expect(d.polys.length).toBeGreaterThan(0);
	});
});
