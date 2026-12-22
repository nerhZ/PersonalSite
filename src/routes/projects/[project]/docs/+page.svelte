<script lang="ts">
	import type { Component } from 'svelte';
	import MarkdownContent from '../../../../lib/components/MarkdownContent.svelte';
	import ProjectHeader from '../../../../lib/components/ProjectHeader.svelte';
	import ReadmeToc from '../../../../lib/components/ReadmeToc.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const docs = import.meta.glob('/src/lib/data/docs/*.md', {
		eager: true,
		import: 'default'
	}) as Record<string, Component>;

	const project = $derived(data.project);
	const Doc = $derived(docs[`/src/lib/data/docs/${project.slug}.md`]);

	const MIN_CONTENT_WIDTH = 48 * 16;
	const TABLE_MIN_WIDTH = 34 * 16;

	let contentEl: HTMLDivElement | undefined = $state();
	let contentWidth = $state<number | null>(null);

	function measurePreWidth(pre: HTMLPreElement): number {
		const style = getComputedStyle(pre);
		const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
		let maxLine = 0;
		const lines = pre.querySelectorAll<HTMLElement>('.l');
		if (lines.length > 0) {
			for (const line of lines) {
				const width = line.getBoundingClientRect().width;
				if (width > maxLine) maxLine = width;
			}
		} else {
			const code = pre.querySelector('code');
			if (code) {
				const range = document.createRange();
				range.selectNodeContents(code);
				maxLine = range.getBoundingClientRect().width;
			}
		}
		return Math.ceil(maxLine + padding) + 2;
	}

	function measureTableWidth(table: HTMLTableElement, fallbackHost: HTMLElement): number {
		const host = table.closest('.prose') ?? fallbackHost;
		const holder = document.createElement('div');
		holder.className = 'table-measure';
		const clone = table.cloneNode(true) as HTMLTableElement;
		clone.style.width = 'min-content';
		clone.style.minWidth = '0';
		clone.style.maxWidth = 'none';
		holder.append(clone);
		host.append(holder);
		const width = clone.getBoundingClientRect().width;
		holder.remove();
		return Math.ceil(Math.max(width, TABLE_MIN_WIDTH));
	}

	function measureContentWidth() {
		if (!contentEl) return;
		const available = contentEl.parentElement?.clientWidth ?? contentEl.clientWidth;
		if (available <= 0) return;
		let needed = MIN_CONTENT_WIDTH;
		for (const pre of contentEl.querySelectorAll<HTMLPreElement>('.markdown-prose pre')) {
			needed = Math.max(needed, measurePreWidth(pre));
		}
		for (const table of contentEl.querySelectorAll<HTMLTableElement>('.markdown-prose table')) {
			needed = Math.max(needed, measureTableWidth(table, contentEl));
		}
		const next = Math.ceil(Math.min(needed, available));
		if (next !== contentWidth) contentWidth = next;
	}

	$effect(() => {
		void project.slug;
		if (!contentEl) return;
		let frame = 0;
		const schedule = () => {
			if (frame) cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => {
				frame = 0;
				measureContentWidth();
			});
		};
		const observer = new ResizeObserver(schedule);
		if (contentEl.parentElement) observer.observe(contentEl.parentElement);
		schedule();
		return () => {
			if (frame) cancelAnimationFrame(frame);
			observer.disconnect();
		};
	});
</script>

<div
	class="docs-content"
	bind:this={contentEl}
	style={contentWidth ? `--docs-content-width: ${contentWidth}px` : undefined}
>
	<ProjectHeader {project} section="docs" />

	<ReadmeToc
		headings={project.headings}
		title="On this page"
		ariaLabel={`${project.name} documentation sections`}
		eyebrowHref={`/projects/${project.slug}`}
		eyebrowLabel={project.name}
	/>

	{#if Doc}
		<MarkdownContent contentKey={`${project.slug}-docs`}>
			<Doc />
		</MarkdownContent>
	{:else}
		<p class="muted">No documentation available for this project.</p>
	{/if}
</div>

<style>
	.docs-content {
		width: min(var(--docs-content-width, 100%), 100%);
		min-width: 0;
		margin-inline: auto;
	}
</style>
