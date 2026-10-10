<script lang="ts">
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import Shell from '$lib/components/Shell.svelte';

	// No retries/caching so each test sees a fresh, deterministic query.
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
</script>

<QueryClientProvider {client}>
	<Shell />
</QueryClientProvider>
