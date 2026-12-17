<script lang="ts">
	import ProjectList from '../../lib/components/ProjectList.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<header class="page-header">
	<h1>Projects</h1>
	<p class="muted">Pinned projects from my GitHub.</p>
</header>

<ProjectList projects={data.projects} />
