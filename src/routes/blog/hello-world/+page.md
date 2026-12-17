---
title: Hello, world
date: 2026-12-16
description: A fresh start for lymbery.dev.
tags: [meta]
---

Welcome to the new lymbery.dev. After years of a single-line placeholder page, this site is now a
proper home for writing and projects.

## What's here

- A blog powered by Markdown files and [mdsvex](https://mdsvex.com/)
- Static pages built with SvelteKit and served by nginx
- No trackers, no cookies, no JavaScript required to read a post

## How it's built

Posts live in `src/routes/blog/<slug>/+page.md`. Adding a new one is just a matter of creating a
folder with a Markdown file, committing it, and running the deploy script.

```sh
git add .
git commit -m "Add a new post"
git push
./deploy.sh
```

More posts to come.
