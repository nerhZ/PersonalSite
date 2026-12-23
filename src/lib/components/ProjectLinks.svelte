<script lang="ts">
	import { isDocsHomepage } from '../docs';
	import type { Project } from '../projects';
	import Popover from './Popover.svelte';
	import ProjectReleaseLink from './ProjectReleaseLink.svelte';

	let {
		project,
		docsUrl = null,
		isCurrent = false,
		liveMode = 'popover',
		className = ''
	}: {
		project: Project;
		docsUrl?: string | null;
		isCurrent?: boolean;
		liveMode?: 'popover' | 'hide';
		className?: string;
	} = $props();

	const showLive = $derived(
		Boolean(project.homepage) &&
			!isDocsHomepage(project.homepage, project.name) &&
			!(liveMode === 'hide' && isCurrent)
	);
</script>

<div class="project-links {className}">
	{#if showLive && project.homepage}
		<span class="project-link-item">
			{#if isCurrent}
				<Popover
					label="Already here"
					className="project-link-disabled"
					ariaLabel="Live site, already here"
					align="end"
					interactive
				>
					Live site
				</Popover>
			{:else}
				<a href={project.homepage} target="_blank" rel="noopener noreferrer">Live site ↗</a>
			{/if}
		</span>
	{/if}

	<ProjectReleaseLink latestRelease={project.latestRelease} />

	{#if docsUrl}
		<span class="project-link-item"><a href={docsUrl}>Docs</a></span>
	{/if}

	<span class="project-link-item">
		<a href={project.url} target="_blank" rel="noopener noreferrer">Source ↗</a>
	</span>
</div>
