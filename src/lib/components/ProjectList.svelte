<script lang="ts">
	import { onMount } from 'svelte';
	import { formatDateTime, formatMonthYear, formatRelativeTime } from '../format';
	import { isCurrentProject, projectSlug, selectProjects, type Project } from '../projects';
	import { fetchLiveProjects } from '../projects-client';
	import { hasDocsProject } from '../docs';
	import { hasReadmeProject } from '../readmes';
	import { probeRepoFiles, type RepoFiles } from '../repo-files';
	import ProjectLanguage from './ProjectLanguage.svelte';
	import ProjectLinks from './ProjectLinks.svelte';
	import ProjectPinnedBadge from './ProjectPinnedBadge.svelte';
	import ProjectStars from './ProjectStars.svelte';
	import ProjectTopics from './ProjectTopics.svelte';
	import ProjectUpdated from './ProjectUpdated.svelte';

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
	let availability = $state<Record<string, RepoFiles>>({});
	const probedRepos = new Set<string>();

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

	function repoFilesFor(project: Project): RepoFiles {
		const key = project.name.toLowerCase();
		return (
			availability[key] ?? {
				readme: hasReadmeProject(project.name),
				docs: hasDocsProject(project.name)
			}
		);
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

	$effect(() => {
		const names = baseProjects.map((project) => project.name);
		if (typeof window === 'undefined') return;

		for (const name of names) {
			const key = name.toLowerCase();
			if (probedRepos.has(key)) continue;
			probedRepos.add(key);
			void probeRepoFiles(name)
				.then((files) => {
					const previous = availability[key];
					if (
						!previous ||
						previous.readme !== files.readme ||
						previous.docs !== files.docs
					) {
						availability[key] = files;
					}
				})
				.catch(() => {
					probedRepos.delete(key);
				});
		}
	});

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
					class="chip project-filter-chip"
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
				class="btn project-refresh"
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
			<button type="button" class="chip project-clear" onclick={clearFilters}>Clear filters</button>
		{/if}
	</div>
{/if}

{#if filterable && filteredProjects.length === 0}
	<p class="project-empty">No projects match your search or filters.</p>
{:else}
	<div class="project-list">
		{#each filteredProjects as project (project.name)}
			{@const slug = projectSlug(project.name)}
			{@const files = repoFilesFor(project)}
			{@const docsUrl = files.docs ? `/projects/${slug}/docs` : null}
			{@const current = isCurrentProject(project)}
			<article class="project-card">
				<header class="project-card-header">
					<div class="project-card-title">
						<h3>
							{#if files.readme}
								<a href={`/projects/${slug}`}>{project.name}</a>
							{:else}
								<a href={project.url} target="_blank" rel="noopener noreferrer">{project.name}</a>
							{/if}
						</h3>
						{#if current}
							<span class="project-visiting">Currently visiting</span>
						{/if}
					</div>
					<div class="project-card-badges">
						{#if project.pinned}
							<ProjectPinnedBadge />
						{/if}
						<ProjectUpdated pushedAt={project.pushedAt} label={updatedLabel(project.pushedAt)} />
					</div>
				</header>

				{#if project.description}
					<p class="project-description">{project.description}</p>
				{/if}

				<ProjectTopics
					topics={project.topics}
					{filterable}
					{selectedTopic}
					onToggle={toggleTopic}
				/>

				<div class="project-meta">
					<div class="project-meta-stats">
						<ProjectLanguage language={project.language} />
						<ProjectStars stars={project.stars} />
					</div>
					<ProjectLinks project={project} {docsUrl} isCurrent={current} liveMode="popover" />
				</div>
			</article>
		{/each}
	</div>
{/if}
