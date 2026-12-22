<script lang="ts">
	import LiveMarkdown from '../../../lib/components/LiveMarkdown.svelte';
	import ProjectHeader from '../../../lib/components/ProjectHeader.svelte';
	import ReadmeToc from '../../../lib/components/ReadmeToc.svelte';
	import { getDocProject } from '../../../lib/docs';
	import type { ReadmeHeading } from '../../../lib/readmes';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const project = $derived(data.project);
	const hasDocs = $derived(getDocProject(project.slug) !== undefined);
	let headings = $state<ReadmeHeading[]>([]);
</script>

<ProjectHeader {project} {hasDocs} />

<ReadmeToc headings={headings} />

<LiveMarkdown
	slug={project.slug}
	repoName={project.name}
	kind="readme"
	{hasDocs}
	bind:headings
/>
