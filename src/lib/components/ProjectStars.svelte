<script lang="ts">
	let { stars }: { stars: number } = $props();
</script>

{#if stars > 0}
	<span class="project-stars" title={`${stars} GitHub stars`}>
		<span aria-hidden="true">★</span> {stars}<span class="sr-only"> GitHub stars</span>
	</span>
{/if}
