<script lang="ts">
	import ProjectMarkdownPage from '../../../../lib/components/ProjectMarkdownPage.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const project = $derived(data.project);
</script>

<ProjectMarkdownPage {project} kind="docs" hasDocs />
