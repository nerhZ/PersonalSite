import { getDocProject } from '../../../lib/docs';
import { loadReadmeProject } from '../../../lib/project-routes';
import { getReadmeSlugs } from '../../../lib/readmes';

export function entries() {
	return getReadmeSlugs().map((project) => ({ project }));
}

export async function load({ params }: { params: { project: string } }) {
	const project = await loadReadmeProject(params.project);
	return {
		project,
		hasDocs: getDocProject(project.slug) !== undefined
	};
}
