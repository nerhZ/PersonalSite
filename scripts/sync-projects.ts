import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isBetaReleaseTag } from '../src/lib/projects';

const USERNAME = 'nerhZ';
const OUTPUT = fileURLToPath(new URL('../src/lib/data/projects.json', import.meta.url));
const TOKEN = process.env.GITHUB_TOKEN;

const apiHeaders: Record<string, string> = {
	'User-Agent': `${USERNAME}-site-project-sync`,
	Accept: 'application/vnd.github+json'
};

if (TOKEN) {
	apiHeaders.Authorization = `Bearer ${TOKEN}`;
}

interface GitHubRepo {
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
}

interface GitHubRelease {
	tag_name?: string;
	html_url?: string;
	draft?: boolean;
	prerelease?: boolean;
}

function safeUrl(value: string | null | undefined): string | null {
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

	const url = safeUrl(repo.html_url);
	if (!url) {
		throw new Error(`Invalid repository URL for ${name}: ${repo.html_url}`);
	}

	const latestRelease = await getLatestRelease(name);

	return {
		name,
		description: repo.description,
		url,
		homepage: safeUrl(repo.homepage) ?? (repo.has_pages ? pagesUrl(name) : null),
		language: repo.language,
		topics: repo.topics ?? [],
		stars: repo.stargazers_count,
		pushedAt: repo.pushed_at,
		pinned: true,
		latestRelease
	};
}

async function main() {
	const names = await getPinnedRepoNames();
	const projects = await Promise.all(names.map(getRepo));
	projects.sort((a, b) => Date.parse(b.pushedAt) - Date.parse(a.pushedAt));

	await mkdir(dirname(OUTPUT), { recursive: true });
	await writeFile(
		OUTPUT,
		`${JSON.stringify({ syncedAt: new Date().toISOString(), projects }, null, '\t')}\n`
	);

	console.log(`Synced ${projects.length} pinned project(s): ${names.join(', ')}`);
	console.log(`Wrote ${OUTPUT}`);
}

main().catch((error) => {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
});
