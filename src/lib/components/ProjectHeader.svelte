<script lang="ts">
	import { formatDateTime, formatMonthYear } from '../format';
	import { isDocsHomepage } from '../docs';
	import { languageColor, type Project } from '../projects';
	import { site } from '../site';

	let {
		project,
		section = 'overview',
		hasDocs = false
	}: {
		project: Project & { slug: string };
		section?: 'overview' | 'docs';
		hasDocs?: boolean;
	} = $props();

	const isCurrent = $derived(
		project.name.toLowerCase() === site.repositoryName.toLowerCase()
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
				<span class="project-pinned">
					<svg
						viewBox="0 0 16 16"
						aria-hidden="true"
						fill="none"
						stroke="currentColor"
						stroke-width="1.6"
						stroke-linecap="round"
						stroke-linejoin="round"
					>
						<path d="M6 2h4l-.8 3.2 2.3 2.3H4.5l2.3-2.3L6 2Z" />
						<path d="M8 7.5V14" />
					</svg>
					Pinned
				</span>
			{/if}
		{/if}
	</div>
	<h1>{section === 'docs' ? `${project.name} Documentation` : project.name}</h1>
	{#if project.description}
		<p class="project-readme-description">{project.description}</p>
	{/if}
	<div class="project-readme-meta">
		{#if project.language}
			<span class="project-language">
				<span
					class="language-dot"
					style={`background: ${languageColor(project.language)}`}
					aria-hidden="true"
				></span>
				{project.language}
			</span>
		{/if}
		{#if project.stars > 0}
			<span class="project-stars" title={`${project.stars} GitHub stars`}>
				<span aria-hidden="true">★</span> {project.stars}<span class="sr-only">
					GitHub stars</span
				>
			</span>
		{/if}
		<span class="project-updated">
			Updated
			<time datetime={project.pushedAt} title={formatDateTime(project.pushedAt)}>
				{formatMonthYear(project.pushedAt)}
			</time>
		</span>
		{#if isCurrent}
			<span class="project-visiting">Currently visiting</span>
		{/if}
	</div>
	{#if project.topics.length > 0}
		<ul class="project-topics" aria-label="Topics">
			{#each project.topics as topic (topic)}
				<li><span class="project-topic">{topic}</span></li>
			{/each}
		</ul>
	{/if}
	<div class="project-links project-readme-links">
		{#if project.homepage && !isCurrent && !isDocsHomepage(project.homepage, project.name)}
			<span class="project-link-item">
				<a href={project.homepage} target="_blank" rel="noopener noreferrer">Live site ↗</a>
			</span>
		{/if}
		{#if project.latestRelease}
			<span class="project-link-item">
				<a
					href={project.latestRelease.url}
					target="_blank"
					rel="noopener noreferrer"
					title={`Latest release: ${project.latestRelease.tag}${project.latestRelease.beta ? ' (beta)' : ''}`}
					aria-label={`Download latest release ${project.latestRelease.tag}${project.latestRelease.beta ? ' (beta)' : ''}`}
					>Download latest
					<span class="project-release-tag">{project.latestRelease.tag}</span>
					{#if project.latestRelease.beta}
						<span class="project-release-beta">beta</span>
					{/if}
					↗</a
				>
			</span>
		{/if}
		{#if section === 'overview' && hasDocs}
			<span class="project-link-item">
				<a href={`/projects/${project.slug}/docs`}>Docs</a>
			</span>
		{/if}
		<span class="project-link-item">
			<a href={project.url} target="_blank" rel="noopener noreferrer">Source ↗</a>
		</span>
	</div>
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
		color: var(--link);
		font-family: var(--font-mono);
		font-size: 0.78rem;
		text-decoration: none;
	}

	.project-back:hover {
		color: var(--link-hover);
		text-decoration: underline;
	}

	.project-back:focus-visible {
		border-radius: 3px;
		outline: 2px solid var(--term-green);
		outline-offset: 2px;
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

	.project-readme-meta .project-updated {
		text-align: left;
	}

	.project-readme-links {
		justify-content: flex-start;
		margin-left: 0;
		margin-top: 0.15rem;
	}
</style>
