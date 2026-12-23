const githubUsername = 'nerhZ';

export const site = {
	// Blog routes stay built and reachable by URL, but are hidden from navigation,
	// the home page, terminal discovery, and the sitemap while this is false.
	showBlog: false,
	githubUsername,
	github: `https://github.com/${githubUsername}`,
	linkedin: 'https://www.linkedin.com/in/jameslymbery/',
	email: 'contact@lymbery.dev',
	repositoryName: 'PersonalSite'
} as const;
