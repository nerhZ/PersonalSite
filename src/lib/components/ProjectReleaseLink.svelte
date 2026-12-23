<script lang="ts">
	import type { LatestRelease } from '../projects';

	let { latestRelease }: { latestRelease: LatestRelease | null } = $props();
</script>

{#if latestRelease}
	<span class="project-link-item">
		<a
			href={latestRelease.url}
			target="_blank"
			rel="noopener noreferrer"
			title={`Latest release: ${latestRelease.tag}${latestRelease.beta ? ' (beta)' : ''}`}
			aria-label={`Download latest release ${latestRelease.tag}${latestRelease.beta ? ' (beta)' : ''}`}
			>Download latest
			<span class="project-release-tag">{latestRelease.tag}</span>
			{#if latestRelease.beta}
				<span class="project-release-beta">beta</span>
			{/if}
			↗</a
		>
	</span>
{/if}
