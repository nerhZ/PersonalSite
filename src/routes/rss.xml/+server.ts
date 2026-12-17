import { getPosts } from '../../lib/posts';

const texts = import.meta.glob('../blog/*/+page.md', {
	query: '?text',
	import: 'default',
	eager: true
}) as Record<string, { text: string }>;

export const prerender = true;

function escapeXml(text: string): string {
	return text.replace(/[&<>"']/g, (char) => {
		switch (char) {
			case '&':
				return '&amp;';
			case '<':
				return '&lt;';
			case '>':
				return '&gt;';
			case '"':
				return '&quot;';
			default:
				return '&apos;';
		}
	});
}

export function GET({ url }: { url: URL }) {
	const items = getPosts().map((post) => {
		const link = escapeXml(new URL(`/blog/${post.slug}`, url).href);
		const text = texts[`../blog/${post.slug}/+page.md`]?.text ?? post.description ?? '';

		return `<item>
	<title>${escapeXml(post.title)}</title>
	<link>${link}</link>
	<guid>${link}</guid>
	<pubDate>${new Date(`${post.date}T00:00:00Z`).toUTCString()}</pubDate>
	<description>${escapeXml(post.description ?? text.slice(0, 280))}</description>
</item>`;
	});

	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>lymbery.dev</title>
<link>${escapeXml(new URL('/', url).href)}</link>
<description>Posts and notes from lymbery.dev.</description>
${items.join('\n')}
</channel></rss>`,
		{ headers: { 'content-type': 'application/rss+xml; charset=utf-8' } }
	);
}
