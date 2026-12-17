<script lang="ts">
	import { formatDateTime } from '../../lib/format';
	import { site } from '../../lib/site';

	const buildCommit = __BUILD_COMMIT__;
	const buildTime = formatDateTime(__BUILD_TIME__);
	const sourceUrl = `${site.github}/${site.repositoryName}`;
</script>

<header class="page-header site-header">
	<div>
		<h1>This site</h1>
		<p class="muted">How lymbery.dev is built, deployed, and hosted.</p>
	</div>
	<a
		class="source-link"
		href={sourceUrl}
		target="_blank"
		rel="noopener noreferrer"
		aria-label={`View source on GitHub: ${sourceUrl.replace('https://', '')}`}
		>Source ↗</a
	>
</header>

<div class="stack-facts">
	<div class="fact">
		<span>Stack</span>
		<strong>SvelteKit · TypeScript · bun</strong>
	</div>
	<div class="fact">
		<span>Output</span>
		<strong>Prerendered static files</strong>
	</div>
	<div class="fact">
		<span>Host</span>
		<strong>Oracle Cloud · nginx · Cloudflare</strong>
	</div>
	<div class="fact">
		<span>Build</span>
		<strong>{buildCommit} · {buildTime}</strong>
	</div>
</div>

<section class="stack-section" aria-labelledby="request-path">
	<h2 id="request-path">Request path</h2>
	<div class="stack-flow">
		<div class="stack-node">
			<span class="node-tag">Client</span>
			<strong>Browser</strong>
			<small>Prerendered HTML with lightweight Svelte hydration</small>
		</div>
		<div class="stack-connector" aria-hidden="true">↓ HTTPS</div>
		<div class="stack-node">
			<span class="node-tag">Edge</span>
			<strong>Cloudflare</strong>
			<small>DNS · reverse proxy · edge TLS</small>
		</div>
		<div class="stack-connector" aria-hidden="true">↓ HTTPS origin</div>
		<div class="stack-node">
			<span class="node-tag">Origin</span>
			<strong>nginx</strong>
			<small>Oracle Cloud VM · Ubuntu · origin certificate</small>
		</div>
		<div class="stack-connector" aria-hidden="true">↓ static files</div>
		<div class="stack-node">
			<span class="node-tag">Release</span>
			<strong>current → releases/&lt;timestamp&gt;</strong>
			<small>SvelteKit build output · atomic symlink switch</small>
		</div>
	</div>
</section>

<section class="stack-section stack-prose" aria-labelledby="how-it-works">
	<h2 id="how-it-works">How it works</h2>
	<p>
		This site is a SvelteKit app compiled with <code>adapter-static</code>. Every page is
		prerendered at build time into plain HTML, CSS, and JavaScript. There is no application server,
		database, or runtime backend.
	</p>
	<p>
		Cloudflare handles DNS, proxying, and edge TLS. Requests reach nginx running on a small Oracle
		Cloud Ubuntu VM. nginx serves the current release symlink, redirects HTTP to HTTPS, caches
		hashed assets for a year, and keeps HTML fresh with <code>no-cache</code>.
	</p>
	<p>
		Deploys are built on the server with bun. Each build is copied into a new timestamped release
		directory, the <code>current</code> symlink is swapped atomically, and the five newest releases
		are kept. Content-only changes need no nginx reload.
	</p>
	<div class="deploy-flow" aria-label="Deploy pipeline">
		<span>git push</span>
		<span class="arrow" aria-hidden="true">→</span>
		<span>./deploy.sh</span>
		<span class="arrow" aria-hidden="true">→</span>
		<span>bun run build</span>
		<span class="arrow" aria-hidden="true">→</span>
		<span>releases/&lt;timestamp&gt;</span>
	</div>
	<h2>Small extras</h2>
	<p>
		The <a href="/terminal">terminal</a> and <a href="/arcade">arcade games</a> run entirely in your
		browser. Pinned projects start from a checked-in snapshot generated from GitHub and refresh from
		GitHub's public API in your browser, which shares your IP address with GitHub; the response is
		cached locally for 15 minutes. No analytics, cookies, or third-party scripts.
	</p>
</section>

<style>
.site-header {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	justify-content: space-between;
	gap: 0.75rem 1rem;
}

.site-header > div {
	min-width: 0;
}

.source-link {
	display: inline-flex;
	flex-shrink: 0;
	align-items: center;
	padding: 0.4rem 0.7rem;
	border: 1px solid rgba(151, 219, 174, 0.35);
	border-radius: 6px;
	background: rgba(151, 219, 174, 0.06);
	color: var(--link);
	font-family: var(--font-mono);
	font-size: 0.76rem;
	text-decoration: none;
	white-space: nowrap;
	transition:
		border-color 0.15s ease,
		background 0.15s ease,
		color 0.15s ease;
}

.source-link:hover {
	border-color: var(--term-green);
	background: var(--term-green);
	color: var(--bg);
}

.source-link:focus-visible {
	outline: 2px solid var(--term-green);
	outline-offset: 2px;
}

.stack-facts {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.75rem;
	margin-bottom: 2.5rem;
}

.fact {
	display: flex;
	flex-direction: column;
	gap: 0.15rem;
	padding: 0.75rem 0.9rem;
	border: 1px solid var(--border);
	border-radius: 8px;
	background: rgba(255, 255, 255, 0.02);
}

.fact span {
	color: var(--muted);
	font-family: var(--font-mono);
	font-size: 0.68rem;
	letter-spacing: 0.08em;
	text-transform: uppercase;
}

.fact strong {
	font-family: var(--font-mono);
	font-size: 0.78rem;
	font-weight: 500;
	line-height: 1.45;
}

.stack-section {
	margin-bottom: 2.5rem;
}

.stack-section h2 {
	display: flex;
	align-items: baseline;
	gap: 0.5rem;
	margin: 0 0 0.9rem;
	color: var(--fg);
	font-family: var(--font-mono);
	font-size: 0.9rem;
	font-weight: 600;
	letter-spacing: 0;
	text-transform: lowercase;
}

.stack-section h2::before {
	content: '$';
	color: var(--term-green);
}

.stack-flow {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
}

.stack-node {
	display: flex;
	flex-direction: column;
	gap: 0.1rem;
	padding: 0.85rem 1rem;
	border: 1px solid var(--border);
	border-radius: 8px;
	background: rgba(255, 255, 255, 0.02);
}

.stack-node strong {
	font-size: 0.95rem;
	font-weight: 600;
}

.stack-node small {
	color: var(--muted);
	font-size: 0.8125rem;
}

.node-tag {
	color: var(--accent);
	font-family: var(--font-mono);
	font-size: 0.7rem;
	letter-spacing: 0.08em;
	text-transform: uppercase;
}

.stack-connector {
	color: var(--muted);
	font-family: var(--font-mono);
	font-size: 0.75rem;
	text-align: center;
}

.stack-prose p {
	margin: 0 0 1rem;
	color: var(--muted);
}

.stack-prose p:last-child {
	margin-bottom: 0;
}

.stack-prose code {
	padding: 0.12em 0.35em;
	border-radius: 4px;
	background: var(--code-bg);
	font-family: var(--font-mono);
	font-size: 0.85em;
}

.stack-prose h2:not(:first-child) {
	margin-top: 2rem;
}

.deploy-flow {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.45rem;
	margin: 1.25rem 0 0;
	padding: 0.75rem 0.9rem;
	border: 1px solid var(--border);
	border-radius: 8px;
	background: rgba(255, 255, 255, 0.02);
	color: var(--fg);
	font-family: var(--font-mono);
	font-size: 0.78rem;
}

.deploy-flow .arrow {
	color: var(--muted);
}

@media (max-width: 480px) {
	.site-header {
		align-items: flex-start;
	}

	.stack-facts {
		grid-template-columns: 1fr;
	}
}

@media (prefers-reduced-motion: reduce) {
	.source-link {
		transition: none;
	}
}
</style>
