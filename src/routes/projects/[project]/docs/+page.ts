import { getDocSlugs } from '../../../../lib/docs';
import { loadDocProject } from '../../../../lib/project-routes';

export function entries() {
	return getDocSlugs().map((project) => ({ project }));
}

export async function load({ params }: { params: { project: string } }) {
	const project = await loadDocProject(params.project);
	return { project };
}
