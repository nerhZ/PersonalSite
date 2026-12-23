<script lang="ts">
	import ProjectList from '../../lib/components/ProjectList.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<header class="page-header">
	<h1>Projects</h1>
	<p class="muted">Projects from my GitHub, pinned first.</p>
</header>

<h2 class="sr-only">All projects</h2>

<ProjectList projects={data.projects} filterable />
