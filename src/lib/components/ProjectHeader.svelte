<script lang="ts">
	import { formatMonthYear } from '../format';
	import { isCurrentProject, type Project } from '../projects';
	import ProjectLanguage from './ProjectLanguage.svelte';
	import ProjectLinks from './ProjectLinks.svelte';
	import ProjectPinnedBadge from './ProjectPinnedBadge.svelte';
	import ProjectStars from './ProjectStars.svelte';
	import ProjectTopics from './ProjectTopics.svelte';
	import ProjectUpdated from './ProjectUpdated.svelte';

	let {
		project,
		section = 'overview',
		hasDocs = false
	}: {
		project: Project & { slug: string };
		section?: 'overview' | 'docs';
		hasDocs?: boolean;
	} = $props();

	const isCurrent = $derived(isCurrentProject(project));
	const docsUrl = $derived(
		section === 'overview' && hasDocs ? `/projects/${project.slug}/docs` : null
	);
</script>

<header class="page-header project-readme-header">
	<div class="project-readme-top">
		{#if section === 'docs'}
			<a class="project-back" href={`/projects/${project.slug}`}>← {project.name}</a>
			<span class="project-section-label">Docs</span>
		{:else}
			<a class="project-back" href="/projects">← Projects</a>
			{#if project.pinned}
				<ProjectPinnedBadge />
			{/if}
		{/if}
	</div>
	<h1>{section === 'docs' ? `${project.name} Documentation` : project.name}</h1>
	{#if project.description}
		<p class="project-readme-description">{project.description}</p>
	{/if}
	<div class="project-readme-meta">
		<ProjectLanguage language={project.language} />
		<ProjectStars stars={project.stars} />
		<ProjectUpdated
			pushedAt={project.pushedAt}
			label={formatMonthYear(project.pushedAt)}
			align="left"
		/>
		{#if isCurrent}
			<span class="project-visiting">Currently visiting</span>
		{/if}
	</div>
	<ProjectTopics topics={project.topics} />
	<ProjectLinks
		{project}
		{docsUrl}
		{isCurrent}
		liveMode="hide"
		className="project-readme-links"
	/>
</header>

<style>
	.project-readme-header {
		display: flex;
		flex-direction: column;
		gap: 0.65rem;
	}

	.project-readme-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.project-back {
		display: inline-flex;
		align-items: center;
		min-height: 24px;
		color: var(--link);
		font-family: var(--font-mono);
		font-size: 0.78rem;
		text-decoration: none;
	}

	.project-back:hover {
		color: var(--link-hover);
		text-decoration: underline;
	}

	.project-section-label {
		color: var(--muted);
		font-family: var(--font-mono);
		font-size: 0.7rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.project-readme-header h1 {
		margin: 0;
	}

	.project-readme-header .project-readme-description {
		margin: 0;
		color: var(--fg);
		font-size: 0.95rem;
		line-height: 1.55;
	}

	.project-readme-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem 1rem;
		color: var(--muted);
		font-family: var(--font-mono);
		font-size: 0.78rem;
	}

</style>
