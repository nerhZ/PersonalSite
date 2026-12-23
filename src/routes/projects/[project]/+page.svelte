<script lang="ts">
	import ProjectMarkdownPage from '../../../lib/components/ProjectMarkdownPage.svelte';
	import { getDocProject } from '../../../lib/docs';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const project = $derived(data.project);
	const hasDocs = $derived(getDocProject(project.slug) !== undefined);
</script>

<ProjectMarkdownPage {project} kind="readme" {hasDocs} />
