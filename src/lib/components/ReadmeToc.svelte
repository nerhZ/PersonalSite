<script lang="ts">
	import type { ReadmeHeading } from '../readmes';

	interface TocNode extends ReadmeHeading {
		children: TocNode[];
	}

	let {
		headings,
		title = 'contents',
		ariaLabel = 'README sections',
		eyebrowHref = '',
		eyebrowLabel = ''
	}: {
		headings: ReadmeHeading[];
		title?: string;
		ariaLabel?: string;
		eyebrowHref?: string;
		eyebrowLabel?: string;
	} = $props();

	function buildTree(items: ReadmeHeading[]): TocNode[] {
		const root: TocNode[] = [];
		const stack: TocNode[] = [];
		for (const item of items) {
			const node: TocNode = { ...item, children: [] };
			while (stack.length > 0 && stack[stack.length - 1].level >= node.level) {
				stack.pop();
			}
			if (stack.length === 0) {
				root.push(node);
			} else {
				stack[stack.length - 1].children.push(node);
			}
			stack.push(node);
		}
		return root;
	}

	function tocLabel(text: string): string {
		let label = text.trim();
		let previous = '';
		while (label && label !== previous) {
			previous = label;
			label = label
				.replace(
					/\s*\([^()]*\.(?:rs|toml|md|json|nsi|ps1|sh|css|svelte|ts|js|txt|ya?ml|lock)\b[^()]*\)\s*$/i,
					''
				)
				.trim();
		}
		return label || text;
	}

	let activeId = $state('');
	let flyoutOpen = $state(false);
	let slimEl: HTMLElement | undefined = $state();
	let tocTree = $derived(buildTree(headings));
	let activePath = $derived.by(() => {
		const path = new Set<string>();
		if (!activeId) return path;
		const index = headings.findIndex((heading) => heading.id === activeId);
		if (index === -1) return path;
		path.add(activeId);
		let level = headings[index].level;
		for (let i = index - 1; i >= 0 && level > 2; i -= 1) {
			if (headings[i].level < level) {
				path.add(headings[i].id);
				level = headings[i].level;
			}
		}
		return path;
	});
	let pinnedId = '';
	let programmaticScroll = false;
	let settleTimer = 0;
	let scheduleUpdate = () => {};

	function clearSettleTimer() {
		if (!settleTimer) return;
		clearTimeout(settleTimer);
		settleTimer = 0;
	}

	function markProgrammaticScroll() {
		programmaticScroll = true;
		clearSettleTimer();
		settleTimer = window.setTimeout(() => {
			settleTimer = 0;
			programmaticScroll = false;
			if (!pinnedId) return;
			const target = document.getElementById(pinnedId);
			if (!target) {
				pinnedId = '';
				scheduleUpdate();
				return;
			}
			const rect = target.getBoundingClientRect();
			if (rect.bottom <= 0 || rect.top >= window.innerHeight) {
				pinnedId = '';
				scheduleUpdate();
			}
		}, 250);
	}

	function handleTopClick(event: MouseEvent) {
		if (
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		) {
			return;
		}
		event.preventDefault();
		pinnedId = '';
		programmaticScroll = false;
		clearSettleTimer();
		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
		history.replaceState(history.state, '', `${location.pathname}${location.search}`);
	}

	function handleTocClick(event: MouseEvent, heading: ReadmeHeading) {
		if (
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		) {
			return;
		}
		const target = document.getElementById(heading.id);
		if (!target) return;
		event.preventDefault();
		pinnedId = heading.id;
		activeId = heading.id;
		markProgrammaticScroll();
		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
		history.replaceState(history.state, '', `#${heading.id}`);
	}

	function isTouchTap(event: MouseEvent): boolean {
		const pointerType = (event as PointerEvent).pointerType;
		if (pointerType) return pointerType === 'touch';
		return event.detail > 0 && window.matchMedia('(hover: none)').matches;
	}

	function handleSlimClick(event: MouseEvent, heading: ReadmeHeading) {
		if (isTouchTap(event)) {
			if (!flyoutOpen) {
				event.preventDefault();
				flyoutOpen = true;
				return;
			}
			flyoutOpen = false;
		}
		handleTocClick(event, heading);
	}

	function handleTocLinkClick(event: MouseEvent, heading: ReadmeHeading) {
		flyoutOpen = false;
		handleTocClick(event, heading);
	}

	function handlePanelTopClick(event: MouseEvent) {
		flyoutOpen = false;
		handleTopClick(event);
	}

	$effect(() => {
		if (!flyoutOpen) return;
		const handlePointerDown = (event: PointerEvent) => {
			if (slimEl && event.target instanceof Node && slimEl.contains(event.target)) return;
			flyoutOpen = false;
		};
		const handleEscape = (event: KeyboardEvent) => {
			if (event.key === 'Escape') flyoutOpen = false;
		};
		document.addEventListener('pointerdown', handlePointerDown);
		document.addEventListener('keydown', handleEscape);
		return () => {
			document.removeEventListener('pointerdown', handlePointerDown);
			document.removeEventListener('keydown', handleEscape);
		};
	});

	$effect(() => {
		const items = headings;
		if (typeof window === 'undefined' || items.length === 0) {
			activeId = '';
			return;
		}

		let frame = 0;
		const update = () => {
			frame = 0;
			if (pinnedId) return;
			const elements = items
				.map((heading) => document.getElementById(heading.id))
				.filter((element): element is HTMLElement => element !== null);
			if (elements.length === 0) return;
			let current = elements[0].id;
			for (const element of elements) {
				if (element.getBoundingClientRect().top <= 112) {
					current = element.id;
				}
			}
			if (
				document.documentElement.scrollHeight > window.innerHeight + 2 &&
				window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
			) {
				current = elements[elements.length - 1].id;
			}
			activeId = current;
		};
		const schedule = () => {
			if (frame) return;
			frame = requestAnimationFrame(update);
		};
		scheduleUpdate = schedule;
		const handleScroll = () => {
			if (programmaticScroll) {
				markProgrammaticScroll();
				return;
			}
			if (pinnedId) pinnedId = '';
			schedule();
		};
		const releasePin = () => {
			if (!pinnedId) return;
			pinnedId = '';
			programmaticScroll = false;
			clearSettleTimer();
			schedule();
		};
		const handleKeydown = (event: KeyboardEvent) => {
			if (
				event.key === 'ArrowUp' ||
				event.key === 'ArrowDown' ||
				event.key === 'PageUp' ||
				event.key === 'PageDown' ||
				event.key === 'Home' ||
				event.key === 'End' ||
				event.key === ' '
			) {
				releasePin();
			}
		};
		const handleHashChange = () => {
			pinnedId = '';
			programmaticScroll = false;
			clearSettleTimer();
			schedule();
		};

		schedule();
		window.addEventListener('scroll', handleScroll, { passive: true });
		window.addEventListener('resize', schedule);
		window.addEventListener('hashchange', handleHashChange);
		window.addEventListener('wheel', releasePin, { passive: true });
		window.addEventListener('touchstart', releasePin, { passive: true });
		window.addEventListener('keydown', handleKeydown);
		return () => {
			if (frame) cancelAnimationFrame(frame);
			if (scheduleUpdate === schedule) scheduleUpdate = () => {};
			clearSettleTimer();
			pinnedId = '';
			programmaticScroll = false;
			window.removeEventListener('scroll', handleScroll);
			window.removeEventListener('resize', schedule);
			window.removeEventListener('hashchange', handleHashChange);
			window.removeEventListener('wheel', releasePin);
			window.removeEventListener('touchstart', releasePin);
			window.removeEventListener('keydown', handleKeydown);
		};
	});
</script>

{#snippet tocList(nodes: TocNode[], nested: boolean)}
	<ul class="readme-toc-links" class:readme-toc-children={nested}>
		{#each nodes as heading (heading.id)}
			<li>
				<a
					href={`#${heading.id}`}
					class={`depth-${heading.level}`}
					class:active-branch={activePath.has(heading.id) && activeId !== heading.id}
					title={heading.text}
					aria-current={activeId === heading.id ? 'location' : undefined}
					onclick={(event) => handleTocLinkClick(event, heading)}
				>
					<span class="readme-toc-label">{tocLabel(heading.text)}</span>
				</a>
				{#if heading.children.length > 0}
					{@render tocList(heading.children, true)}
				{/if}
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet tocPanel()}
	{#if eyebrowHref && eyebrowLabel}
		<a class="readme-toc-eyebrow" href={eyebrowHref} onclick={() => (flyoutOpen = false)}>
			<span aria-hidden="true">←</span>
			<span>{eyebrowLabel}</span>
		</a>
	{/if}
	<a
		class="readme-toc-title"
		href="#main-content"
		title="Back to top"
		aria-label="Back to top"
		onclick={handlePanelTopClick}>{title}</a
	>
	{@render tocList(tocTree, false)}
{/snippet}

{#if headings.length > 0}
	<nav class="readme-toc-rail" aria-label={ariaLabel}>
		<div class="readme-toc-panel">
			{@render tocPanel()}
		</div>
	</nav>

	<nav
		class="readme-toc-slim"
		class:open={flyoutOpen}
		aria-label={ariaLabel}
		bind:this={slimEl}
	>
		<div class="readme-toc-slim-ticks">
			{#each headings as heading (heading.id)}
				<a
					href={`#${heading.id}`}
					class={`depth-${heading.level}`}
					aria-label={heading.text}
					title={heading.text}
					aria-current={activeId === heading.id ? 'location' : undefined}
					onclick={(event) => handleSlimClick(event, heading)}
				></a>
			{/each}
		</div>
		<div class="readme-toc-flyout">
			<div class="readme-toc-flyout-panel">
				{@render tocPanel()}
			</div>
		</div>
	</nav>
{/if}

<style>
	.readme-toc-rail,
	.readme-toc-slim {
		display: none;
	}

	.readme-toc-eyebrow {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		min-height: 24px;
		margin-bottom: 0.3rem;
		padding: 0.15rem 0.55rem;
		color: var(--link);
		font-family: var(--font-mono);
		font-size: 0.72rem;
		text-decoration: none;
	}

	.readme-toc-eyebrow:hover {
		color: var(--link-hover);
		text-decoration: underline;
	}

	.readme-toc-title {
		display: flex;
		align-items: center;
		min-height: 24px;
		margin-bottom: 0.35rem;
		padding: 0.2rem 0.55rem 0.55rem;
		border-bottom: 1px solid var(--border);
		color: var(--fg);
		font-family: var(--font-sans);
		font-size: 0.85rem;
		font-weight: 700;
		letter-spacing: -0.02em;
		text-decoration: none;
	}

	.readme-toc-title:hover {
		color: var(--term-green);
	}

	.readme-toc-panel,
	.readme-toc-flyout-panel {
		border: 1px solid var(--border);
		border-radius: var(--radius-panel);
		box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
		font-family: var(--font-mono);
		backdrop-filter: blur(10px);
	}

	.readme-toc-links {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.readme-toc-children {
		gap: 0.05rem;
		margin: 0.15rem 0 0.25rem 0.35rem;
		padding-left: 0.5rem;
		border-left: 1px solid var(--border);
	}

	.readme-toc-links a {
		display: flex;
		align-items: flex-start;
		gap: 0.25rem;
		min-width: 0;
		min-height: 24px;
		padding: 0.3rem 0.45rem;
		border-radius: 6px;
		color: var(--muted);
		line-height: 1.3;
		text-decoration: none;
	}

	.readme-toc-label {
		flex: 1;
		min-width: 0;
		hyphens: none;
		overflow-wrap: break-word;
		text-wrap: balance;
		word-break: normal;
	}

	.readme-toc-links a::before {
		content: '>';
		flex-shrink: 0;
		color: transparent;
		font-weight: 600;
	}

	.readme-toc-links a:hover {
		background: rgba(255, 255, 255, 0.04);
		color: var(--fg);
	}

	.readme-toc-links a.depth-2 {
		padding-top: 0.34rem;
		padding-bottom: 0.34rem;
		color: var(--fg);
		font-weight: 600;
	}

	.readme-toc-links .readme-toc-children a {
		padding-top: 0.24rem;
		padding-bottom: 0.24rem;
		color: var(--term-muted);
		font-size: 0.68rem;
		font-weight: 400;
	}

	.readme-toc-links .readme-toc-children a:hover {
		color: var(--fg);
	}

	.readme-toc-links .readme-toc-children .readme-toc-children a {
		font-size: 0.65rem;
	}

	.readme-toc-links a[aria-current='location'] {
		background: rgba(151, 219, 174, 0.08);
		color: var(--fg);
		font-weight: 600;
	}

	.readme-toc-links a[aria-current='location']::before {
		color: var(--term-green);
	}

	.readme-toc-links a.active-branch {
		color: var(--fg);
		font-weight: 600;
	}

	.readme-toc-links a.active-branch::before {
		color: var(--muted);
	}

	@media (min-width: 1200px) {
		.readme-toc-rail {
			position: fixed;
			top: 4.25rem;
			bottom: 1.25rem;
			left: max(
				calc(var(--page-gutter) + var(--safe-left)),
				calc((100vw - var(--page-total, var(--readme-total))) / 2)
			);
			z-index: 15;
			display: flex;
			flex-direction: column;
			justify-content: center;
			width: var(--page-toc-left-width, var(--rail-width));
			pointer-events: none;
		}

		.readme-toc-panel {
			width: 100%;
			max-height: calc(100vh - 5.5rem);
			overflow-y: auto;
			padding: 0.75rem;
			background: rgba(14, 13, 12, 0.82);
			font-size: 0.72rem;
			pointer-events: auto;
			scrollbar-width: thin;
		}
	}

	@media (max-width: 1199.98px) {
		.readme-toc-slim {
			position: fixed;
			top: 4.25rem;
			bottom: 1.25rem;
			left: max(
				calc(var(--page-gutter) + var(--safe-left)),
				calc((100vw - var(--page-total, var(--readme-total))) / 2)
			);
			z-index: 16;
			display: flex;
			flex-direction: column;
			justify-content: center;
			width: var(--rail-slim-width);
			pointer-events: none;
		}

		.readme-toc-slim-ticks {
			display: flex;
			flex-direction: column;
			align-items: center;
			width: 100%;
			max-height: 100%;
			overflow-y: auto;
			padding: 0.55rem 0;
			border: 1px solid var(--border);
			border-radius: 999px;
			background: rgba(14, 13, 12, 0.82);
			box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
			backdrop-filter: blur(10px);
			pointer-events: auto;
			scrollbar-width: none;
		}

		.readme-toc-slim-ticks::-webkit-scrollbar {
			display: none;
		}

		.readme-toc-slim-ticks a {
			display: flex;
			flex-shrink: 0;
			align-items: center;
			justify-content: center;
			width: 100%;
			height: 0.85rem;
			border-radius: 4px;
		}

		.readme-toc-slim-ticks a::before {
			content: '';
			display: block;
			width: 1.1rem;
			height: 2px;
			border-radius: 999px;
			background: var(--border);
			transition:
				background 0.15s ease,
				width 0.15s ease;
		}

		.readme-toc-slim-ticks a.depth-3::before {
			width: 0.8rem;
		}

		.readme-toc-slim-ticks a.depth-4::before {
			width: 0.55rem;
		}

		.readme-toc-slim-ticks a:hover::before,
		.readme-toc-slim-ticks a:focus-visible::before {
			background: var(--muted);
		}

		.readme-toc-slim-ticks a[aria-current='location']::before {
			background: var(--term-green);
			box-shadow: 0 0 8px rgba(151, 219, 174, 0.55);
		}

		.readme-toc-flyout {
			position: absolute;
			top: 50%;
			left: 100%;
			z-index: 17;
			width: calc(13rem + 0.65rem);
			padding-left: 0.65rem;
			opacity: 0;
			visibility: hidden;
			pointer-events: none;
			transform: translateY(-50%);
			transition:
				opacity 0.15s ease,
				visibility 0.15s ease;
		}

		.readme-toc-flyout-panel {
			width: 100%;
			max-height: calc(100vh - 5.5rem);
			overflow-y: auto;
			padding: 0.85rem;
			background: rgba(14, 13, 12, 0.95);
			font-size: 0.74rem;
			scrollbar-width: thin;
		}

		.readme-toc-slim.open .readme-toc-flyout {
			opacity: 1;
			visibility: visible;
			pointer-events: auto;
		}
	}

	@media (max-width: 999.98px) {
		.readme-toc-slim {
			bottom: calc(4.5rem + var(--safe-bottom));
		}

		.readme-toc-flyout-panel {
			max-height: calc(100vh - 9rem - var(--safe-top) - var(--safe-bottom));
			max-height: calc(100dvh - 9rem - var(--safe-top) - var(--safe-bottom));
		}
	}

	@media (hover: hover) and (pointer: fine) and (max-width: 1199.98px) {
		.readme-toc-slim:hover .readme-toc-flyout,
		.readme-toc-slim:focus-within .readme-toc-flyout {
			opacity: 1;
			visibility: visible;
			pointer-events: auto;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.readme-toc-slim-ticks a::before,
		.readme-toc-flyout {
			transition: none;
		}
	}
</style>
