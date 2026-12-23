<script lang="ts">
	import LiveMarkdown from './LiveMarkdown.svelte';
	import ProjectHeader from './ProjectHeader.svelte';
	import ReadmeToc from './ReadmeToc.svelte';
	import type { MarkdownKind } from '../live-markdown';
	import type { ReadmeHeading, ReadmeProject } from '../readmes';

	let {
		project,
		kind,
		hasDocs = false
	}: {
		project: ReadmeProject;
		kind: MarkdownKind;
		hasDocs?: boolean;
	} = $props();

	let headings = $state<ReadmeHeading[]>([]);
	const isDocs = $derived(kind === 'docs');
</script>

{#snippet content()}
	<ProjectHeader {project} section={isDocs ? 'docs' : 'overview'} {hasDocs} />

	<ReadmeToc
		{headings}
		title={isDocs ? 'On this page' : 'contents'}
		ariaLabel={isDocs ? `${project.name} documentation sections` : 'README sections'}
		eyebrowHref={isDocs ? `/projects/${project.slug}` : ''}
		eyebrowLabel={isDocs ? project.name : ''}
	/>

	<LiveMarkdown
		slug={project.slug}
		repoName={project.name}
		{kind}
		{hasDocs}
		bind:headings
	/>
{/snippet}

{#if isDocs}
	<div class="docs-content">{@render content()}</div>
{:else}
	{@render content()}
{/if}

<style>
	.docs-content {
		width: min(100%, var(--content-width));
		min-width: 0;
		margin-inline: auto;
	}
</style>
