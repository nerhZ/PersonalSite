import { getPosts } from '../lib/posts';
import { getProjects } from '../lib/projects';
import { site } from '../lib/site';

export function load() {
	return {
		projects: getProjects(),
		posts: site.showBlog ? getPosts().slice(0, 3) : []
	};
}
