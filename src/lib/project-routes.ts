import { error } from '@sveltejs/kit';
import { getReadmeProject, type ReadmeProject } from './readmes';
import { getDocProject } from './docs';
import { projectSlug, type Project } from './projects';
import { fetchPublicProject } from './projects-client';
import { probeRepoFiles } from './repo-files';

function runtimeProject(project: Project): ReadmeProject {
	return { ...project, slug: projectSlug(project.name) };
}

async function resolveRuntimeProject(slug: string): Promise<ReadmeProject> {
	let project: Project | null;
	try {
		project = await fetchPublicProject(slug);
	} catch {
		error(503, 'Could not load the project from GitHub');
	}
	if (!project) error(404, 'Project not found');
	return runtimeProject(project);
}

export async function loadReadmeProject(slug: string): Promise<ReadmeProject> {
	const known = getReadmeProject(slug);
	if (known) return known;

	const project = await resolveRuntimeProject(slug);
	let files;
	try {
		files = await probeRepoFiles(project.name);
	} catch {
		error(503, 'Could not check the project README on GitHub');
	}
	if (!files.readme) error(404, 'README not found');
	return project;
}

export async function loadDocProject(slug: string): Promise<ReadmeProject> {
	const known = getDocProject(slug);
	if (known) return known;

	const base = getReadmeProject(slug) ?? (await resolveRuntimeProject(slug));
	let files;
	try {
		files = await probeRepoFiles(base.name);
	} catch {
		error(503, 'Could not check the project documentation on GitHub');
	}
	if (!files.docs) error(404, 'Documentation not found');
	return base;
}
