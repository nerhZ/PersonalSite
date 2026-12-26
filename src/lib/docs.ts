import manifest from './data/docs.json';
import { getReadmeProject, type ReadmeProject } from './readmes';
import { projectSlug } from './projects';

export type DocProject = ReadmeProject;

const rawManifest = manifest as { projects?: unknown };
const docProjects: DocProject[] = Array.isArray(rawManifest.projects)
	? rawManifest.projects.flatMap((entry) => {
			if (!entry || typeof entry !== 'object') return [];
			const raw = entry as Record<string, unknown>;
			if (typeof raw.slug !== 'string' || raw.slug.trim() === '') return [];
			const project = getReadmeProject(raw.slug.trim());
			return project ? [project] : [];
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

export function hasDocsProject(name: string): boolean {
	return docBySlug.has(projectSlug(name));
}

function normalizeComparableUrl(value: string): string | null {
	try {
		const url = new URL(value);
		if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
		const host = url.hostname.toLowerCase().replace(/^www\./, '');
		const path = url.pathname.replace(/\/+$/, '') || '/';
		return `${host}${path.toLowerCase()}`;
	} catch {
		return null;
	}
}

export function isDocsHomepage(
	homepage: string | null | undefined,
	name: string
): boolean {
	if (!homepage) return false;
	const docsUrl = new URL(
		`/projects/${projectSlug(name)}/docs`,
		'https://lymbery.dev'
	).href;
	const normalizedHomepage = normalizeComparableUrl(homepage);
	return normalizedHomepage !== null && normalizedHomepage === normalizeComparableUrl(docsUrl);
}
