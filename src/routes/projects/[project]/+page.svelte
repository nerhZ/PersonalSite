<script lang="ts">
	import type { Component } from 'svelte';
	import { formatDateTime, formatMonthYear } from '../../../lib/format';
	import Modal from '../../../lib/components/Modal.svelte';
	import ReadmeToc from '../../../lib/components/ReadmeToc.svelte';
	import { languageColor } from '../../../lib/projects';
	import { site } from '../../../lib/site';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const readmes = import.meta.glob('/src/lib/data/readmes/*.md', {
		eager: true,
		import: 'default'
	}) as Record<string, Component>;

	const project = $derived(data.project);
	const Readme = $derived(readmes[`/src/lib/data/readmes/${project.slug}.md`]);
	const isCurrent = $derived(
		project.name.toLowerCase() === site.repositoryName.toLowerCase()
	);

	let readmeEl: HTMLDivElement | undefined = $state();
	let lightboxOpen = $state(false);
	let lightboxSrc = $state('');
	let lightboxAlt = $state('');
	let lightboxTrigger = $state<HTMLImageElement | undefined>();

	$effect(() => {
		void project.slug;
		if (!readmeEl) return;
		for (const image of readmeEl.querySelectorAll<HTMLImageElement>('img')) {
			image.tabIndex = 0;
			image.setAttribute('role', 'button');
			image.setAttribute(
				'aria-label',
				image.alt ? `Enlarge image: ${image.alt}` : 'Enlarge image'
			);
		}
	});

	function openLightbox(image: HTMLImageElement) {
		lightboxSrc = image.currentSrc || image.src;
		lightboxAlt = image.alt || 'README image';
		lightboxTrigger = image;
		lightboxOpen = true;
	}

	function handleReadmeClick(event: MouseEvent) {
		const target = event.target;
		if (!(target instanceof HTMLImageElement) || target.closest('a')) return;
		openLightbox(target);
	}

	function handleReadmeKeydown(event: KeyboardEvent) {
		if (event.key !== 'Enter' && event.key !== ' ') return;
		const target = event.target;
		if (!(target instanceof HTMLImageElement) || target.closest('a')) return;
		event.preventDefault();
		openLightbox(target);
	}
</script>

<header class="page-header project-readme-header">
	<div class="project-readme-top">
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
	</div>
	<h1>{project.name}</h1>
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
		{#if project.homepage && !isCurrent}
			<a href={project.homepage} target="_blank" rel="noopener noreferrer">Live site ↗</a>
		{/if}
		{#if project.latestRelease}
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
		{/if}
		<a href={project.url} target="_blank" rel="noopener noreferrer">Source ↗</a>
	</div>
</header>

<ReadmeToc headings={project.headings} />

{#if Readme}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div
		class="prose readme-prose"
		bind:this={readmeEl}
		onclick={handleReadmeClick}
		onkeydown={handleReadmeKeydown}
	>
		<Readme />
	</div>
{:else}
	<p class="muted">No README available for this project.</p>
{/if}

<Modal bind:open={lightboxOpen} title={lightboxAlt} trigger={lightboxTrigger} wide>
	<img class="lightbox-image" src={lightboxSrc} alt={lightboxAlt} />
</Modal>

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
