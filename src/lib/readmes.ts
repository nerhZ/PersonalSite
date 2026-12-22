import manifest from './data/readmes.json';
import { normalizeProject, projectSlug, type Project } from './projects';

export interface ReadmeHeading {
	id: string;
	text: string;
	level: number;
}

export interface ReadmeProject extends Project {
	slug: string;
	headings: ReadmeHeading[];
}

export function normalizeHeadings(value: unknown): ReadmeHeading[] {
	if (!Array.isArray(value)) return [];
	return value.flatMap((entry) => {
		if (!entry || typeof entry !== 'object') return [];
		const raw = entry as Record<string, unknown>;
		if (typeof raw.id !== 'string' || raw.id.trim() === '') return [];
		if (typeof raw.text !== 'string' || raw.text.trim() === '') return [];
		const level =
			typeof raw.level === 'number' && raw.level >= 2 && raw.level <= 4 ? raw.level : 2;
		return [{ id: raw.id.trim(), text: raw.text.trim(), level }];
	});
}

const rawManifest = manifest as { projects?: unknown };
const readmeProjects: ReadmeProject[] = Array.isArray(rawManifest.projects)
	? rawManifest.projects.flatMap((entry) => {
			if (!entry || typeof entry !== 'object') return [];
			const raw = entry as Record<string, unknown>;
			const project = normalizeProject(raw);
			if (!project) return [];
			const slug =
				typeof raw.slug === 'string' && raw.slug.trim() !== ''
					? raw.slug.trim()
					: projectSlug(project.name);
			return [{ ...project, slug, headings: normalizeHeadings(raw.headings) }];
		})
	: [];

const readmeBySlug = new Map(readmeProjects.map((project) => [project.slug, project]));
const readmeSlugByName = new Map(
	readmeProjects.map((project) => [project.name.toLowerCase(), project.slug])
);

export function getReadmeProject(slug: string): ReadmeProject | undefined {
	return readmeBySlug.get(slug);
}

export function getReadmeProjects(): ReadmeProject[] {
	return readmeProjects;
}

export function getReadmeSlugs(): string[] {
	return readmeProjects.map((project) => project.slug);
}

export function readmeHref(name: string): string | null {
	const slug = readmeSlugByName.get(name.toLowerCase());
	return slug ? `/projects/${slug}` : null;
}
