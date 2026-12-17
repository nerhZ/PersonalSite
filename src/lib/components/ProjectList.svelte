<script lang="ts">
	import { onMount } from 'svelte';
	import { formatMonthYear } from '../format';
	import { languageColor, selectProjects, type Project } from '../projects';
	import { fetchLiveProjects } from '../projects-client';
	import { site } from '../site';

	let { projects: staticProjects, limit }: { projects: Project[]; limit?: number } = $props();
	let liveProjects = $state<Project[] | null>(null);
	const projects = $derived(selectProjects(liveProjects ?? staticProjects, limit));
	const currentRepoName = site.repositoryName.toLowerCase();

	function isCurrentRepo(project: Project): boolean {
		return project.name.toLowerCase() === currentRepoName;
	}

	onMount(() => {
		let cancelled = false;
		void fetchLiveProjects(staticProjects)
			.then((fresh) => {
				if (!cancelled) liveProjects = fresh;
			})
			.catch(() => {
				// Keep the static project cache if the live refresh fails unexpectedly.
			});
		return () => {
			cancelled = true;
		};
	});
</script>

<div class="project-list">
	{#each projects as project (project.name)}
		<article class="project-card">
			<header class="project-card-header">
				<div class="project-card-title">
					<h3>
						<a href={project.url} target="_blank" rel="noopener noreferrer">{project.name}</a>
					</h3>
					{#if isCurrentRepo(project)}
						<span class="project-visiting">Currently visiting</span>
					{/if}
				</div>
				<div class="project-card-badges">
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
					<span class="project-updated">Updated {formatMonthYear(project.pushedAt)}</span>
				</div>
			</header>

			{#if project.description}
				<p class="project-description">{project.description}</p>
			{/if}

			{#if project.topics.length > 0}
				<ul class="project-topics" aria-label="Topics">
					{#each project.topics as topic (topic)}
						<li class="project-topic">{topic}</li>
					{/each}
				</ul>
			{/if}

			<div class="project-meta">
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

				<div class="project-links">
					{#if project.homepage}
						{#if isCurrentRepo(project)}
							<span
								class="project-link-disabled"
								data-tooltip="Already here"
								aria-label="Live site, already here">Live site</span
							>
						{:else}
							<a href={project.homepage} target="_blank" rel="noopener noreferrer">Live site ↗</a>
						{/if}
					{/if}
					{#if project.latestRelease}
						<a
							href={project.latestRelease.url}
							target="_blank"
							rel="noopener noreferrer"
							title={`Latest release: ${project.latestRelease.tag}`}
							aria-label={`Download latest release ${project.latestRelease.tag}`}
							>Download latest ↗</a
						>
					{/if}
					<a href={project.url} target="_blank" rel="noopener noreferrer">Source ↗</a>
				</div>
			</div>
		</article>
	{/each}
</div>
