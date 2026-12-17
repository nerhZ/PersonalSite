<script lang="ts">
	import type { Post } from '../posts';
	import FormattedDate from './FormattedDate.svelte';

	let { posts }: { posts: Post[] } = $props();
</script>

<ul class="post-list">
	{#each posts as post (post.slug)}
		<li>
			<a href={`/blog/${post.slug}`}>
				<span class="post-list-title">{post.title}</span>
				{#if post.description}
					<span class="post-list-description">{post.description}</span>
				{/if}
				<span class="post-list-date"><FormattedDate date={post.date} /></span>
			</a>
		</li>
	{/each}
</ul>
