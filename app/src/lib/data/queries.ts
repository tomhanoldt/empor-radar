import { createQuery, queryOptions } from '@tanstack/svelte-query';
import { fetchData, fetchDistricts } from './api';

const REFETCH_MS = 15 * 60_000;

/** Query options for `/data.json`. A page left open picks up the hourly deploy via the interval. */
export const dataQueryOptions = () =>
	queryOptions({
		queryKey: ['data'],
		queryFn: () => fetchData(),
		refetchInterval: REFETCH_MS,
		refetchOnWindowFocus: true
	});

/** Query options for `/districts.json` (static, so it never refetches on its own). */
export const districtsQueryOptions = () =>
	queryOptions({
		queryKey: ['districts'],
		queryFn: () => fetchDistricts(),
		staleTime: Infinity
	});

/** Call during component init. Options are wrapped in a function for Svelte 5 reactivity. */
export const useData = () => createQuery(dataQueryOptions);
export const useDistricts = () => createQuery(districtsQueryOptions);
