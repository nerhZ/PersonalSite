import data from './data/projects.json';
import { site } from './site';

export interface LatestRelease {
	tag: string;
	url: string;
	beta: boolean;
}

export function isBetaReleaseTag(tag: string): boolean {
	const major = /^v?(\d+)(?:\.|$)/i.exec(tag.trim())?.[1];
	if (major === '0') return true;
	return /(?:^|[-._])(alpha|beta|pre|preview|rc)\d*/i.test(tag);
}

export interface Project {
	name: string;
	description: string | null;
	url: string;
	homepage: string | null;
	language: string | null;
	topics: string[];
	stars: number;
	pushedAt: string;
	pinned: boolean;
	latestRelease: LatestRelease | null;
}

const languageColors: Record<string, string> = {
	TypeScript: '#3178c6',
	Rust: '#dea584',
	Svelte: '#ff3e00',
	JavaScript: '#f1e05a',
	Python: '#3572a5',
	'C#': '#178600',
	Go: '#00add8',
	'C++': '#f34b7d',
	HTML: '#e34c26',
	CSS: '#563d7c',
	Shell: '#89e051'
};

export function safeUrl(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	if (!trimmed) return null;
	const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
		? trimmed
		: trimmed.startsWith('//')
			? `https:${trimmed}`
			: `https://${trimmed}`;
	try {
		const url = new URL(candidate);
		return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
	} catch {
		return null;
	}
}

function normalizeLatestRelease(value: unknown): LatestRelease | null {
	if (!value || typeof value !== 'object') return null;
	const raw = value as Record<string, unknown>;
	if (typeof raw.tag !== 'string' || raw.tag.trim() === '') return null;
	const url = safeUrl(raw.url);
	if (!url) return null;
	return {
		tag: raw.tag.trim(),
		url,
		beta: typeof raw.beta === 'boolean' ? raw.beta : isBetaReleaseTag(raw.tag.trim())
	};
}

export function normalizeProject(value: unknown): Project | null {
	if (!value || typeof value !== 'object') return null;
	const raw = value as Record<string, unknown>;

	if (typeof raw.name !== 'string' || raw.name.trim() === '') return null;
	const url = safeUrl(raw.url);
	if (!url) return null;
	if (typeof raw.pushedAt !== 'string' || Number.isNaN(Date.parse(raw.pushedAt))) return null;

	return {
		name: raw.name,
		description: typeof raw.description === 'string' ? raw.description : null,
		url,
		homepage: safeUrl(raw.homepage),
		language: typeof raw.language === 'string' ? raw.language : null,
		topics: Array.isArray(raw.topics)
			? raw.topics.filter((topic): topic is string => typeof topic === 'string')
			: [],
		stars: typeof raw.stars === 'number' && Number.isFinite(raw.stars) ? raw.stars : 0,
		pushedAt: new Date(raw.pushedAt).toISOString(),
		pinned: raw.pinned === true,
		latestRelease: normalizeLatestRelease(raw.latestRelease)
	};
}

export function projectSlug(name: string): string {
	return name
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

export function sortProjectsByUpdated(projects: Project[]): Project[] {
	return [...projects].sort((a, b) => Date.parse(b.pushedAt) - Date.parse(a.pushedAt));
}

export function selectProjects(projects: Project[], limit?: number): Project[] {
	const sorted = sortProjectsByUpdated(projects);
	const pinned = sorted.filter((project) => project.pinned);
	const nonPinned = sorted.filter((project) => !project.pinned);

	if (limit === undefined) return [...pinned, ...nonPinned];

	const max = Math.max(0, limit);
	const chosenPinned = pinned.slice(0, max);
	const remainingSlots = Math.max(0, max - chosenPinned.length);
	return [...chosenPinned, ...nonPinned.slice(0, remainingSlots)];
}

const rawData = data as { projects?: unknown };
const projects: Project[] = Array.isArray(rawData.projects)
	? rawData.projects
			.map(normalizeProject)
			.filter((project): project is Project => project !== null)
	: [];

export function getProjects(): Project[] {
	return selectProjects(projects);
}

export function isCurrentProject(project: Pick<Project, 'name'>): boolean {
	return project.name.toLowerCase() === site.repositoryName.toLowerCase();
}

export function languageColor(language: string | null): string {
	if (!language) return 'var(--muted)';
	return languageColors[language] ?? 'var(--muted)';
}
