import { normalizeProject, safeUrl, type Project } from './projects';
import { site } from './site';

const GITHUB_USERNAME = site.github.split('/').filter(Boolean).at(-1) ?? 'nerhZ';
const API_URL = `https://api.github.com/users/${GITHUB_USERNAME}/repos?per_page=100&sort=pushed&direction=desc`;
const CACHE_KEY = 'lymbery:github-projects:v4';
const CACHE_TTL_MS = 15 * 60 * 1000;

export interface GitHubRepo {
	name: string;
	html_url: string;
	description: string | null;
	homepage: string | null;
	language: string | null;
	topics?: string[] | null;
	stargazers_count?: number;
	pushed_at?: string;
	fork?: boolean;
	has_pages?: boolean;
	private?: boolean;
	visibility?: string | null;
}

interface CacheEntry {
	fetchedAt: number;
	projects: Project[];
}

export interface ProjectsResult {
	projects: Project[];
	source: 'live' | 'cache' | 'static';
	fetchedAt: number | null;
}

interface FreshProjects {
	projects: Project[];
	fetchedAt: number;
}

let inflight: Promise<FreshProjects> | null = null;

function pagesUrl(name: string): string | null {
	const username = GITHUB_USERNAME.toLowerCase();
	if (name.toLowerCase() === `${username}.github.io`) {
		return `https://${username}.github.io/`;
	}
	return `https://${username}.github.io/${encodeURIComponent(name)}/`;
}

export function normalizeGitHubRepo(repo: GitHubRepo): Project | null {
	if (!repo || typeof repo.name !== 'string' || typeof repo.html_url !== 'string' || repo.fork) {
		return null;
	}

	const isPublic =
		repo.visibility === 'public' || (repo.visibility === undefined && repo.private === false);
	if (!isPublic) return null;

	const url = safeUrl(repo.html_url);
	if (!url) return null;

	const homepage =
		safeUrl(repo.homepage) ?? (repo.has_pages ? pagesUrl(repo.name) : null);

	return {
		name: repo.name,
		description: typeof repo.description === 'string' ? repo.description : null,
		url,
		homepage,
		language: typeof repo.language === 'string' ? repo.language : null,
		topics: Array.isArray(repo.topics)
			? repo.topics.filter((topic): topic is string => typeof topic === 'string')
			: [],
		stars: typeof repo.stargazers_count === 'number' ? repo.stargazers_count : 0,
		pushedAt:
			typeof repo.pushed_at === 'string' ? repo.pushed_at : new Date(0).toISOString(),
		pinned: false,
		latestRelease: null
	};
}

export function mergeProjects(initial: Project[], fetched: Project[]): Project[] {
	if (fetched.length === 0) return initial;

	const fetchedByName = new Map(
		fetched.map((project) => [project.name.toLowerCase(), project])
	);
	const initialNames = new Set(initial.map((project) => project.name.toLowerCase()));
	const pinnedNames = new Set(
		initial.filter((project) => project.pinned).map((project) => project.name.toLowerCase())
	);
	const merged: Project[] = [];

	// Refresh cached projects with live metadata while preserving synced metadata.
	for (const project of initial) {
		const fresh = fetchedByName.get(project.name.toLowerCase());
		if (fresh) {
			merged.push({
				...fresh,
				pinned: pinnedNames.has(project.name.toLowerCase()),
				latestRelease: project.latestRelease ?? null
			});
		}
	}

	// Append public repos that are not in the pinned cache yet.
	for (const project of fetched) {
		if (!initialNames.has(project.name.toLowerCase())) {
			merged.push({ ...project, pinned: false });
		}
	}

	return merged.length > 0 ? merged : initial;
}

function readCache(): CacheEntry | null {
	if (typeof window === 'undefined') return null;
	try {
		const raw = window.localStorage.getItem(CACHE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as Partial<CacheEntry>;
		const now = Date.now();
		if (
			typeof parsed.fetchedAt !== 'number' ||
			!Number.isFinite(parsed.fetchedAt) ||
			parsed.fetchedAt > now ||
			now - parsed.fetchedAt > CACHE_TTL_MS ||
			!Array.isArray(parsed.projects)
		) {
			return null;
		}
		const projects = parsed.projects
			.map(normalizeProject)
			.filter((project): project is Project => project !== null);
		return projects.length > 0 ? { fetchedAt: parsed.fetchedAt, projects } : null;
	} catch {
		return null;
	}
}

function writeCache(projects: Project[]): number {
	const fetchedAt = Date.now();
	try {
		window.localStorage.setItem(
			CACHE_KEY,
			JSON.stringify({ fetchedAt, projects } satisfies CacheEntry)
		);
	} catch {
		// Ignore storage errors (private browsing / disabled storage).
	}
	return fetchedAt;
}

async function loadFreshProjects(): Promise<FreshProjects> {
	const response = await fetch(API_URL, {
		headers: { Accept: 'application/vnd.github+json' }
	});
	if (!response.ok) {
		throw new Error(`GitHub API returned ${response.status}`);
	}

	const data: unknown = await response.json();
	if (!Array.isArray(data)) {
		throw new Error('Unexpected GitHub API response');
	}

	const projects = data
		.map((repo) => normalizeGitHubRepo(repo as GitHubRepo))
		.filter((project): project is Project => project !== null)
		.filter((project) => project.name.toLowerCase() !== GITHUB_USERNAME.toLowerCase());

	if (projects.length === 0) {
		throw new Error('GitHub returned no public projects');
	}

	const fetchedAt = writeCache(projects);
	return { projects, fetchedAt };
}

export async function fetchLiveProjects(
	initial: Project[],
	options: { force?: boolean } = {}
): Promise<ProjectsResult> {
	if (typeof window === 'undefined') {
		return { projects: initial, source: 'static', fetchedAt: null };
	}

	try {
		if (!options.force) {
			const cached = readCache();
			if (cached) {
				return {
					projects: mergeProjects(initial, cached.projects),
					source: 'cache',
					fetchedAt: cached.fetchedAt
				};
			}
		}

		inflight ??= loadFreshProjects().finally(() => {
			inflight = null;
		});
		const fresh = await inflight;
		return {
			projects: mergeProjects(initial, fresh.projects),
			source: 'live',
			fetchedAt: fresh.fetchedAt
		};
	} catch {
		return { projects: initial, source: 'static', fetchedAt: null };
	}
}
