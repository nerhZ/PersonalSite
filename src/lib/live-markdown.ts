import { site } from './site';
import type { ReadmeHeading } from './readmes';

export type MarkdownKind = 'readme' | 'docs';

export interface MarkdownLinkContext {
	repo: string;
	branch: string;
	slug: string;
	hasDocs: boolean;
}

export interface RawMarkdown {
	markdown: string;
	branch: string;
}

export interface CachedMarkdown extends RawMarkdown {
	fetchedAt: number;
}

export interface RenderedMarkdown {
	html: string;
	headings: ReadmeHeading[];
}

const GITHUB_USERNAME = site.githubUsername;
const CACHE_PREFIX = 'lymbery:markdown:v1:';
const SANITIZE_OPTIONS = {
	ADD_ATTR: ['align', 'width', 'target', 'rel', 'id'],
	FORBID_TAGS: ['style'],
	FORBID_ATTR: ['style']
};

type Highlighter = typeof import('highlight.js/lib/common').default;

interface Renderer {
	marked: typeof import('marked').marked;
	DOMPurify: typeof import('dompurify').default;
	GithubSlugger: typeof import('github-slugger').default;
	hljs: Highlighter;
}

let rendererPromise: Promise<Renderer> | null = null;

async function getRenderer(): Promise<Renderer> {
	if (!rendererPromise) {
		rendererPromise = Promise.all([
			import('marked'),
			import('dompurify'),
			import('github-slugger'),
			import('highlight.js/lib/common'),
			import('highlight.js/lib/languages/powershell')
		])
			.then(([markedModule, purifyModule, sluggerModule, commonModule, powershellModule]) => {
				const hljs = commonModule.default;
				if (!hljs.getLanguage('powershell')) {
					hljs.registerLanguage('powershell', powershellModule.default);
				}
				hljs.registerAliases(['toml'], { languageName: 'ini' });
				hljs.registerAliases(['text', 'txt'], { languageName: 'plaintext' });
				return {
					marked: markedModule.marked,
					DOMPurify: purifyModule.default,
					GithubSlugger: sluggerModule.default,
					hljs
				};
			})
			.catch((error) => {
				rendererPromise = null;
				throw error;
			});
	}
	return rendererPromise;
}

function stripTableOfContents(text: string): string {
	const lines = text.split('\n');
	const out: string[] = [];
	let skipping = false;
	let inFence = false;
	let fenceChar = '';

	for (const line of lines) {
		const fence = /^\s*(```+|~~~+)/.exec(line);
		if (fence) {
			const char = fence[1][0];
			if (!inFence) {
				inFence = true;
				fenceChar = char;
			} else if (char === fenceChar) {
				inFence = false;
				fenceChar = '';
			}
		}
		if (!inFence && /^##\s+Table of Contents\s*$/i.test(line)) {
			skipping = true;
			continue;
		}
		if (skipping) {
			if (!inFence && /^##\s+/.test(line)) {
				skipping = false;
			} else {
				continue;
			}
		}
		out.push(line);
	}

	return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function normalizeSource(markdown: string, kind: MarkdownKind): string {
	let text = markdown.replace(/\r\n/g, '\n').replace(/\u2014/g, '-');
	text = text.replace(/^\s*#\s+[^\n]+\n+/, '');
	if (kind === 'docs') text = stripTableOfContents(text);
	return text;
}

function normalizeRelativePath(pathPart: string): string {
	const parts: string[] = [];
	for (const part of pathPart.split('/')) {
		if (!part || part === '.') continue;
		if (part === '..') {
			parts.pop();
			continue;
		}
		parts.push(part);
	}
	return parts.join('/');
}

function rewriteRelativeUrl(
	raw: string,
	context: MarkdownLinkContext,
	kind: 'image' | 'link'
): string {
	const { repo, branch, slug, hasDocs } = context;
	const trimmed = raw.trim();
	if (/^(?:javascript|vbscript):/i.test(trimmed)) return '#';
	if (
		!trimmed ||
		trimmed.startsWith('#') ||
		trimmed.startsWith('/') ||
		/^[a-z][a-z0-9+.-]*:/i.test(trimmed) ||
		trimmed.startsWith('//')
	) {
		return raw;
	}
	const match = /^([^?#]*)([?#].*)?$/.exec(trimmed);
	const pathPart = match?.[1] ?? '';
	const suffix = match?.[2] ?? '';
	if (!pathPart) return raw;
	const clean = normalizeRelativePath(pathPart);
	if (!clean) return raw;
	if (kind === 'link') {
		const hashIndex = suffix.indexOf('#');
		const hash = hashIndex === -1 ? '' : suffix.slice(hashIndex);
		const decodedPath = (() => {
			try {
				return decodeURIComponent(clean);
			} catch {
				return clean;
			}
		})().toLowerCase();
		if (decodedPath === 'readme.md') return `/projects/${slug}${hash}`;
		if (decodedPath === 'docs.md' && hasDocs) return `/projects/${slug}/docs${hash}`;
	}
	const encodedPath = clean
		.split('/')
		.filter(Boolean)
		.map(encodeURIComponent)
		.join('/');
	const repoPath = `${GITHUB_USERNAME}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/${encodedPath}`;
	return kind === 'image'
		? `https://raw.githubusercontent.com/${repoPath}${suffix}`
		: `https://github.com/${GITHUB_USERNAME}/${encodeURIComponent(repo)}/blob/${encodeURIComponent(branch)}/${encodedPath}${suffix}`;
}

function rewriteLinks(root: HTMLElement, context: MarkdownLinkContext) {
	for (const anchor of root.querySelectorAll<HTMLAnchorElement>('a[href]')) {
		const href = anchor.getAttribute('href');
		if (!href) continue;
		const next = rewriteRelativeUrl(href, context, 'link');
		if (next !== href) anchor.setAttribute('href', next);
	}
	for (const image of root.querySelectorAll<HTMLImageElement>('img[src]')) {
		const src = image.getAttribute('src');
		if (!src) continue;
		const next = rewriteRelativeUrl(src, context, 'image');
		if (next !== src) image.setAttribute('src', next);
	}
}

function highlightCodeBlocks(root: HTMLElement, hljs: Highlighter) {
	for (const code of root.querySelectorAll<HTMLElement>('pre > code')) {
		const match = /(?:^|\s)language-([^\s]+)/.exec(code.className);
		const language = match?.[1]?.toLowerCase() ?? '';
		if (!language || !hljs.getLanguage(language)) continue;
		try {
			const result = hljs.highlight(code.textContent ?? '', {
				language,
				ignoreIllegals: true
			});
			code.innerHTML = result.value;
			code.classList.add('hljs');
		} catch {
			// Leave the code block plain if highlighting fails.
		}
	}
}

export async function renderProjectMarkdown(
	markdown: string,
	context: MarkdownLinkContext,
	kind: MarkdownKind
): Promise<RenderedMarkdown> {
	const renderer = await getRenderer();
	const source = normalizeSource(markdown, kind);
	const rawHtml = await renderer.marked.parse(source, { gfm: true, breaks: false });
	const sanitized = renderer.DOMPurify.sanitize(rawHtml, SANITIZE_OPTIONS);
	const container = document.createElement('div');
	container.innerHTML = sanitized;

	rewriteLinks(container, context);
	highlightCodeBlocks(container, renderer.hljs);

	const html = renderer.DOMPurify.sanitize(container.innerHTML, SANITIZE_OPTIONS);
	container.innerHTML = html;

	const slugger = new renderer.GithubSlugger();
	const headings: ReadmeHeading[] = [];
	for (const heading of container.querySelectorAll<HTMLHeadingElement>('h2, h3, h4')) {
		const text = (heading.textContent ?? '').replace(/\s+/g, ' ').trim();
		if (!text) continue;
		const id = slugger.slug(text);
		heading.id = id;
		headings.push({ id, text, level: Number(heading.tagName.slice(1)) });
	}

	return { html: container.innerHTML, headings };
}

export async function fetchRawMarkdown(
	repoName: string,
	kind: MarkdownKind
): Promise<RawMarkdown> {
	const file = kind === 'docs' ? 'DOCS.md' : 'README.md';
	let lastError: Error | null = null;

	for (const branch of ['main', 'master']) {
		const url = `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${encodeURIComponent(repoName)}/${encodeURIComponent(branch)}/${file}`;
		try {
			const response = await fetch(url, { cache: 'no-cache' });
			if (response.ok) {
				return { markdown: await response.text(), branch };
			}
			if (response.status !== 404) {
				lastError = new Error(`GitHub returned ${response.status}`);
			}
		} catch (error) {
			lastError = error instanceof Error ? error : new Error('Network error');
		}
	}

	throw lastError ?? new Error(`${file} not found`);
}

function cacheKey(slug: string, kind: MarkdownKind): string {
	return `${CACHE_PREFIX}${slug}:${kind}`;
}

export function readCachedMarkdown(slug: string, kind: MarkdownKind): CachedMarkdown | null {
	if (typeof window === 'undefined') return null;
	try {
		const raw = window.localStorage.getItem(cacheKey(slug, kind));
		if (!raw) return null;
		const parsed = JSON.parse(raw) as Partial<CachedMarkdown> | null;
		if (
			!parsed ||
			typeof parsed.markdown !== 'string' ||
			typeof parsed.branch !== 'string' ||
			typeof parsed.fetchedAt !== 'number' ||
			!Number.isFinite(parsed.fetchedAt)
		) {
			return null;
		}
		return {
			markdown: parsed.markdown,
			branch: parsed.branch,
			fetchedAt: parsed.fetchedAt
		};
	} catch {
		return null;
	}
}

export function writeCachedMarkdown(
	slug: string,
	kind: MarkdownKind,
	markdown: string,
	branch: string
): void {
	if (typeof window === 'undefined') return;
	try {
		window.localStorage.setItem(
			cacheKey(slug, kind),
			JSON.stringify({ markdown, branch, fetchedAt: Date.now() } satisfies CachedMarkdown)
		);
	} catch {
		// Ignore storage errors (quota or disabled storage).
	}
}
