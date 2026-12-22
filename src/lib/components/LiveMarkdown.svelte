<script lang="ts">
	import type { ReadmeHeading } from '../readmes';
	import {
		fetchRawMarkdown,
		readCachedMarkdown,
		renderProjectMarkdown,
		writeCachedMarkdown,
		type MarkdownKind
	} from '../live-markdown';
	import MarkdownContent from './MarkdownContent.svelte';

	type LoadState =
		| { status: 'loading' }
		| { status: 'error'; message: string }
		| { status: 'ready'; html: string; revision: number };

	let {
		slug,
		repoName,
		kind,
		hasDocs = false,
		headings = $bindable<ReadmeHeading[]>([])
	}: {
		slug: string;
		repoName: string;
		kind: MarkdownKind;
		hasDocs?: boolean;
		headings?: ReadmeHeading[];
	} = $props();

	let loadState = $state<LoadState>({ status: 'loading' });
	let retryCount = $state(0);
	let revision = 0;
	let loadSequence = 0;

	$effect(() => {
		void slug;
		void repoName;
		void kind;
		void hasDocs;
		void retryCount;

		const requestId = ++loadSequence;
		let cancelled = false;
		loadState = { status: 'loading' };
		headings = [];

		const cached = readCachedMarkdown(slug, kind);
		const context = { repo: repoName, slug, hasDocs };
		const freshPromise = fetchRawMarkdown(repoName, kind).then(
			(result) => ({ ok: true as const, result }),
			(error: unknown) => ({ ok: false as const, error })
		);

		void (async () => {
			let renderedCache = false;
			if (cached) {
				try {
					const rendered = await renderProjectMarkdown(
						cached.markdown,
						{ ...context, branch: cached.branch },
						kind
					);
					if (cancelled || requestId !== loadSequence) return;
					revision += 1;
					loadState = { status: 'ready', html: rendered.html, revision };
					headings = rendered.headings;
					renderedCache = true;
				} catch {
					renderedCache = false;
				}
			}

			const freshOutcome = await freshPromise;
			if (cancelled || requestId !== loadSequence) return;

			if (!freshOutcome.ok) {
				if (!renderedCache) {
					headings = [];
					loadState = {
						status: 'error',
						message:
							kind === 'docs'
								? 'Could not load documentation. Check your connection and try again.'
								: 'Could not load the README. Check your connection and try again.'
					};
				}
				return;
			}

			const fresh = freshOutcome.result;

			if (
				renderedCache &&
				cached &&
				cached.markdown === fresh.markdown &&
				cached.branch === fresh.branch
			) {
				writeCachedMarkdown(slug, kind, fresh.markdown, fresh.branch);
				return;
			}

			try {
				const rendered = await renderProjectMarkdown(
					fresh.markdown,
					{ ...context, branch: fresh.branch },
					kind
				);
				if (cancelled || requestId !== loadSequence) return;
				writeCachedMarkdown(slug, kind, fresh.markdown, fresh.branch);
				revision += 1;
				loadState = { status: 'ready', html: rendered.html, revision };
				headings = rendered.headings;
			} catch {
				if (!renderedCache && !cancelled && requestId === loadSequence) {
					headings = [];
					loadState = {
						status: 'error',
						message:
							kind === 'docs'
								? 'Could not render documentation. Try reloading the page.'
								: 'Could not render the README. Try reloading the page.'
					};
				}
			}
		})();

		return () => {
			cancelled = true;
		};
	});
</script>

{#if loadState.status === 'loading'}
	<div class="markdown-loading" role="status" aria-live="polite">
		<span class="markdown-spinner" aria-hidden="true"></span>
		<span>Loading {kind === 'docs' ? 'documentation' : 'README'}…</span>
	</div>
{:else if loadState.status === 'error'}
	<div class="markdown-error" role="alert">
		<p>{loadState.message}</p>
		<button
			type="button"
			class="markdown-retry"
			onclick={() => {
				retryCount += 1;
			}}>Retry</button
		>
	</div>
{:else}
	<MarkdownContent html={loadState.html} contentKey={`${slug}-${kind}-${loadState.revision}`} />
{/if}

<style>
	.markdown-loading {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		min-height: 16rem;
		color: var(--muted);
		font-family: var(--font-mono);
		font-size: 0.8rem;
	}

	.markdown-spinner {
		width: 1.5rem;
		height: 1.5rem;
		border: 2px solid var(--border);
		border-top-color: var(--term-green);
		border-radius: 50%;
		animation: markdown-spin 0.8s linear infinite;
	}

	@keyframes markdown-spin {
		to {
			transform: rotate(360deg);
		}
	}

	.markdown-error {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 1rem 1.1rem;
		border: 1px solid var(--border);
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.02);
		color: var(--muted);
		font-family: var(--font-mono);
		font-size: 0.8rem;
	}

	.markdown-error p {
		margin: 0;
	}

	.markdown-retry {
		padding: 0.35rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: transparent;
		color: var(--fg);
		font: inherit;
		cursor: pointer;
	}

	.markdown-retry:hover {
		border-color: var(--muted);
	}

	.markdown-retry:focus-visible {
		outline: 2px solid var(--term-green);
		outline-offset: 2px;
	}

	@media (prefers-reduced-motion: reduce) {
		.markdown-spinner {
			animation: none;
		}
	}
</style>
