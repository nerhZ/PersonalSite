import data from './data/projects.json';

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
	if (typeof value !== 'string' || !value) return null;
	try {
		const url = new URL(value);
		return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
	} catch {
		return null;
	}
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
		pinned: raw.pinned === true
	};
}

export function sortProjectsByUpdated(projects: Project[]): Project[] {
	return [...projects].sort((a, b) => Date.parse(b.pushedAt) - Date.parse(a.pushedAt));
}

export function selectProjects(projects: Project[], limit?: number): Project[] {
	const sorted = sortProjectsByUpdated(projects);
	if (limit === undefined) return sorted;

	const max = Math.max(0, limit);
	const pinned = sorted.filter((project) => project.pinned).slice(0, max);
	const remaining = sorted
		.filter((project) => !project.pinned)
		.slice(0, Math.max(0, max - pinned.length));
	const chosen = new Set([...pinned, ...remaining].map((project) => project.name.toLowerCase()));
	return sorted.filter((project) => chosen.has(project.name.toLowerCase()));
}

const rawData = data as { projects?: unknown };
const projects: Project[] = Array.isArray(rawData.projects)
	? rawData.projects
			.map(normalizeProject)
			.filter((project): project is Project => project !== null)
	: [];

export function getProjects(): Project[] {
	return sortProjectsByUpdated(projects);
}

export function languageColor(language: string | null): string {
	if (!language) return 'var(--muted)';
	return languageColors[language] ?? 'var(--muted)';
}
