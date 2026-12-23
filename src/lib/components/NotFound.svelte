<script lang="ts">
	let { path }: { path: string } = $props();

	const displayPath = $derived(path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path);
</script>

<div class="not-found-output" aria-label="Page not found">
	<p class="line">
		<span class="prompt">visitor@lymbery.dev:~$</span>
		<span class="missing-path">{displayPath}</span>
	</p>
	<p class="line error">
		command not found: <span class="missing-path">{displayPath}</span>
	</p>
	<h1 class="line">404 - page not found</h1>
	<p class="line">
		Try <a href="/">cd ~</a> or <a href="/terminal">open terminal</a>.<span
			class="cursor"
			aria-hidden="true"
		></span>
	</p>
</div>

<style>
	.not-found-output {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		font-family: var(--font-mono);
		font-size: 0.9rem;
		line-height: 1.6;
	}

	.line {
		margin: 0;
		font: inherit;
		white-space: normal;
		overflow-wrap: anywhere;
	}

	.prompt {
		color: var(--term-green);
		white-space: nowrap;
	}

	.error {
		color: var(--term-red);
	}

	h1.line {
		color: var(--term-muted);
	}

	.not-found-output .line a {
		display: inline-block;
		padding-block: 0.15rem;
	}

	.cursor {
		display: inline-block;
		width: 0.3ch;
		height: 1.05em;
		margin-left: 0.35rem;
		vertical-align: -0.18em;
		background: var(--term-green);
		animation: blink 1.1s steps(1) infinite;
	}

	@keyframes blink {
		50% {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.cursor {
			animation: none;
		}
	}

	@media (max-width: 480px) {
		.not-found-output {
			font-size: 0.8rem;
		}
	}
</style>
