<script lang="ts">
	let {
		topics,
		filterable = false,
		selectedTopic = null,
		onToggle
	}: {
		topics: string[];
		filterable?: boolean;
		selectedTopic?: string | null;
		onToggle?: (topic: string) => void;
	} = $props();

	function isSelected(topic: string): boolean {
		return selectedTopic?.toLowerCase() === topic.toLowerCase();
	}
</script>

{#if topics.length > 0}
	<ul class="project-topics" aria-label="Topics">
		{#each topics as topic (topic)}
			<li>
				{#if filterable}
					<button
						type="button"
						class="chip project-topic project-topic-button"
						class:active={isSelected(topic)}
						aria-pressed={isSelected(topic)}
						onclick={() => onToggle?.(topic)}>{topic}</button
					>
				{:else}
					<span class="project-topic">{topic}</span>
				{/if}
			</li>
		{/each}
	</ul>
{/if}
