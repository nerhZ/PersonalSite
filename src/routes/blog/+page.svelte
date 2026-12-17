<script lang="ts">
	import PostList from '../../lib/components/PostList.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<header class="page-header">
	<h1>Blog</h1>
	<p class="muted">Posts and notes from lymbery.dev.</p>
</header>

{#if data.posts.length > 0}
	<PostList posts={data.posts} />
{:else}
	<p class="muted">No posts yet.</p>
{/if}
