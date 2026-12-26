# lymbery.dev

Source for [lymbery.dev](https://lymbery.dev), a terminal-inspired personal site and blog.

Built with SvelteKit and `adapter-static`: every page is prerendered into plain static files with no
application server, database, or runtime backend. Interactive extras such as the terminal, arcade
games, project refresh, and blinking cursors run entirely in the browser.

## Features

- Full-screen dark terminal design with a fixed right navigation rail and mobile bottom dock
- Skip-to-content link, route-change focus management and screen-reader announcements, and a
  generated terminal-styled 404 page shared by the `/404` route and error boundary
- Home page intro with role and contact links; Projects page search, language and topic filters,
  result counts, star counts, and topic chips that toggle filters
- Projects sourced from GitHub, with a checked-in build-time cache, pinned badges, and client-side
  public API refresh; pinned projects first, home shows up to 5 total. `/projects` shows whether data
  is bundled, cached, or live, plus a manual Refresh button; "Updated" times are relative with
  exact-date tooltips
- Project names open README pages at `/projects/<slug>`, and projects with a `DOCS.md` also get
  `/projects/<slug>/docs`. README/DOCS availability is detected at runtime so new repos work
  without rebuilding. Markdown is fetched from GitHub and cached in the browser when a page is
  visited, then rendered with the site's Markdown styles while keeping `Source ↗` external. Project
  pages include a fixed left TOC rail on wide screens and a compact left tick rail with a
  hover/focus flyout below 1200px; on touch, tapping the rail opens the named section flyout, with
  scroll-spy highlighting.
- Automatic GitHub "Live site" links via `homepage` / `has_pages`, with the current site repo shown
  disabled as "Live site · already here"
- "Download latest" links to the latest GitHub release for pinned projects with a release, showing
  the release tag inline and tagging `0.x` or prerelease versions as beta
- Interactive terminal with command history persisted in `sessionStorage`, tab completion,
  clickable URLs, a `cd` command, a touch "tap to type" hint, click-anywhere input focus outside
  navigation, footer, top bar, and controls, and synchronized cursor styling
- Arcade page with Snake, 2048, and Breakout, top game tabs, keyboard and touch controls, and
  unified `localStorage` best scores. Keyboard controls only apply while a game region is focused,
  and Snake/Breakout pause when the window loses focus
- Blog powered by mdsvex, kept available behind a feature flag
- Centralized route titles, canonical URLs, Open Graph/Twitter metadata, Person/BlogPosting JSON-LD
  structured data, social preview image, and icons
- Terminal-style page transitions: a quick top-down clip-path reveal with a green scanline sweep
- No analytics, cookies, or third-party scripts; project cards refresh from GitHub's public API and
  project READMEs/docs load from GitHub when visited in the browser (sharing the visitor's IP with
  GitHub)

## Tech stack

- [SvelteKit](https://svelte.dev/docs/kit) 3 with Svelte 5 (runes mode) and TypeScript
- [`@sveltejs/adapter-static`](https://svelte.dev/docs/kit/adapter-static) - output in `build/`
- [mdsvex](https://mdsvex.com/) 1.2 as a Vite plugin for Markdown posts
- bun for installs, scripts, and the dev server
- Plain custom CSS in `src/app.css` (dark terminal theme, fixed right nav rail on desktop, mobile
  bottom dock)

SvelteKit 3 notes:

- There is no `svelte.config.js`; config lives in `vite.config.ts` inside `sveltekit({...})`.
- mdsvex is a Vite plugin listed before `sveltekit()` and registers `.md`/`.svx` extensions. It is
  used for blog posts only; project READMEs and docs are rendered at runtime.
- `tsconfig.json` must include `"$app/types"` in `compilerOptions.types`.
- `paths.relative: false` keeps built asset URLs root-relative (`/_app/immutable/...`).

## Project structure

```text
scripts/
  sync-projects.ts             fetches pinned repos + indexes public README and DOCS routes
src/
  ambient.d.ts                 __BUILD_COMMIT__ / __BUILD_TIME__ globals
  app.css                      global styles and shared UI primitives
  app.html                     HTML shell
  lib/
    arcade.ts                  arcade game metadata and shared best-score storage
    clipboard.ts               shared clipboard helper with fallback
    docs.ts                    docs route manifest lookup and docs link helpers
    focus.ts                   shared focus-on-background-click helper
    format.ts                  date, relative-time, and date-time formatting
    live-markdown.ts           runtime GitHub Markdown fetch, cache, sanitize, and render
    posts.ts                   reads post frontmatter via import.meta.glob
    project-routes.ts         runtime README/docs route resolution for repositories
    projects.ts                typed access to cached projects + language colours
    projects-client.ts         client-side GitHub refresh, merge, Pages links, localStorage cache
    readmes.ts                 README route manifest lookup and project links
    repo-files.ts              runtime README.md/DOCS.md existence checks + cache
    site.ts                    feature flags (showBlog), GitHub username, email, and social links
    xml.ts                     shared XML escaping for RSS and sitemap
    data/projects.json         generated cache of pinned GitHub repos and latest releases (checked in)
    data/readmes.json          generated index of public repos with README routes (checked in)
    data/docs.json             generated index of repos with DOCS.md routes (checked in)
    assets/og-image.svg        source for the 1200x630 social preview image
    components/
      Arcade.svelte            open arcade page, top tabs, game switching
      BreakoutGame.svelte      canvas Breakout game
      FormattedDate.svelte
      Game2048.svelte          grid 2048 game
      Modal.svelte             reusable animated terminal-style dialog shell
      NotFound.svelte          shared terminal-styled 404 output
      Popover.svelte           reusable hover/focus/tap popover
      PostList.svelte          shared post listing on home and /blog
      ProjectHeader.svelte     shared project/readme/docs header
      ProjectLanguage.svelte
      ProjectLinks.svelte      shared live/release/docs/source links
      ProjectList.svelte       project cards, filters, sync status
      ProjectMarkdownPage.svelte shared README/docs page layout and runtime Markdown mount
      ProjectPinnedBadge.svelte
      ProjectStars.svelte
      ProjectTopics.svelte
      ProjectUpdated.svelte
      ReadmeToc.svelte         README/docs TOC rail, compact tick rail, and tap/hover flyout
      SnakeGame.svelte         canvas Snake game
      Terminal.svelte          interactive /terminal shell
    templates/
      Post.svelte              mdsvex default template (post header and tags)
  routes/
    +layout.ts                 export const prerender = true
    +layout.svelte             full-screen terminal shell, synced metadata + JSON-LD, nav rail
    +page.ts / +page.svelte    home page (hero + contact links, projects, explore; Writing if blog on)
    +error.svelte              SvelteKit error component using NotFound.svelte
    404/+page.svelte           prerendered 404 page, output to build/404.html
    projects/
      +page.ts / +page.svelte  filterable projects listing
      [project]/
        +page.ts / +page.svelte  prerendered README shell, content loaded at runtime
        docs/+page.ts / +page.svelte  prerendered docs shell, content loaded at runtime
    terminal/+page.svelte      terminal page
    arcade/+page.svelte        open arcade page
    site/+page.svelte          architecture/colophon page with source link
    blog/
      +page.ts / +page.svelte  post index (hidden from UI while showBlog is false)
      hello-world/+page.md     sample post
    rss.xml/+server.ts         prerendered RSS feed
    sitemap.xml/+server.ts     prerendered sitemap (respects showBlog)
static/
  apple-touch-icon.png        180x180 full-bleed touch icon
  favicon.ico                 16/32/48 favicon fallback
  icon.svg                    JL monogram favicon
  og-image.png                1200x630 social preview image
  robots.txt
deploy.sh                      build + atomic release deploy
```

Build output from `bun run build` (gitignored):

```text
build/index.html
build/projects.html            /projects
build/projects/<slug>.html     /projects/<slug> README shell (content loads at runtime)
build/projects/<slug>/docs.html  /projects/<slug>/docs shell (content loads at runtime)
build/terminal.html            /terminal
build/arcade.html              /arcade
build/site.html                /site
build/blog.html                /blog (built even while hidden)
build/blog/hello-world.html    /blog/hello-world
build/404.html
build/200.html                 SPA fallback shell for runtime-discovered project routes
build/rss.xml
build/sitemap.xml
build/icon.svg
build/favicon.ico
build/apple-touch-icon.png
build/og-image.png
build/robots.txt
build/_app/immutable/...       hashed, immutable assets
```

URLs have no trailing slash. `/path` maps to `path.html` and `/` to `index.html`.

## Development

```sh
bun install          # only needed after dependency changes
bun run dev          # http://127.0.0.1:5173
bun run check        # svelte-check (TypeScript + Svelte)
bun run build        # production build into build/
bun run preview      # preview the production build
```

The dev server binds to `127.0.0.1` only. Use VS Code Remote SSH port forwarding or an SSH tunnel
to access it. Run heavy commands (`svelte-check`, `vite build`, dev server) one at a time on
low-memory machines.

## Pages and feature flags

`src/lib/site.ts` holds shared site config:

- `showBlog` - currently `false`. Hides Blog nav, home Writing section, footer RSS link, terminal
  commands/completions, and blog sitemap entries. `/blog`, `/blog/hello-world`, and `/rss.xml` still
  build and work by URL.
- `email` - home page email contact button and terminal `contact` output.
- `github` / `linkedin` - footer links and terminal `contact` output.

Extra pages:

- **`/terminal`** - client-side command shell (`Terminal.svelte`). Commands: `help`, `whoami`,
  `projects`, `open <target>`, `cd [path]`, `ls`, `contact`, `date`, `echo`, `clear`, plus history
  persisted in `sessionStorage` (`lymbery:terminal-history:v1`), fish-style Tab completion for
  commands and `open`/`cd` targets (the pager below the prompt highlights matches; Tab/Shift+Tab
  cycles, Enter runs, and Escape dismisses or moves focus to navigation), clickable URLs in output,
  a touch "tap to type" hint, and easter eggs. `open <project>` matches pinned repo names by prefix
  and opens their homepage or repo. `cd ~` (or `cd`) returns home, and `cd <page>` navigates to a
  site route. Blog is omitted from `ls`, `open`/`cd` targets, and completions while `showBlog` is
  false.
- **`/arcade`** - open terminal-style arcade page (`Arcade.svelte`) with Snake, 2048, and Breakout.
  Top tabs switch games with a short panel reveal; only the active game is mounted, centered in the
  open content column at up to `520px` on desktop and full width on mobile. The selected game is
  reflected in `?game=snake|2048|breakout` (Snake omits the parameter). Best scores share
  `localStorage` key `lymbery:arcade:v1`, with migration from the older `lymbery-snake-best` key.
  Each game region is focusable and captures keyboard controls only while focused (clicking
  anywhere on the arcade page outside navigation, footer, top bar, and controls focuses the active
  game, as do the board and Start button); Snake/Breakout also pause when the window loses focus.
  Snake uses arrows/WASD, Space to pause, and an on-screen D-pad;
  2048 supports arrows/WASD and swipe; Breakout supports mouse, touch, arrows, and Space to pause.
- **`/site`** - architecture/colophon page with a Source link to the repo. Build commit/time come
  from Vite `define` in `vite.config.ts` (`__BUILD_COMMIT__` from `git rev-parse --short HEAD`,
  `__BUILD_TIME__` at build time).
- **`/404`** - prerendered 404 page (`build/404.html`) using the shared `NotFound.svelte` component;
  the `+error.svelte` boundary renders the same output for in-app errors.

## Page transitions

Client-side navigation uses the View Transitions API through SvelteKit's `onNavigate` hook in
`src/routes/+layout.svelte`. Only `.terminal-topbar` is excluded as static chrome via its own
`view-transition-name`; its snapshot holds the old path until the sweep finishes, then swaps to the
new path. The rest of the page, including the main content, right nav rail, footer, and mobile dock,
is captured in the root snapshot and reveals together with a 170ms top-down `clip-path` wipe plus a
thin green scanline sweep. Outgoing content fades over 90ms. Browsers without
`document.startViewTransition` navigate normally, and `prefers-reduced-motion: reduce` disables both
the JS transition and CSS animations.

## Pinned projects and live refresh

The home page and `/projects` display the repositories pinned on
[github.com/nerhZ](https://github.com/nerhZ), in pinned order.

```sh
bun run sync:projects
```

`scripts/sync-projects.ts`:

1. fetches the public GitHub profile page and extracts pinned repository names;
2. calls the GitHub REST API for each repo (description, language, topics, homepage, pushed date,
   stars, `has_pages`);
3. calls `/repos/nerhZ/<repo>/releases?per_page=10` for each repo and stores `latestRelease`
   (`tag`, release page `url`, and `beta`) for the newest non-draft release, including
   prereleases, or `null` when there are no releases;
4. writes `src/lib/data/projects.json`, sorted by `pushedAt` descending, which is committed and
   imported at build time, with `"pinned": true` on each cached entry;
5. checks public non-fork repos for a README and a `DOCS.md` file, without storing their content,
   and writes the available routes to `src/lib/data/readmes.json` and
   `src/lib/data/docs.json`.

The build reads only the cached JSON indexes, so it works offline and is not rate-limited. Run
`bun run sync:projects` and commit the updated data when pinned repos, metadata, or project
documentation routes change. An optional `GITHUB_TOKEN` environment variable can be set for the sync
script only (build-time rate limits); no token is shipped to the browser.

Runtime project discovery: project cards check `README.md` and `DOCS.md` availability on
`raw.githubusercontent.com` with cached `HEAD` requests in the browser
(`lymbery:repo-files:v1:<repo>`, 5 minute TTL), so newly pushed repositories get README and Docs
links without re-running `sync:projects` or rebuilding. The build-time `readmes.json` and
`docs.json` indexes remain for prerendered routes and the sitemap.

Runtime project documentation: `/projects/<slug>` and `/projects/<slug>/docs` fetch `README.md` or
`DOCS.md` from `raw.githubusercontent.com` when visited, trying `main` then `master`. If a route
was not prerendered, nginx serves `build/200.html` and the client resolves the repository metadata
through the GitHub API, checks the files, and renders the page. Raw Markdown is cached per device in
`localStorage` under `lymbery:markdown:v1:<slug>:<kind>`, so cached content renders immediately
while a fresh copy is requested. `src/lib/live-markdown.ts` renders with marked, DOMPurify,
highlight.js, and github-slugger, rewrites relative links and images to GitHub URLs, and builds the
TOC headings at runtime. Failed first loads show an inline Retry state; these requests go directly
from the visitor's browser to GitHub.

Client-side refresh: `ProjectList.svelte` keeps static cards as SSR/fallback content and, on mount,
calls `src/lib/projects-client.ts` to fetch
`https://api.github.com/users/nerhZ/repos?per_page=100&sort=pushed&direction=desc` in the browser.
It refreshes the cached pinned projects with live metadata, fetches each pinned repo's
`/releases?per_page=10` to refresh `latestRelease` (falling back to the synchronized value if that
request fails), preserves pinned status, appends public non-fork repos missing from the cache,
explicitly rejects anything with `private: true` or a non-`public` `visibility`, excludes the
`nerhZ/nerhZ` profile repo, and caches results in `localStorage` under `lymbery:github-projects:v5`
for 15 minutes. `fetchLiveProjects` returns the merged projects plus whether they came from the
bundle, cache, or a live fetch, and the cache timestamp. `/projects` shows that sync status with a
relative fetched time, and its **Refresh** button forces a live request (bypassing the cache).
Failures and rate limits keep the last available data and show a small inline error. These requests
go directly from the visitor's browser to GitHub, which shares their IP address with GitHub. The
unauthenticated GitHub API allows 60 requests/hour per visitor IP.

**Pinned visibility and ordering:** pinned status comes from the cached `pinned` flag; the browser
API cannot detect newly pinned/unpinned repos, so run `bun run sync:projects` to update it. Projects
are ordered pinned first, then non-pinned, with each group sorted by `pushedAt` descending. The home
page shows at most 5 total: pinned projects always come first (up to 5 most recently updated pinned
if there are more), then remaining slots are filled with the most recently updated non-pinned
repos. Non-pinned repos have no badge; pinned repos show a `Pinned` badge with a pin icon above the
`Updated` date. `Updated` uses relative time after hydration with an exact UTC date/time tooltip.
Stars show as `★ N` when a repo has any. `/projects` lists all available projects with the same
pinned-first, last-updated ordering, plus a search field, language select, clickable topic chips,
active-topic chip, clear-filters button, and result count.

Live site links: a card gets `Live site ↗` from its GitHub `homepage` field. Scheme-less values are
normalized to `https://` (for example `lymbery.dev` becomes `https://lymbery.dev/`). If `homepage` is
empty and the repo reports `has_pages: true`, both the sync script and client derive
`https://nerhz.github.io/<repo>/` (or `https://nerhz.github.io/` for `nerhz.github.io`). URLs are
restricted to `http`/`https`. The card for `site.repositoryName` renders a muted,
non-clickable `Live site` label with an `Already here` popover on hover/focus and on tap, staying
visible until the visitor taps or clicks elsewhere, instead of linking back to this site.

Latest release links: a card with cached `latestRelease` metadata gets `Download latest <tag> ↗`
next to `Live site` and before `Source ↗`, linking to the GitHub release page with the release tag
shown inline and in its accessible label. Releases with a `0.x` major version or GitHub's
prerelease flag are also tagged `beta`. Release metadata is refreshed by `bun run sync:projects`
(which includes prereleases but skips drafts) and by the browser's live refresh for pinned repos.
Non-pinned repos fetched live in the browser have no cached release metadata, so they do not show
the link.

## Writing a post

Create `src/routes/blog/<slug>/+page.md`:

```md
---
title: My post
date: 2026-12-16
description: A short summary used in listings, meta tags, and RSS.
tags: [notes, svelte]
---

Post content in Markdown (and Svelte components if needed).
```

- `title` and `date` are required for the post to appear in listings, RSS, and sitemap.
  `date` is `YYYY-MM-DD`.
- `description` is optional but recommended.
- The slug is the folder name. Use lowercase kebab-case.
- Frontmatter is rendered through `src/lib/templates/Post.svelte`; use `##` for section headings
  so there is a single `<h1>` from the template.
- Code fences are rendered unhighlighted as plain `<pre><code>`; styles live in `src/app.css`.
- To use a Svelte expression in Markdown, reference `metadata.<key>` (frontmatter is exported as
  `metadata`), e.g. `{metadata.title}`.
- `tags` supports a YAML flow list (`[a, b]`) or block list.

RSS (`/rss.xml`) and sitemap (`/sitemap.xml`) are generated from `getPosts()` at build time.

## Deployment

Set `WEB_ROOT` in the environment or in `~/.config/lymbery-dev/deploy.env` (for example
`WEB_ROOT=/srv/example-site`). `deploy.sh` then builds with bun, copies `build/` into a timestamped
release directory, atomically swaps the `current` symlink using a unique temporary link, and keeps
the 5 newest releases. Any static web server can host `build/` with extensionless routes mapped to
`.html` files, `200.html` as the SPA fallback for `/projects/<slug>` and
`/projects/<slug>/docs`, and `404.html` configured as the not-found page. For the nginx config
used here, add a location for project routes before `location /`:

```nginx
location ~ ^/projects/[^/]+(?:/docs)?$ {
	try_files $uri.html $uri /200.html;
	add_header Cache-Control "no-cache";
}
```
