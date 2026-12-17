<script lang="ts">
	import Modal from '../lib/components/Modal.svelte';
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

	let emailModalOpen = $state(false);
	let emailButtonEl: HTMLButtonElement | undefined = $state();
	let copyStatus = $state<'idle' | 'copied'>('idle');
	let copyAnnouncement = $state('');
	let copyTimer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		if (emailModalOpen) return;
		if (copyTimer !== undefined) {
			clearTimeout(copyTimer);
			copyTimer = undefined;
		}
		copyStatus = 'idle';
		copyAnnouncement = '';
	});

	async function copyEmail() {
		let success = false;

		try {
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(site.email);
				success = true;
			}
		} catch {
			// Fall back to a temporary textarea below.
		}

		if (!success) {
			const previouslyFocused = document.activeElement as HTMLElement | null;
			const textarea = document.createElement('textarea');
			textarea.value = site.email;
			textarea.setAttribute('readonly', '');
			textarea.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
			document.body.appendChild(textarea);
			try {
				textarea.select();
				textarea.setSelectionRange(0, textarea.value.length);
				success = document.execCommand('copy');
			} catch {
				success = false;
			} finally {
				textarea.remove();
				previouslyFocused?.focus({ preventScroll: true });
			}
		}

		if (!success) {
			copyStatus = 'idle';
			copyAnnouncement = 'Could not copy email address';
			return;
		}

		copyStatus = 'copied';
		copyAnnouncement = 'Email address copied to clipboard';
		if (copyTimer !== undefined) clearTimeout(copyTimer);
		copyTimer = setTimeout(() => {
			copyStatus = 'idle';
			copyAnnouncement = '';
			copyTimer = undefined;
		}, 900);
	}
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
		<button
			type="button"
			class="hero-cta primary"
			bind:this={emailButtonEl}
			onclick={() => (emailModalOpen = true)}>Email me ↗</button
		>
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

<Modal
	bind:open={emailModalOpen}
	title="contact --email"
	trigger={emailButtonEl}
	describedBy="email-modal-desc"
>
	<div class="email-modal-content">
		<p id="email-modal-desc" class="email-modal-desc">
			Copy the address or open your mail app.
		</p>
		<div class="email-code-block">
			<code class="email-code">{site.email}</code>
			<button
				type="button"
				class="email-copy-btn"
				class:copied={copyStatus === 'copied'}
				data-autofocus
				aria-label={copyStatus === 'copied' ? 'Email address copied' : 'Copy email address'}
				title={copyStatus === 'copied' ? 'Copied' : 'Copy'}
				onclick={copyEmail}
			>
				{#if copyStatus === 'copied'}
					<svg
						viewBox="0 0 16 16"
						aria-hidden="true"
						fill="none"
						stroke="currentColor"
						stroke-width="1.6"
						stroke-linecap="round"
						stroke-linejoin="round"
					>
						<path d="M3 8.5 6.4 12 13 4.5" />
					</svg>
				{:else}
					<svg
						viewBox="0 0 16 16"
						aria-hidden="true"
						fill="none"
						stroke="currentColor"
						stroke-width="1.5"
						stroke-linecap="round"
						stroke-linejoin="round"
					>
						<rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
						<path d="M3.5 10.5A2 2 0 0 1 2.5 9V3.5a1 1 0 0 1 1-1H9a2 2 0 0 1 1.5.7" />
					</svg>
				{/if}
			</button>
		</div>
		<span class="sr-only" aria-live="polite">{copyAnnouncement}</span>
		<div class="email-modal-actions">
			<a
				class="email-action primary"
				href={`mailto:${site.email}`}
				onclick={() => (emailModalOpen = false)}>Mail now ↗</a
			>
			<button type="button" class="email-action" onclick={() => (emailModalOpen = false)}>
				Close
			</button>
		</div>
	</div>
</Modal>

<style>
	.email-modal-content {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
	}

	.email-modal-desc {
		margin: 0;
		color: var(--muted);
		font-family: var(--font-sans);
		font-size: 0.9rem;
		line-height: 1.45;
	}

	.email-code-block {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.55rem 0.6rem 0.55rem 0.75rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--pre-bg);
	}

	.email-code {
		flex: 1;
		min-width: 0;
		color: var(--term-green);
		font-family: var(--font-mono);
		font-size: 0.84rem;
		overflow-wrap: anywhere;
		user-select: all;
	}

	.email-copy-btn {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		width: 2rem;
		height: 2rem;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: transparent;
		color: var(--fg);
		cursor: pointer;
		transition:
			border-color 0.15s ease,
			color 0.15s ease;
	}

	.email-copy-btn svg {
		display: block;
		width: 0.95rem;
		height: 0.95rem;
	}

	.email-copy-btn:hover {
		border-color: var(--term-green);
		color: var(--term-green);
	}

	.email-copy-btn.copied {
		border-color: rgba(151, 219, 174, 0.5);
		color: var(--term-green);
	}

	.email-copy-btn:focus-visible,
	.email-action:focus-visible {
		outline: 2px solid var(--term-green);
		outline-offset: 2px;
	}

	.email-modal-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.55rem;
	}

	.email-action {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.5rem 0.8rem;
		border: 1px solid var(--border);
		border-radius: 7px;
		background: transparent;
		color: var(--fg);
		font: inherit;
		font-size: 0.78rem;
		text-decoration: none;
		cursor: pointer;
		transition:
			border-color 0.15s ease,
			background 0.15s ease,
			color 0.15s ease;
	}

	.email-action:hover {
		border-color: var(--muted);
	}

	.email-action.primary {
		border-color: rgba(151, 219, 174, 0.5);
		background: rgba(151, 219, 174, 0.08);
		color: var(--term-green);
	}

	.email-action.primary:hover {
		border-color: var(--term-green);
		background: var(--term-green);
		color: var(--bg);
	}

	@media (prefers-reduced-motion: reduce) {
		.email-copy-btn,
		.email-action {
			transition: none;
		}
	}
</style>
