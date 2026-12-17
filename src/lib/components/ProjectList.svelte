<script lang="ts">
	import { onMount } from 'svelte';
	import { formatMonthYear } from '../format';
	import { languageColor, selectProjects, type Project } from '../projects';
	import { fetchLiveProjects } from '../projects-client';

	let { projects: staticProjects, limit }: { projects: Project[]; limit?: number } = $props();
	let liveProjects = $state<Project[] | null>(null);
	const projects = $derived(selectProjects(liveProjects ?? staticProjects, limit));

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
				<h3>
					<a href={project.url} target="_blank" rel="noopener noreferrer">{project.name}</a>
				</h3>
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
						<a href={project.homepage} target="_blank" rel="noopener noreferrer">Live demo ↗</a>
					{/if}
					<a href={project.url} target="_blank" rel="noopener noreferrer">Source ↗</a>
				</div>
			</div>
		</article>
	{/each}
</div>
