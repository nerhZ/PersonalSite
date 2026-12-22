<script lang="ts">
	import type { Component } from 'svelte';
	import MarkdownContent from '../../../lib/components/MarkdownContent.svelte';
	import ProjectHeader from '../../../lib/components/ProjectHeader.svelte';
	import ReadmeToc from '../../../lib/components/ReadmeToc.svelte';
	import { getDocProject } from '../../../lib/docs';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const readmes = import.meta.glob('/src/lib/data/readmes/*.md', {
		eager: true,
		import: 'default'
	}) as Record<string, Component>;

	const project = $derived(data.project);
	const Readme = $derived(readmes[`/src/lib/data/readmes/${project.slug}.md`]);
	const hasDocs = $derived(getDocProject(project.slug) !== undefined);
</script>

<ProjectHeader {project} {hasDocs} />

<ReadmeToc headings={project.headings} />

{#if Readme}
	<MarkdownContent contentKey={project.slug}>
		<Readme />
	</MarkdownContent>
{:else}
	<p class="muted">No README available for this project.</p>
{/if}
