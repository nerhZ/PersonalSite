<script lang="ts">
	import { onMount } from 'svelte';
	import { formatDateTime, formatMonthYear, formatRelativeTime } from '../format';
	import { languageColor, selectProjects, type Project } from '../projects';
	import { fetchLiveProjects } from '../projects-client';
	import { docsHref, isDocsHomepage } from '../docs';
	import { readmeHref } from '../readmes';
	import { site } from '../site';
	import Popover from './Popover.svelte';

	let {
		projects: staticProjects,
		limit,
		filterable = false
	}: { projects: Project[]; limit?: number; filterable?: boolean } = $props();

	let liveProjects = $state<Project[] | null>(null);
	let syncSource = $state<'loading' | 'live' | 'cache' | 'static'>('static');
	let syncedAt = $state<number | null>(null);
	let refreshing = $state(false);
	let refreshFailed = $state(false);
	let mounted = $state(false);
	let now = $state(Date.now());

	let query = $state('');
	let selectedLanguage = $state('all');
	let selectedTopic = $state<string | null>(null);

	const currentRepoName = site.repositoryName.toLowerCase();

	const fullProjects = $derived(selectProjects(liveProjects ?? staticProjects));
	const baseProjects = $derived(selectProjects(liveProjects ?? staticProjects, limit));
	const languages = $derived(
		[
			...new Set(
				fullProjects
					.map((project) => project.language)
					.filter((language): language is string => Boolean(language))
			)
		].sort((a, b) => a.localeCompare(b))
	);

	const filteredProjects = $derived.by(() => {
		if (!filterable) return baseProjects;
		const search = query.trim().toLowerCase();
		return baseProjects.filter((project) => {
			if (selectedLanguage !== 'all' && project.language !== selectedLanguage) return false;
			if (
				selectedTopic &&
				!project.topics.some((topic) => topic.toLowerCase() === selectedTopic!.toLowerCase())
			) {
				return false;
			}
			if (!search) return true;
			const haystack = [
				project.name,
				project.description ?? '',
				project.language ?? '',
				...project.topics
			]
				.join(' ')
				.toLowerCase();
			return haystack.includes(search);
		});
	});

	const hasActiveFilters = $derived(
		Boolean(query.trim()) || selectedLanguage !== 'all' || selectedTopic !== null
	);

	const syncStatusText = $derived.by(() => {
		switch (syncSource) {
			case 'loading':
				return 'Checking GitHub…';
			case 'cache':
				return syncedAt
					? `Cached GitHub data · fetched ${formatRelativeTime(new Date(syncedAt), now)}`
					: 'Cached GitHub data';
			case 'live':
				return syncedAt
					? `Live from GitHub · fetched ${formatRelativeTime(new Date(syncedAt), now)}`
					: 'Live from GitHub';
			case 'static':
				return 'Bundled snapshot';
		}
	});

	function isCurrentRepo(project: Project): boolean {
		return project.name.toLowerCase() === currentRepoName;
	}

	function updatedLabel(iso: string): string {
		return mounted ? formatRelativeTime(iso, now) : formatMonthYear(iso);
	}

	function toggleTopic(topic: string) {
		selectedTopic =
			selectedTopic?.toLowerCase() === topic.toLowerCase() ? null : topic;
	}

	function clearFilters() {
		query = '';
		selectedLanguage = 'all';
		selectedTopic = null;
	}

	async function refreshProjects() {
		if (refreshing) return;
		refreshing = true;
		refreshFailed = false;
		const result = await fetchLiveProjects(staticProjects, { force: true });
		if (result.source === 'static') {
			refreshFailed = true;
		} else {
			liveProjects = result.projects;
			syncSource = result.source;
			syncedAt = result.fetchedAt;
		}
		now = Date.now();
		refreshing = false;
	}

	onMount(() => {
		let cancelled = false;
		const clock = window.setInterval(() => {
			now = Date.now();
		}, 60_000);

		mounted = true;
		now = Date.now();
		syncSource = 'loading';
		void fetchLiveProjects(staticProjects)
			.then((result) => {
				if (cancelled) return;
				liveProjects = result.projects;
				syncSource = result.source;
				syncedAt = result.fetchedAt;
				now = Date.now();
			})
			.catch(() => {
				if (!cancelled) syncSource = 'static';
			});

		return () => {
			cancelled = true;
			window.clearInterval(clock);
		};
	});
</script>

{#if filterable}
	<div class="project-toolbar">
		<div class="project-controls">
			<label class="project-search">
				<span class="sr-only">Search projects</span>
				<input type="search" placeholder="Search projects…" bind:value={query} />
			</label>
			<label class="project-select">
				<span class="sr-only">Filter by language</span>
				<select bind:value={selectedLanguage}>
					<option value="all">All languages</option>
					{#each languages as language (language)}
						<option value={language}>{language}</option>
					{/each}
				</select>
			</label>
			{#if selectedTopic}
				<button
					type="button"
					class="project-filter-chip"
					onclick={() => (selectedTopic = null)}
					aria-label={`Clear topic filter ${selectedTopic}`}
				>
					topic: {selectedTopic} <span aria-hidden="true">×</span>
				</button>
			{/if}
		</div>
		<div class="project-sync">
			<span
				class="project-sync-status"
				title={syncedAt ? formatDateTime(new Date(syncedAt)) : undefined}
			>
				{syncStatusText}
			</span>
			<button
				type="button"
				class="project-refresh"
				onclick={refreshProjects}
				disabled={refreshing || syncSource === 'loading'}
			>
				{refreshing ? 'Refreshing…' : 'Refresh'}
			</button>
		</div>
	</div>
	{#if refreshFailed}
		<p class="project-refresh-error" role="status">
			Couldn’t refresh from GitHub. Showing the last available data.
		</p>
	{/if}
	<div class="project-count" aria-live="polite">
		<span>Showing {filteredProjects.length} of {fullProjects.length} project{fullProjects.length === 1 ? '' : 's'}</span>
		{#if hasActiveFilters}
			<button type="button" class="project-clear" onclick={clearFilters}>Clear filters</button>
		{/if}
	</div>
{/if}

{#if filterable && filteredProjects.length === 0}
	<p class="project-empty">No projects match your search or filters.</p>
{:else}
	<div class="project-list">
		{#each filteredProjects as project (project.name)}
			{@const docsUrl = docsHref(project.name)}
			{@const docsIsHomepage = isDocsHomepage(project.homepage, project.name)}
			<article class="project-card">
				<header class="project-card-header">
					<div class="project-card-title">
						<h3>
							{#if readmeHref(project.name)}
								<a href={readmeHref(project.name)}>{project.name}</a>
							{:else}
								<a href={project.url} target="_blank" rel="noopener noreferrer">{project.name}</a>
							{/if}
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
						<span class="project-updated">
							Updated
							<time datetime={project.pushedAt} title={formatDateTime(project.pushedAt)}>
								{updatedLabel(project.pushedAt)}
							</time>
						</span>
					</div>
				</header>

				{#if project.description}
					<p class="project-description">{project.description}</p>
				{/if}

				{#if project.topics.length > 0}
					<ul class="project-topics" aria-label="Topics">
						{#each project.topics as topic (topic)}
							<li>
								{#if filterable}
									<button
										type="button"
										class="project-topic project-topic-button"
										class:active={selectedTopic?.toLowerCase() === topic.toLowerCase()}
										aria-pressed={selectedTopic?.toLowerCase() === topic.toLowerCase()}
										onclick={() => toggleTopic(topic)}>{topic}</button
									>
								{:else}
									<span class="project-topic">{topic}</span>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}

				<div class="project-meta">
					<div class="project-meta-stats">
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
								></span
							>
						{/if}
					</div>

					<div class="project-links">
						{#if project.homepage && !docsIsHomepage}
							<span class="project-link-item">
								{#if isCurrentRepo(project)}
									<Popover
										label="Already here"
										className="project-link-disabled"
										ariaLabel="Live site, already here"
										align="end"
									>
										Live site
									</Popover>
								{:else}
									<a href={project.homepage} target="_blank" rel="noopener noreferrer"
										>Live site ↗</a
									>
								{/if}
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
						{#if docsUrl}
							<span class="project-link-item"><a href={docsUrl}>Docs</a></span>
						{/if}
						<span class="project-link-item">
							<a href={project.url} target="_blank" rel="noopener noreferrer">Source ↗</a>
						</span>
					</div>
				</div>
			</article>
		{/each}
	</div>
{/if}
