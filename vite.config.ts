import { execSync } from 'node:child_process';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { mdsvex } from 'mdsvex';
import { defineConfig } from 'vite';

function getCommit(): string {
	try {
		return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
	} catch {
		return 'unknown';
	}
}

export default defineConfig({
	define: {
		__BUILD_COMMIT__: JSON.stringify(getCommit()),
		__BUILD_TIME__: JSON.stringify(new Date().toISOString())
	},
	plugins: [
		mdsvex({
			extensions: ['.svx', '.md'],
			select_template: (id) => {
				const normalized = id.replace(/\\/g, '/');
				return normalized.includes('/src/lib/data/readmes/') ||
					normalized.includes('/src/lib/data/docs/')
					? false
					: undefined;
			},
			templates: {
				default: './src/lib/templates/Post.svelte'
			},
			heading_ids: true,
			smart_punctuation: true,
			highlight: {}
		}),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			paths: {
				origin: 'https://lymbery.dev',
				relative: false
			}
		})
	]
});
