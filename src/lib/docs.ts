import manifest from './data/docs.json';
import { projectSlug } from './projects';
import { getReadmeProject, normalizeHeadings, type ReadmeHeading, type ReadmeProject } from './readmes';

export interface DocProject extends Omit<ReadmeProject, 'headings'> {
	headings: ReadmeHeading[];
}

const rawManifest = manifest as { projects?: unknown };
const docProjects: DocProject[] = Array.isArray(rawManifest.projects)
	? rawManifest.projects.flatMap((entry) => {
			if (!entry || typeof entry !== 'object') return [];
			const raw = entry as Record<string, unknown>;
			if (typeof raw.slug !== 'string' || raw.slug.trim() === '') return [];
			const slug = raw.slug.trim();
			const project = getReadmeProject(slug);
			if (!project) return [];
			return [{ ...project, headings: normalizeHeadings(raw.headings) }];
		})
	: [];

const docBySlug = new Map(docProjects.map((project) => [project.slug, project]));

export function getDocProject(slug: string): DocProject | undefined {
	return docBySlug.get(slug);
}

export function getDocProjects(): DocProject[] {
	return docProjects;
}

export function getDocSlugs(): string[] {
	return docProjects.map((project) => project.slug);
}

export function docsHref(name: string): string | null {
	const slug = projectSlug(name);
	return docBySlug.has(slug) ? `/projects/${slug}/docs` : null;
}
