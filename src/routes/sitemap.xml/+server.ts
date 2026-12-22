import { getPosts } from '../../lib/posts';
import { getDocProjects } from '../../lib/docs';
import { getReadmeProjects } from '../../lib/readmes';
import { site } from '../../lib/site';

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
	const entries = ['/', '/projects', '/terminal', '/arcade', '/site'];
	const urls = entries.map(
		(path) => `<url><loc>${escapeXml(new URL(path, url).href)}</loc></url>`
	);

	for (const project of getReadmeProjects()) {
		urls.push(
			`<url><loc>${escapeXml(new URL(`/projects/${project.slug}`, url).href)}</loc><lastmod>${escapeXml(project.pushedAt)}</lastmod></url>`
		);
	}

	for (const project of getDocProjects()) {
		urls.push(
			`<url><loc>${escapeXml(new URL(`/projects/${project.slug}/docs`, url).href)}</loc><lastmod>${escapeXml(project.pushedAt)}</lastmod></url>`
		);
	}

	if (site.showBlog) {
		urls.push(`<url><loc>${escapeXml(new URL('/blog', url).href)}</loc></url>`);
		for (const post of getPosts()) {
			urls.push(
				`<url><loc>${escapeXml(new URL(`/blog/${post.slug}`, url).href)}</loc><lastmod>${escapeXml(post.date)}</lastmod></url>`
			);
		}
	}

	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`,
		{ headers: { 'content-type': 'application/xml; charset=utf-8' } }
	);
}
