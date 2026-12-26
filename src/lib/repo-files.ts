import { site } from './site';

export interface RepoFiles {
	readme: boolean;
	docs: boolean;
}

interface CacheEntry {
	fetchedAt: number;
	files: RepoFiles;
}

const CACHE_PREFIX = 'lymbery:repo-files:v1:';
const CACHE_TTL_MS = 5 * 60 * 1000;
const inflight = new Map<string, Promise<RepoFiles>>();
const memory = new Map<string, CacheEntry>();

function cacheKey(repoName: string): string {
	return `${CACHE_PREFIX}${repoName.toLowerCase()}`;
}

function parseCacheEntry(value: unknown): CacheEntry | null {
	if (!value || typeof value !== 'object') return null;
	const raw = value as Record<string, unknown>;
	if (typeof raw.fetchedAt !== 'number' || !Number.isFinite(raw.fetchedAt)) return null;
	if (!raw.files || typeof raw.files !== 'object') return null;
	const files = raw.files as Record<string, unknown>;
	if (typeof files.readme !== 'boolean' || typeof files.docs !== 'boolean') return null;
	return {
		fetchedAt: raw.fetchedAt,
		files: { readme: files.readme, docs: files.docs }
	};
}

function isFresh(entry: CacheEntry, now: number): boolean {
	return entry.fetchedAt <= now && now - entry.fetchedAt <= CACHE_TTL_MS;
}

export function readCachedRepoFiles(repoName: string): RepoFiles | null {
	const key = repoName.toLowerCase();
	const now = Date.now();
	const fromMemory = memory.get(key);
	if (fromMemory && isFresh(fromMemory, now)) return fromMemory.files;
	memory.delete(key);

	if (typeof window === 'undefined') return null;

	try {
		const stored = window.localStorage.getItem(cacheKey(repoName));
		if (!stored) return null;
		const entry = parseCacheEntry(JSON.parse(stored));
		if (!entry || !isFresh(entry, now)) return null;
		memory.set(key, entry);
		return entry.files;
	} catch {
		return null;
	}
}

function writeCachedRepoFiles(repoName: string, files: RepoFiles): void {
	const key = repoName.toLowerCase();
	const entry: CacheEntry = { fetchedAt: Date.now(), files };
	memory.set(key, entry);
	if (typeof window === 'undefined') return;

	try {
		window.localStorage.setItem(cacheKey(repoName), JSON.stringify(entry));
	} catch {
		// Ignore storage errors (quota or disabled storage).
	}
}

async function fileExists(repoName: string, file: string): Promise<boolean> {
	const repo = encodeURIComponent(repoName);
	for (const branch of ['main', 'master']) {
		const response = await fetch(
			`https://raw.githubusercontent.com/${site.githubUsername}/${repo}/${branch}/${file}`,
			{ method: 'HEAD', cache: 'no-store' }
		);
		if (response.ok) return true;
		if (response.status !== 404) {
			throw new Error(`GitHub returned ${response.status} for ${repoName}/${file}`);
		}
	}
	return false;
}

export function probeRepoFiles(repoName: string, options: { force?: boolean } = {}): Promise<RepoFiles> {
	const key = repoName.toLowerCase();
	if (!options.force) {
		const cached = readCachedRepoFiles(repoName);
		if (cached) return Promise.resolve(cached);
		const pending = inflight.get(key);
		if (pending) return pending;
	}

	const request = Promise.all([fileExists(repoName, 'README.md'), fileExists(repoName, 'DOCS.md')])
		.then(([readme, docs]) => {
			const files = { readme, docs };
			writeCachedRepoFiles(repoName, files);
			return files;
		})
		.finally(() => {
			if (inflight.get(key) === request) inflight.delete(key);
		});

	inflight.set(key, request);
	return request;
}
