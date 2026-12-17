<script lang="ts">
	import { page } from '$app/state';
	import NotFound from '../../lib/components/NotFound.svelte';

	const path = $derived(page.url.pathname);
</script>

<NotFound {path} />
