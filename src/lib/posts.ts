export interface Post {
	slug: string;
	title: string;
	date: string;
	description?: string;
	tags: string[];
}

interface RawMetadata {
	title?: unknown;
	date?: unknown;
	description?: unknown;
	tags?: unknown;
}

const modules = import.meta.glob('../routes/blog/*/+page.md', {
	query: '?metadata',
	import: 'metadata',
	eager: true
}) as Record<string, RawMetadata | undefined>;

export function getPostBySlug(slug: string): Post | undefined {
	return getPosts().find((post) => post.slug === slug);
}

export function getPosts(): Post[] {
	return Object.entries(modules)
		.flatMap(([path, metadata]) => {
			if (!metadata || typeof metadata.title !== 'string' || typeof metadata.date !== 'string') {
				return [];
			}

			const slug = path.split('/').at(-2);
			if (!slug) return [];

			return [
				{
					slug,
					title: metadata.title,
					date: metadata.date,
					description:
						typeof metadata.description === 'string' ? metadata.description : undefined,
					tags: Array.isArray(metadata.tags)
						? metadata.tags.filter((tag): tag is string => typeof tag === 'string')
						: []
				}
			];
		})
		.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
