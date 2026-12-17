<script lang="ts">
	import { page } from '$app/state';
</script>

<header class="page-header">
	<h1>{page.status}</h1>
	<p class="muted">{page.error?.message ?? 'Page not found.'}</p>
</header>

<p><a href="/">← Back home</a></p>
