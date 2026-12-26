<script lang="ts">
	import '../app.css';
	import { afterNavigate, onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { tick } from 'svelte';
	import { getPostBySlug } from '../lib/posts';
	import { getDocProject } from '../lib/docs';
	import { getReadmeProject, type ReadmeProject } from '../lib/readmes';
	import { site } from '../lib/site';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	const year = new Date().getFullYear();
	let scanlineActive = $state(false);
	let routeAnnouncement = $state('');
	let mainEl: HTMLElement | undefined = $state();
	let navEl: HTMLElement | undefined = $state();

	onNavigate((navigation) => {
		const doc = document as Document & {
			startViewTransition?: (update: () => Promise<void>) => { finished: Promise<void> } | undefined;
		};
		if (!doc.startViewTransition) return;
		if (!navigation.from || navigation.from.url.pathname === navigation.to?.url.pathname) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		scanlineActive = true;
		return new Promise<void>((resolve) => {
			const transition = doc.startViewTransition!(async () => {
				resolve();
				await navigation.complete;
			});
			const clearScanline = () => {
				scanlineActive = false;
			};
			transition?.finished.then(clearScanline, clearScanline);
		});
	});

	const navItems = [
		{
			href: '/projects',
			label: 'Projects',
			icon: ['M2.5 4.5h4l1.3 1.5h5.7v6.5h-11z']
		},
		{
			href: '/terminal',
			label: 'Terminal',
			icon: ['M3 5l3 3-3 3', 'M8 11h5']
		},
		{
			href: '/arcade',
			label: 'Arcade',
			icon: [
				'M5.3 5.5h5.4a3 3 0 0 1 2.9 3.8l-.6 2.1a1.4 1.4 0 0 1-2.5.5L9.5 11h-3l-1 1.4a1.4 1.4 0 0 1-2.5-.5l-.6-2.1a3 3 0 0 1 2.9-3.8Z',
				'M5.5 8v2M4.5 9h2M10.5 8.3h.01M12 9.3h.01'
			]
		},
		{
			href: '/site',
			label: 'Site',
			icon: ['M5.5 5.5 2.5 8l3 2.5M10.5 5.5l3 2.5-3 2.5M8.8 4.5l-1.6 7']
		}
	];

	const rawPathname = $derived(page.url.pathname);
	const pathname = $derived(
		rawPathname.length > 1 && rawPathname.endsWith('/') ? rawPathname.slice(0, -1) : rawPathname
	);
	const isNotFound = $derived(page.status >= 400 || !page.route.id || page.route.id === '/404');
	const isTerminal = $derived(pathname === '/terminal');
	const isHome = $derived(pathname === '/' && !isNotFound);

	const blogPost = $derived(
		pathname.startsWith('/blog/') ? getPostBySlug(pathname.slice('/blog/'.length)) : undefined
	);
	const projectRoute = $derived(/^\/projects\/([^/]+)(\/docs)?$/.exec(pathname));
	const isDocsRoute = $derived(Boolean(projectRoute?.[2]));
	const routeSlug = $derived(projectRoute?.[1].toLowerCase());
	const runtimeProject = $derived.by(() => {
		const candidate = (page.data as { project?: ReadmeProject }).project;
		if (!routeSlug || !candidate) return undefined;
		return candidate.slug === routeSlug ? candidate : undefined;
	});
	const readmeProject = $derived.by(() => {
		if (!routeSlug || isDocsRoute) return undefined;
		return getReadmeProject(routeSlug) ?? runtimeProject;
	});
	const docProject = $derived.by(() => {
		if (!routeSlug || !isDocsRoute) return undefined;
		return getDocProject(routeSlug) ?? runtimeProject;
	});

	const pageTitle = $derived.by(() => {
		if (isNotFound) return `${page.status >= 400 ? page.status : 404} · lymbery.dev`;

		switch (pathname) {
			case '/':
				return 'Home · lymbery.dev';
			case '/projects':
				return 'Projects · lymbery.dev';
			case '/terminal':
				return 'Terminal · lymbery.dev';
			case '/arcade':
				return 'Arcade · lymbery.dev';
			case '/site':
				return 'This site · lymbery.dev';
			case '/blog':
				return 'Blog · lymbery.dev';
		}

		if (docProject) return `${docProject.name} Documentation · lymbery.dev`;
		if (readmeProject) return `${readmeProject.name} · lymbery.dev`;
		if (blogPost) return `${blogPost.title} · lymbery.dev`;

		return 'lymbery.dev';
	});

	const pageDescription = $derived.by(() => {
		if (isNotFound) return 'Page not found on lymbery.dev.';

		switch (pathname) {
			case '/':
				return 'James Lymbery is a software engineer. Project showcase, plus interactive Terminal and Arcade pages.';
			case '/projects':
				return 'Projects by James Lymbery, pinned from GitHub.';
			case '/terminal':
				return 'A tiny interactive terminal for lymbery.dev. Type help to get started.';
			case '/arcade':
				return 'Small browser games on lymbery.dev: Snake, 2048, and Breakout. Best scores stay in your browser.';
			case '/site':
				return 'How lymbery.dev is built, deployed, and hosted: SvelteKit static output, nginx, Cloudflare, and an Oracle Cloud VM.';
			case '/blog':
				return 'Posts and notes from lymbery.dev.';
		}

		if (docProject) {
			return (
				docProject.description ??
				`Documentation for ${docProject.name}, a project by James Lymbery.`
			);
		}
		if (readmeProject) {
			return readmeProject.description ?? `README for ${readmeProject.name}, a project by James Lymbery.`;
		}
		if (blogPost) return blogPost.description ?? 'A post from lymbery.dev.';

		return 'James Lymbery, Software Engineer.';
	});

	const canonicalUrl = $derived(new URL(pathname, 'https://lymbery.dev').href);
	const isArticle = $derived(pathname.startsWith('/blog/') && blogPost !== undefined);

	const structuredDataJson = $derived.by(() => {
		let data: Record<string, unknown> | null = null;

		if (isHome) {
			data = {
				'@context': 'https://schema.org',
				'@type': 'Person',
				name: 'James Lymbery',
				url: 'https://lymbery.dev/',
				jobTitle: 'Software Engineer',
				email: site.email,
				worksFor: { '@type': 'Organization', name: 'SOLARPORT' },
				sameAs: [site.github, site.linkedin]
			};
		} else if (isArticle && blogPost) {
			data = {
				'@context': 'https://schema.org',
				'@type': 'BlogPosting',
				headline: blogPost.title,
				description: blogPost.description ?? pageDescription,
				datePublished: blogPost.date,
				dateModified: blogPost.date,
				url: canonicalUrl,
				mainEntityOfPage: canonicalUrl,
				author: { '@type': 'Person', name: 'James Lymbery', url: 'https://lymbery.dev/' },
				publisher: { '@type': 'Person', name: 'James Lymbery', url: 'https://lymbery.dev/' }
			};
		}

		return data ? JSON.stringify(data).replace(/</g, '\\u003c') : '';
	});

	function isCurrent(href: string): boolean {
		return pathname === href || pathname.startsWith(`${href}/`);
	}

	afterNavigate(async (navigation) => {
		if (!navigation.from) return;
		if (navigation.from.url.pathname === navigation.to?.url.pathname) return;
		if (navigation.to?.url.hash) return;
		routeAnnouncement = pageTitle;
		await tick();
		const active = document.activeElement;
		if (!active || active === document.body || active === document.documentElement) {
			mainEl?.focus({ preventScroll: true });
		}
	});

	$effect(() => {
		void pathname;
		if (typeof window === 'undefined' || !navEl) return;
		const frame = requestAnimationFrame(() => {
			const current = navEl?.querySelector<HTMLElement>('[aria-current="page"]');
			if (!navEl || !current || navEl.scrollWidth <= navEl.clientWidth + 1) return;
			const target = current.offsetLeft - (navEl.clientWidth - current.offsetWidth) / 2;
			const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			navEl.scrollTo({ left: Math.max(0, target), behavior: reduceMotion ? 'auto' : 'smooth' });
		});
		return () => cancelAnimationFrame(frame);
	});
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={pageDescription} />
	{#if !isNotFound}
		<link rel="canonical" href={canonicalUrl} />
		<meta property="og:site_name" content="lymbery.dev" />
		<meta property="og:title" content={pageTitle} />
		<meta property="og:description" content={pageDescription} />
		<meta property="og:type" content={isArticle ? 'article' : 'website'} />
		<meta property="og:url" content={canonicalUrl} />
		<meta property="og:image" content="https://lymbery.dev/og-image.png" />
		<meta property="og:image:width" content="1200" />
		<meta property="og:image:height" content="630" />
		<meta
			property="og:image:alt"
			content="lymbery.dev terminal preview showing James Lymbery, Software Engineer."
		/>
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:title" content={pageTitle} />
		<meta name="twitter:description" content={pageDescription} />
		<meta name="twitter:image" content="https://lymbery.dev/og-image.png" />
	{:else}
		<meta name="robots" content="noindex" />
	{/if}
	{#if structuredDataJson}
		{@html `<script type="application/ld+json">${structuredDataJson}</script>`}
	{/if}
	<link rel="icon" href="/icon.svg?v=4" type="image/svg+xml" />
	<link rel="icon" href="/favicon.ico?v=4" sizes="any" />
	<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=4" />
	<meta name="theme-color" content="#0e0d0c" />
</svelte:head>

<div
	class="terminal-screen"
	class:terminal-page={isTerminal}
	class:not-found-page={isNotFound}
	class:has-page-toc={readmeProject !== undefined || docProject !== undefined}
	class:docs-page={docProject !== undefined}
>
	<a class="skip-link" href="#main-content">Skip to content</a>
	<div class="transition-scanline" class:active={scanlineActive} aria-hidden="true"></div>

	<header class="terminal-topbar">
		<div class="terminal-dots" aria-hidden="true"><span></span><span></span><span></span></div>
		<span class="terminal-title">
			<span class="terminal-title-prompt">visitor@lymbery.dev:~$</span>{' '}
			{#if isHome}
				<span class="terminal-title-target">whoami</span>
			{:else if pathname !== '/'}
				<span class="terminal-title-target">~{pathname}</span>
			{/if}
		</span>
		{#if isHome}
			<span class="blink-cursor" aria-hidden="true"></span>
		{/if}
		{#if isTerminal}
			<span class="terminal-hint">type "help"</span>
		{/if}
	</header>

	<div class="screen-body">
		<main id="main-content" class="screen-main" tabindex="-1" bind:this={mainEl}>
			{@render children()}
		</main>
		<div class="sr-only" role="status" aria-live="polite" aria-atomic="true">
			{routeAnnouncement}
		</div>

		<div class="terminal-rail">
			<nav class="terminal-nav" aria-label="Main" bind:this={navEl}>
				<a
					class="terminal-nav-brand"
					href="/"
					aria-current={isHome ? 'page' : undefined}>lymbery.dev</a
				>
				<div class="terminal-nav-links">
					{#each navItems as item (item.href)}
						<a
							href={item.href}
							aria-current={isCurrent(item.href) ? 'page' : undefined}
							aria-label={item.label}
							title={item.label}
						>
							<span class="terminal-nav-icon" aria-hidden="true">
								<svg
									viewBox="0 0 16 16"
									fill="none"
									stroke="currentColor"
									stroke-width="1.4"
									stroke-linecap="round"
									stroke-linejoin="round"
								>
									{#each item.icon as path (path)}
										<path d={path} />
									{/each}
								</svg>
							</span>
							<span class="terminal-nav-label">{item.label}</span>
						</a>
					{/each}
					{#if site.showBlog}
						<a
							href="/blog"
							aria-current={isCurrent('/blog') ? 'page' : undefined}
							aria-label="Blog"
							title="Blog"
						>
							<span class="terminal-nav-icon" aria-hidden="true">
								<svg
									viewBox="0 0 16 16"
									fill="none"
									stroke="currentColor"
									stroke-width="1.4"
									stroke-linecap="round"
									stroke-linejoin="round"
								>
									<path d="M3 13h10M4.5 10.5 11 4l1.5 1.5-6.5 6.5H4.5z" />
								</svg>
							</span>
							<span class="terminal-nav-label">Blog</span>
						</a>
					{/if}
				</div>
			</nav>

			<footer class="terminal-meta">
				<span>© {year} lymbery.dev</span>
				<div class="terminal-meta-links">
					<a href={site.github} rel="me noopener noreferrer" target="_blank">GitHub</a>
					<a href={site.linkedin} rel="me noopener noreferrer" target="_blank">LinkedIn</a>
					{#if site.showBlog}
						<a href="/rss.xml">RSS</a>
					{/if}
				</div>
			</footer>
		</div>
	</div>
</div>
