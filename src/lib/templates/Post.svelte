<script lang="ts">
	import type { Snippet } from 'svelte';
	import FormattedDate from '../components/FormattedDate.svelte';

	let {
		title,
		date,
		tags = [],
		children
	}: {
		title: string;
		date?: string;
		tags?: string[];
		children: Snippet;
	} = $props();
</script>

<article class="post">
	<header class="post-header">
		<h1>{title}</h1>
		{#if date || tags.length > 0}
			<p class="post-meta">
				{#if date}
					<FormattedDate {date} />
				{/if}
				{#if tags.length > 0}
					<span class="post-tags">
						{#each tags as tag}
							<span>#{tag}</span>
						{/each}
					</span>
				{/if}
			</p>
		{/if}
	</header>
	<div class="prose">
		{@render children()}
	</div>
</article>
