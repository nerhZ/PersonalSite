import { access, mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isBetaReleaseTag, projectSlug, safeUrl } from '../src/lib/projects';
import { site } from '../src/lib/site';

const USERNAME = site.githubUsername;
const OUTPUT = fileURLToPath(new URL('../src/lib/data/projects.json', import.meta.url));
const READMES_MANIFEST = fileURLToPath(new URL('../src/lib/data/readmes.json', import.meta.url));
const DOCS_MANIFEST = fileURLToPath(new URL('../src/lib/data/docs.json', import.meta.url));
const LOCAL_DOCS = fileURLToPath(new URL('../DOCS.md', import.meta.url));
const TOKEN = process.env.GITHUB_TOKEN;

const apiHeaders: Record<string, string> = {
	'User-Agent': `${USERNAME}-site-project-sync`,
	Accept: 'application/vnd.github+json'
};

if (TOKEN) {
	apiHeaders.Authorization = `Bearer ${TOKEN}`;
}

interface GitHubRepo {
	name: string;
	html_url: string;
	description: string | null;
	homepage: string | null;
	language: string | null;
	topics?: string[];
	stargazers_count: number;
	pushed_at: string;
	has_pages?: boolean;
	private?: boolean;
	visibility?: string | null;
	fork?: boolean;
	default_branch?: string;
}

interface GitHubRelease {
	tag_name?: string;
	html_url?: string;
	draft?: boolean;
	prerelease?: boolean;
}

function pagesUrl(name: string): string | null {
	const username = USERNAME.toLowerCase();
	if (name.toLowerCase() === `${username}.github.io`) {
		return `https://${username}.github.io/`;
	}
	return `https://${username}.github.io/${encodeURIComponent(name)}/`;
}

interface Project {
	name: string;
	description: string | null;
	url: string;
	homepage: string | null;
	language: string | null;
	topics: string[];
	stars: number;
	pushedAt: string;
	pinned: boolean;
	latestRelease: { tag: string; url: string; beta: boolean } | null;
}

interface ReadmeProject extends Project {
	slug: string;
}

async function getPinnedRepoNames(): Promise<string[]> {
	const response = await fetch(`https://github.com/${USERNAME}`, {
		headers: {
			'User-Agent': apiHeaders['User-Agent'],
			Accept: 'text/html'
		}
	});

	if (!response.ok) {
		throw new Error(`Could not load GitHub profile (${response.status} ${response.statusText})`);
	}

	const html = await response.text();
	const names: string[] = [];
	const itemPattern = /class="([^"]*js-pinned-item-list-item[^"]*)"/g;

	for (const match of html.matchAll(itemPattern)) {
		const chunk = html.slice(match.index + match[0].length, match.index + match[0].length + 8000);
		const repoMatch = chunk.match(new RegExp(`href="/${USERNAME}/([A-Za-z0-9._-]+)"`, 'i'));
		if (repoMatch && !names.includes(repoMatch[1])) {
			names.push(repoMatch[1]);
		}
	}

	if (names.length === 0) {
		throw new Error('No pinned repositories found on the GitHub profile. The profile HTML may have changed.');
	}

	return names;
}

async function getLatestRelease(name: string): Promise<Project['latestRelease']> {
	const response = await fetch(
		`https://api.github.com/repos/${USERNAME}/${name}/releases?per_page=10`,
		{ headers: apiHeaders }
	);

	if (response.status === 404) return null;
	if (!response.ok) {
		const body = await response.text();
		throw new Error(
			`GitHub releases API failed for ${name} (${response.status}): ${body.slice(0, 200)}`
		);
	}

	const releases = (await response.json()) as GitHubRelease[];
	if (!Array.isArray(releases)) {
		throw new Error(`Invalid releases response for ${name}`);
	}
	const release = releases.find((item) => !item.draft);
	if (!release) return null;

	const tag = typeof release.tag_name === 'string' ? release.tag_name.trim() : '';
	if (!tag) {
		throw new Error(`Invalid latest release tag for ${name}`);
	}

	const url = safeUrl(release.html_url);
	if (!url) {
		throw new Error(`Invalid latest release URL for ${name}: ${release.html_url}`);
	}

	return { tag, url, beta: release.prerelease === true || isBetaReleaseTag(tag) };
}

function buildProject(
	name: string,
	repo: GitHubRepo,
	pinned: boolean,
	latestRelease: Project['latestRelease']
): Project {
	const url = safeUrl(repo.html_url);
	if (!url) {
		throw new Error(`Invalid repository URL for ${name}: ${repo.html_url}`);
	}

	return {
		name,
		description: repo.description,
		url,
		homepage: safeUrl(repo.homepage) ?? (repo.has_pages ? pagesUrl(name) : null),
		language: repo.language,
		topics: repo.topics ?? [],
		stars: repo.stargazers_count,
		pushedAt: repo.pushed_at,
		pinned,
		latestRelease
	};
}

async function getRepo(name: string): Promise<Project> {
	const response = await fetch(`https://api.github.com/repos/${USERNAME}/${name}`, {
		headers: apiHeaders
	});

	if (!response.ok) {
		const body = await response.text();
		throw new Error(`GitHub API failed for ${name} (${response.status}): ${body.slice(0, 200)}`);
	}

	const repo = (await response.json()) as GitHubRepo;

	if (repo.private === true || (repo.visibility && repo.visibility !== 'public')) {
		throw new Error(`Refusing to include non-public repository: ${name}`);
	}

	const latestRelease = await getLatestRelease(name);
	return buildProject(name, repo, true, latestRelease);
}

async function getPublicRepos(): Promise<GitHubRepo[]> {
	const response = await fetch(
		`https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=pushed&direction=desc`,
		{ headers: apiHeaders }
	);
	if (!response.ok) {
		const body = await response.text();
		throw new Error(`GitHub repos API failed (${response.status}): ${body.slice(0, 200)}`);
	}
	const data = (await response.json()) as GitHubRepo[];
	if (!Array.isArray(data)) {
		throw new Error('Unexpected GitHub repos API response');
	}
	return data.filter((repo) => {
		if (!repo || typeof repo.name !== 'string' || repo.fork) return false;
		const isPublic =
			repo.visibility === 'public' || (repo.visibility === undefined && repo.private === false);
		return isPublic && repo.name.toLowerCase() !== USERNAME.toLowerCase();
	});
}

async function hasReadme(name: string): Promise<boolean> {
	const response = await fetch(
		`https://api.github.com/repos/${USERNAME}/${encodeURIComponent(name)}/readme`,
		{ headers: apiHeaders }
	);
	if (response.status === 404) return false;
	if (!response.ok) {
		const body = await response.text();
		throw new Error(`GitHub README API failed for ${name} (${response.status}): ${body.slice(0, 200)}`);
	}
	return true;
}

async function hasDoc(name: string, branch: string): Promise<boolean> {
	const response = await fetch(
		`https://api.github.com/repos/${USERNAME}/${encodeURIComponent(name)}/contents/DOCS.md?ref=${encodeURIComponent(branch)}`,
		{ headers: apiHeaders }
	);
	if (response.status === 404) return false;
	if (!response.ok) {
		const body = await response.text();
		throw new Error(`GitHub DOCS.md check failed for ${name} (${response.status}): ${body.slice(0, 200)}`);
	}
	return true;
}

async function hasLocalDoc(): Promise<boolean> {
	try {
		await access(LOCAL_DOCS);
		return true;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
		throw error;
	}
}

async function writeFileAtomic(path: string, contents: string) {
	await mkdir(dirname(path), { recursive: true });
	const temp = `${path}.tmp`;
	await writeFile(temp, contents);
	await rename(temp, path);
}

async function main() {
	const syncedAt = new Date().toISOString();
	const names = await getPinnedRepoNames();
	const projects = await Promise.all(names.map(getRepo));
	projects.sort((a, b) => Date.parse(b.pushedAt) - Date.parse(a.pushedAt));

	const publicRepos = await getPublicRepos();
	const pinnedByLower = new Map(projects.map((project) => [project.name.toLowerCase(), project]));
	const readmes: ReadmeProject[] = [];
	const docSlugs = new Set<string>();

	for (const repo of publicRepos) {
		const isLocal = repo.name.toLowerCase() === site.repositoryName.toLowerCase();
		const branch = repo.default_branch ?? 'main';
		const [hasReadmeFile, hasDocFile] = await Promise.all([
			isLocal ? true : hasReadme(repo.name),
			isLocal ? hasLocalDoc() : hasDoc(repo.name, branch)
		]);
		if (!hasReadmeFile) continue;

		const pinned = pinnedByLower.get(repo.name.toLowerCase());
		const project = pinned ?? buildProject(repo.name, repo, false, null);
		const slug = projectSlug(repo.name);
		readmes.push({ slug, ...project });
		if (hasDocFile) docSlugs.add(slug);
	}

	readmes.sort((a, b) => Date.parse(b.pushedAt) - Date.parse(a.pushedAt));
	const docs = readmes.flatMap((project) => (docSlugs.has(project.slug) ? [{ slug: project.slug }] : []));

	const projectsJson = `${JSON.stringify({ syncedAt, projects }, null, '\t')}\n`;
	const readmesManifestJson = `${JSON.stringify({ syncedAt, projects: readmes }, null, '\t')}\n`;
	const docsManifestJson = `${JSON.stringify({ syncedAt, projects: docs }, null, '\t')}\n`;

	await writeFileAtomic(OUTPUT, projectsJson);
	await writeFileAtomic(READMES_MANIFEST, readmesManifestJson);
	await writeFileAtomic(DOCS_MANIFEST, docsManifestJson);

	console.log(`Synced ${projects.length} pinned project(s): ${names.join(', ')}`);
	console.log(`Wrote ${OUTPUT}`);
	console.log(
		`Indexed ${readmes.length} README route(s): ${readmes
			.map((readme) => readme.name)
			.join(', ')}`
	);
	console.log(`Wrote ${READMES_MANIFEST}`);
	console.log(`Indexed ${docs.length} DOCS.md route(s): ${docs.map((doc) => doc.slug).join(', ')}`);
	console.log(`Wrote ${DOCS_MANIFEST}`);
}

main().catch((error) => {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
});
