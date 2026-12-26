<script lang="ts">
	import ProjectMarkdownPage from '../../../lib/components/ProjectMarkdownPage.svelte';
	import { probeRepoFiles } from '../../../lib/repo-files';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const project = $derived(data.project);
	let runtimeHasDocs = $state<boolean | null>(null);

	$effect(() => {
		const name = project.name;
		let cancelled = false;
		void probeRepoFiles(name)
			.then((files) => {
				if (!cancelled) runtimeHasDocs = files.docs;
			})
			.catch(() => {
				// Keep the build-time docs state when the runtime check fails.
			});
		return () => {
			cancelled = true;
		};
	});

	const hasDocs = $derived(runtimeHasDocs ?? data.hasDocs);
</script>

<ProjectMarkdownPage {project} kind="readme" {hasDocs} />
