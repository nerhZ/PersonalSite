<script lang="ts">
	import PostList from '../lib/components/PostList.svelte';
	import ProjectList from '../lib/components/ProjectList.svelte';
	import { site } from '../lib/site';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const explore = [
		{
			href: '/terminal',
			command: 'open terminal',
			title: 'Terminal',
			description: 'A tiny shell for this site. Try help, projects, or open arcade.'
		},
		{
			href: '/arcade',
			command: 'open arcade',
			title: 'Arcade',
			description: 'Small browser games: Snake, 2048, and Breakout.'
		},
		{
			href: '/site',
			command: 'cat this-site',
			title: 'This site',
			description: 'How lymbery.dev is built, deployed, and hosted.'
		}
	];
</script>

<section class="hero">
	<h1>James Lymbery</h1>
	<p class="hero-role">Software Engineer @ SOLARPORT</p>
	<p class="hero-lede">
		Project showcase, as well as interactive pages such as <a href="/terminal">Terminal</a> and
		<a href="/arcade">Arcade</a>.
	</p>
	<div class="hero-actions" aria-label="Contact links">
		<span class="hero-actions-label">Get in touch</span>
		<a class="hero-cta primary" href={`mailto:${site.email}`}>Email me ↗</a>
	</div>
</section>

<section class="home-section">
	<div class="section-heading">
		<h2>Projects</h2>
		<a href="/projects">All projects →</a>
	</div>
	<ProjectList projects={data.projects} limit={5} />
</section>

<section class="home-section">
	<div class="section-heading">
		<h2>Explore</h2>
	</div>
	<div class="explore-grid">
		{#each explore as item (item.href)}
			<a class="explore-card" href={item.href}>
				<span class="explore-kicker">
					<span class="term-prompt" aria-hidden="true">$</span>
					{item.command}
				</span>
				<strong>{item.title}</strong>
				<span class="explore-description">{item.description}</span>
			</a>
		{/each}
	</div>
</section>

{#if site.showBlog}
	<section class="home-section">
		<div class="section-heading">
			<h2>Writing</h2>
			<a href="/blog">All posts →</a>
		</div>
		{#if data.posts.length > 0}
			<PostList posts={data.posts} />
		{:else}
			<p class="muted">No posts yet.</p>
		{/if}
	</section>
{/if}
