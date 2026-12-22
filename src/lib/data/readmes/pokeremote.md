A modern Pokédex built with SvelteKit and PokeAPI.

**[Open on GitHub Pages](https://nerhz.github.io/PokeRemote/)**

## Features

- **Pokédex** - browse all 1025 species and 1351 forms in generation sections, search across the full catalog from the app bar, filter by type, generation, tier, stat role, and resistances, and switch between card, compact, and stats-table views (shareable via URL)
- **Pokémon detail** - stats radar, type matchups, learnable moves, abilities, evolution chains, grouped wild encounters, shiny/cry controls, regional dex entries, in-page section nav, and one-click Compare/Calc/Team actions
- **Compare & Calc** - side-by-side stat comparison with a shared radar chart and stat difference bar, plus a result-first damage calculator with natures, EVs, IVs, items, STAB, type effectiveness, weather, terrain, critical hits, fixed rolls, and KO estimates
- **Team Builder** - build a team of 6 (synced with the Team Tray), start from a sample or random team, see a plain-language defensive heatmap, coach's notes, offensive coverage & blind spots, live final-stat preview at Lv 50/100, import/export in Pokémon Showdown format, and save/share via link with undoable clears
- **Moves, Abilities & Items** - compact, paginated reference tables with filters, instant cached revisits, "who learns/uses this" reverse lookups, and multi-move learner combos
- **Type Chart** - interactive 18×18 matchup chart with pinned defender summary and 4-move coverage testing
- **Quiz** - silhouette, cry, dex entry, higher/lower, type matchup, and daily modes with streaks, round recaps, and a lifetime stats disclosure
- **Dark & light mode** - toggle with persistent preference
- **Favorites & recents** - save favorites and track recently viewed Pokémon
- **Keyboard shortcuts** - press `R` for random Pokémon, `/` to search, `Ctrl/⌘ K` for the command palette, `?` for all shortcuts

## Dev

```sh
bun run dev    # start dev server
bun run build  # production build
bun run check  # type check
```

Built with [PokeAPI](https://pokeapi.co/).
