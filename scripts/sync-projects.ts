import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from 'mdsvex';
import { isBetaReleaseTag, projectSlug } from '../src/lib/projects';
import { site } from '../src/lib/site';

const USERNAME = 'nerhZ';
const OUTPUT = fileURLToPath(new URL('../src/lib/data/projects.json', import.meta.url));
const READMES_DIR = fileURLToPath(new URL('../src/lib/data/readmes', import.meta.url));
const READMES_TMP_DIR = fileURLToPath(new URL('../src/lib/data/readmes.tmp', import.meta.url));
const READMES_MANIFEST = fileURLToPath(new URL('../src/lib/data/readmes.json', import.meta.url));
const LOCAL_README = fileURLToPath(new URL('../README.md', import.meta.url));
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

interface ReadmeHeading {
	id: string;
	text: string;
	level: number;
}

interface ReadmeProject extends Project {
	slug: string;
	headings: ReadmeHeading[];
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

async function getReadme(name: string): Promise<string | null> {
	const response = await fetch(
		`https://api.github.com/repos/${USERNAME}/${encodeURIComponent(name)}/readme`,
		{ headers: { ...apiHeaders, Accept: 'application/vnd.github.raw+json' } }
	);
	if (response.status === 404) return null;
	if (!response.ok) {
		const body = await response.text();
		throw new Error(`GitHub README API failed for ${name} (${response.status}): ${body.slice(0, 200)}`);
	}
	return response.text();
}

function rewriteRelativeUrl(
	raw: string,
	repo: string,
	branch: string,
	kind: 'image' | 'link'
): string {
	const trimmed = raw.trim();
	if (/^(?:javascript|vbscript):/i.test(trimmed)) return '#';
	if (
		!trimmed ||
		trimmed.startsWith('#') ||
		/^[a-z][a-z0-9+.-]*:/i.test(trimmed) ||
		trimmed.startsWith('//')
	) {
		return raw;
	}
	const match = /^([^?#]*)([?#].*)?$/.exec(trimmed);
	const pathPart = match?.[1] ?? '';
	const suffix = match?.[2] ?? '';
	if (!pathPart) return raw;
	const clean = posix
		.normalize(pathPart)
		.replace(/^(\.\.\/)+/, '')
		.replace(/^\/+/, '');
	if (!clean || clean === '.') return raw;
	const encodedPath = clean
		.split('/')
		.filter(Boolean)
		.map(encodeURIComponent)
		.join('/');
	const repoPath = `${USERNAME}/${repo}/${encodeURIComponent(branch)}/${encodedPath}`;
	return kind === 'image'
		? `https://raw.githubusercontent.com/${repoPath}${suffix}`
		: `https://github.com/${USERNAME}/${repo}/blob/${encodeURIComponent(branch)}/${encodedPath}${suffix}`;
}

function sanitizeHtml(segment: string): string {
	return segment
		.replace(/<(script|style|iframe|object|applet)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
		.replace(/<\/?(?:script|style|iframe|object|embed|applet)\b[^>]*\/?>/gi, '')
		.replace(/<[^>]+>/g, (tag) =>
			tag
				.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
				.replace(
					/\s+(?:href|src|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript):[\s\S]*?\1/gi,
					''
				)
				.replace(/\s+(?:href|src|xlink:href)\s*=\s*(?:javascript|vbscript):[^\s>]*/gi, '')
		);
}

function rewriteMarkdownLinks(line: string, repo: string, branch: string): string {
	let next = line.replace(
		/(!?\[[^\]]*\]\()\s*(?:javascript|vbscript):(?:[^()\s]|\([^()]*\))*\)/gi,
		'$1#)'
	);
	next = next.replace(
		/(!?\[[^\]]*\]\()([^)\s]+)((?:\s+["'][^"']*["'])?\))/g,
		(match, prefix: string, url: string, suffix: string) =>
			`${prefix}${rewriteRelativeUrl(
				url,
				repo,
				branch,
				prefix.startsWith('!') ? 'image' : 'link'
			)}${suffix}`
	);
	next = next.replace(
		/(<img\b[^>]*?\bsrc=["'])([^"']+)(["'])/gi,
		(match, prefix: string, url: string, suffix: string) =>
			`${prefix}${rewriteRelativeUrl(url, repo, branch, 'image')}${suffix}`
	);
	next = next.replace(
		/(<a\b[^>]*?\bhref=["'])([^"']+)(["'])/gi,
		(match, prefix: string, url: string, suffix: string) =>
			`${prefix}${rewriteRelativeUrl(url, repo, branch, 'link')}${suffix}`
	);
	return next;
}

function transformOutsideInlineCode(text: string, transform: (chunk: string) => string): string {
	let result = '';
	let index = 0;
	while (index < text.length) {
		const open = text.indexOf('`', index);
		if (open === -1) {
			result += transform(text.slice(index));
			break;
		}
		let run = 1;
		while (text[open + run] === '`') run++;
		const marker = '`'.repeat(run);
		let close = -1;
		let search = open + run;
		while (search < text.length) {
			const found = text.indexOf(marker, search);
			if (found === -1) break;
			if (text[found - 1] !== '`' && text[found + run] !== '`') {
				close = found;
				break;
			}
			search = found + 1;
		}
		if (close === -1) {
			result += transform(text.slice(index, open + 1));
			index = open + 1;
		} else {
			result += transform(text.slice(index, open));
			result += text.slice(open, close + run);
			index = close + run;
		}
	}
	return result;
}

function decodeHtmlEntities(text: string): string {
	return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (match, entity: string) => {
		if (entity[0] === '#') {
			const isHex = entity[1]?.toLowerCase() === 'x';
			const codePoint = Number.parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
			if (!Number.isFinite(codePoint) || codePoint < 0 || codePoint > 0x10ffff) return match;
			try {
				return String.fromCodePoint(codePoint);
			} catch {
				return match;
			}
		}
		switch (entity.toLowerCase()) {
			case 'amp':
				return '&';
			case 'lt':
				return '<';
			case 'gt':
				return '>';
			case 'quot':
				return '"';
			case 'apos':
				return "'";
			case 'nbsp':
				return ' ';
			default:
				return match;
		}
	});
}

function stripHtmlText(html: string): string {
	return decodeHtmlEntities(html.replace(/<[^>]*>/g, ''))
		.replace(/\s+/g, ' ')
		.trim();
}

async function extractHeadings(markdown: string): Promise<ReadmeHeading[]> {
	const { code } = await compile(markdown, {
		heading_ids: true,
		smart_punctuation: true,
		highlight: false
	});
	const headings: ReadmeHeading[] = [];
	const headingPattern = /<h([1-6])\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/gi;
	for (const match of code.matchAll(headingPattern)) {
		const level = Number(match[1]);
		if (level < 2 || level > 4) continue;
		const id = decodeHtmlEntities(match[2]).trim();
		const text = stripHtmlText(match[3]);
		if (!id || !text) continue;
		headings.push({ id, text, level });
	}
	return headings;
}

function prepareReadme(markdown: string, repo: string, branch: string): string {
	let text = markdown.replace(/\r\n/g, '\n').replace(/\u2014/g, '-');
	text = text.replace(/^\s*#\s+[^\n]+\n+/, '');

	const lines = text.split('\n');
	const out: string[] = [];
	let inFence = false;
	let fenceChar = '';
	let segment: string[] = [];

	const flushSegment = () => {
		if (segment.length === 0) return;
		const transformed = transformOutsideInlineCode(segment.join('\n'), (chunk) => {
			const sanitized = sanitizeHtml(chunk);
			return sanitized
				.split('\n')
				.map((line) => rewriteMarkdownLinks(line, repo, branch))
				.join('\n');
		});
		for (const line of transformed.split('\n')) {
			out.push(line);
		}
		segment = [];
	};

	for (const line of lines) {
		const fence = /^\s*(```+|~~~+)/.exec(line);
		if (fence) {
			flushSegment();
			const char = fence[1][0];
			if (!inFence) {
				inFence = true;
				fenceChar = char;
			} else if (char === fenceChar) {
				inFence = false;
				fenceChar = '';
			}
			out.push(line);
			continue;
		}
		if (inFence) {
			out.push(line);
			continue;
		}
		segment.push(line);
	}
	flushSegment();

	return `${out.join('\n').trim()}\n`;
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
	const preparedReadmes: { slug: string; markdown: string; project: ReadmeProject }[] = [];

	for (const repo of publicRepos) {
		const rawReadme =
			repo.name.toLowerCase() === site.repositoryName.toLowerCase()
				? await readFile(LOCAL_README, 'utf8')
				: await getReadme(repo.name);
		if (rawReadme === null) continue;
		const branch = repo.default_branch ?? 'main';
		const pinned = pinnedByLower.get(repo.name.toLowerCase());
		const project = pinned ?? buildProject(repo.name, repo, false, null);
		const slug = projectSlug(repo.name);
		const preparedMarkdown = prepareReadme(rawReadme, repo.name, branch);
		const headings = await extractHeadings(preparedMarkdown);
		preparedReadmes.push({
			slug,
			markdown: preparedMarkdown,
			project: {
				slug,
				...project,
				headings
			}
		});
	}

	preparedReadmes.sort(
		(a, b) => Date.parse(b.project.pushedAt) - Date.parse(a.project.pushedAt)
	);

	const projectsJson = `${JSON.stringify({ syncedAt, projects }, null, '\t')}\n`;
	const readmesManifestJson = `${JSON.stringify(
		{ syncedAt, projects: preparedReadmes.map((readme) => readme.project) },
		null,
		'\t'
	)}\n`;

	// All network requests succeeded; stage the README files before replacing outputs.
	await rm(READMES_TMP_DIR, { recursive: true, force: true });
	await mkdir(READMES_TMP_DIR, { recursive: true });
	for (const readme of preparedReadmes) {
		await writeFile(`${READMES_TMP_DIR}/${readme.slug}.md`, readme.markdown);
	}

	await writeFileAtomic(OUTPUT, projectsJson);
	await writeFileAtomic(READMES_MANIFEST, readmesManifestJson);
	await rm(READMES_DIR, { recursive: true, force: true });
	await rename(READMES_TMP_DIR, READMES_DIR);

	console.log(`Synced ${projects.length} pinned project(s): ${names.join(', ')}`);
	console.log(`Wrote ${OUTPUT}`);
	console.log(
		`Synced ${preparedReadmes.length} README(s): ${preparedReadmes
			.map((readme) => readme.project.name)
			.join(', ')}`
	);
	console.log(`Wrote ${READMES_DIR}`);
	console.log(`Wrote ${READMES_MANIFEST}`);
}

main().catch((error) => {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
});
