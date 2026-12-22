import { error } from '@sveltejs/kit';
import { getReadmeProject, getReadmeSlugs } from '../../../lib/readmes';

export function entries() {
	return getReadmeSlugs().map((project) => ({ project }));
}

export function load({ params }: { params: { project: string } }) {
	const project = getReadmeProject(params.project);
	if (!project) {
		error(404, 'Project not found');
	}
	return { project };
}
