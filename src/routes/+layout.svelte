<script lang="ts">
	import '../app.css';
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { getPostBySlug } from '../lib/posts';
	import { site } from '../lib/site';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	const year = new Date().getFullYear();
	let scanlineActive = $state(false);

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
		{ href: '/projects', label: 'Projects' },
		{ href: '/terminal', label: 'Terminal' },
		{ href: '/arcade', label: 'Arcade' },
		{ href: '/site', label: 'Site' }
	];

	const rawPathname = $derived(page.url.pathname);
	const pathname = $derived(
		rawPathname.length > 1 && rawPathname.endsWith('/') ? rawPathname.slice(0, -1) : rawPathname
	);
	const isTerminal = $derived(pathname === '/terminal');
	const isHome = $derived(pathname === '/' && page.status < 400);

	const blogPost = $derived(
		pathname.startsWith('/blog/') ? getPostBySlug(pathname.slice('/blog/'.length)) : undefined
	);

	const pageTitle = $derived.by(() => {
		if (page.status >= 400) return `${page.status} · lymbery.dev`;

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

		if (blogPost) return `${blogPost.title} · lymbery.dev`;

		return 'lymbery.dev';
	});

	const pageDescription = $derived.by(() => {
		if (page.status >= 400) return 'Page not found on lymbery.dev.';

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

		if (blogPost) return blogPost.description ?? 'A post from lymbery.dev.';

		return 'James Lymbery, Software Engineer.';
	});

	const canonicalUrl = $derived(new URL(pathname, 'https://lymbery.dev').href);
	const isArticle = $derived(pathname.startsWith('/blog/') && blogPost !== undefined);

	function isCurrent(href: string): boolean {
		return pathname === href || pathname.startsWith(`${href}/`);
	}
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={pageDescription} />
	{#if page.status < 400}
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
	<link rel="icon" href="/icon.svg?v=4" type="image/svg+xml" />
	<link rel="icon" href="/favicon.ico?v=4" sizes="any" />
	<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=4" />
	<meta name="theme-color" content="#0e0d0c" />
</svelte:head>

<div class="terminal-screen" class:terminal-page={isTerminal}>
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
		<main class="screen-main">
			{@render children()}
		</main>

		<div class="terminal-rail">
			<nav class="terminal-nav" aria-label="Main">
				<a
					class="terminal-nav-brand"
					href="/"
					aria-current={isHome ? 'page' : undefined}>lymbery.dev</a
				>
				<div class="terminal-nav-links">
					{#each navItems as item (item.href)}
						<a href={item.href} aria-current={isCurrent(item.href) ? 'page' : undefined}>
							{item.label}
						</a>
					{/each}
					{#if site.showBlog}
						<a href="/blog" aria-current={isCurrent('/blog') ? 'page' : undefined}>Blog</a>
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
