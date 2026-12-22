<script lang="ts">
	import type { Component } from 'svelte';
	import MarkdownContent from '../../../../lib/components/MarkdownContent.svelte';
	import ProjectHeader from '../../../../lib/components/ProjectHeader.svelte';
	import ReadmeToc from '../../../../lib/components/ReadmeToc.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const docs = import.meta.glob('/src/lib/data/docs/*.md', {
		eager: true,
		import: 'default'
	}) as Record<string, Component>;

	const project = $derived(data.project);
	const Doc = $derived(docs[`/src/lib/data/docs/${project.slug}.md`]);
</script>

<ProjectHeader {project} section="docs" />

<ReadmeToc
	headings={project.headings}
	title="On this page"
	ariaLabel={`${project.name} documentation sections`}
	eyebrowHref={`/projects/${project.slug}`}
	eyebrowLabel={project.name}
/>

{#if Doc}
	<MarkdownContent contentKey={`${project.slug}-docs`}>
		<Doc />
	</MarkdownContent>
{:else}
	<p class="muted">No documentation available for this project.</p>
{/if}
