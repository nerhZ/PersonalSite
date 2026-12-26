import {
	isBetaReleaseTag,
	normalizeProject,
	safeUrl,
	type LatestRelease,
	type Project
} from './projects';
import { site } from './site';

const GITHUB_USERNAME = site.githubUsername;
const API_URL = `https://api.github.com/users/${GITHUB_USERNAME}/repos?per_page=100&sort=pushed&direction=desc`;
const CACHE_KEY = 'lymbery:github-projects:v5';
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

interface GitHubRelease {
	tag_name?: string;
	html_url?: string;
	draft?: boolean;
	prerelease?: boolean;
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

function latestReleaseFromReleases(data: unknown): LatestRelease | null {
	if (!Array.isArray(data)) return null;
	for (const item of data) {
		if (!item || typeof item !== 'object') continue;
		const release = item as GitHubRelease;
		if (release.draft) continue;
		const tag = typeof release.tag_name === 'string' ? release.tag_name.trim() : '';
		if (!tag) continue;
		const url = safeUrl(release.html_url);
		if (!url) continue;
		return {
			tag,
			url,
			beta: release.prerelease === true || isBetaReleaseTag(tag)
		};
	}
	return null;
}

async function loadLatestRelease(name: string): Promise<LatestRelease | null | 'error'> {
	try {
		const response = await fetch(
			`https://api.github.com/repos/${GITHUB_USERNAME}/${encodeURIComponent(name)}/releases?per_page=10`,
			{ headers: { Accept: 'application/vnd.github+json' } }
		);
		if (!response.ok) return 'error';
		const data: unknown = await response.json();
		return latestReleaseFromReleases(data);
	} catch {
		return 'error';
	}
}

const repoRequests = new Map<string, Promise<Project | null>>();
const repoCache = new Map<string, Project>();

export async function fetchPublicProject(nameOrSlug: string): Promise<Project | null> {
	const key = nameOrSlug.toLowerCase();
	const cached = repoCache.get(key);
	if (cached) return cached;

	const pending = repoRequests.get(key);
	if (pending) return pending;

	const request = (async () => {
		const response = await fetch(
			`https://api.github.com/repos/${GITHUB_USERNAME}/${encodeURIComponent(nameOrSlug)}`,
			{ headers: { Accept: 'application/vnd.github+json' } }
		);
		if (response.status === 404) return null;
		if (!response.ok) {
			throw new Error(`GitHub API returned ${response.status}`);
		}
		const data = (await response.json()) as GitHubRepo;
		const project = normalizeGitHubRepo(data);
		if (!project || project.name.toLowerCase() === GITHUB_USERNAME.toLowerCase()) return null;
		return project;
	})();

	repoRequests.set(key, request);
	try {
		const project = await request;
		if (project) {
			repoCache.set(key, project);
			repoCache.set(project.name.toLowerCase(), project);
		}
		return project;
	} finally {
		repoRequests.delete(key);
	}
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
				latestRelease: fresh.latestRelease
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

async function loadFreshProjects(initial: Project[]): Promise<FreshProjects> {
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

	const initialByName = new Map(
		initial.map((project) => [project.name.toLowerCase(), project])
	);
	const pinnedNames = new Set(
		initial
			.filter((project) => project.pinned)
			.map((project) => project.name.toLowerCase())
	);
	const pinnedProjects = projects.filter((project) => pinnedNames.has(project.name.toLowerCase()));
	const releases = new Map(
		await Promise.all(
			pinnedProjects.map(
				async (project) =>
					[project.name.toLowerCase(), await loadLatestRelease(project.name)] as const
			)
		)
	);
	const projectsWithReleases = projects.map((project) => {
		const key = project.name.toLowerCase();
		const release = releases.get(key);
		if (release === undefined) return project;
		const latestRelease =
			release === 'error' ? (initialByName.get(key)?.latestRelease ?? null) : release;
		return { ...project, latestRelease };
	});

	const fetchedAt = writeCache(projectsWithReleases);
	return { projects: projectsWithReleases, fetchedAt };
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

		inflight ??= loadFreshProjects(initial).finally(() => {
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
