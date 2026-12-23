<script lang="ts">
	import { languageColor, type Project } from '../projects';

	let { language }: { language: Project['language'] } = $props();
</script>

{#if language}
	<span class="project-language">
		<span
			class="language-dot"
			style={`background: ${languageColor(language)}`}
			aria-hidden="true"
		></span>
		{language}
	</span>
{/if}
