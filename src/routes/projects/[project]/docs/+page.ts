import { error } from '@sveltejs/kit';
import { getDocProject, getDocSlugs } from '../../../../lib/docs';

export function entries() {
	return getDocSlugs().map((project) => ({ project }));
}

export function load({ params }: { params: { project: string } }) {
	const project = getDocProject(params.project);
	if (!project) {
		error(404, 'Documentation not found');
	}
	return { project };
}
