<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		ARCADE_GAMES,
		DEFAULT_ARCADE_GAME,
		LEGACY_SNAKE_KEY,
		SCORE_STORAGE_KEY,
		getArcadeGame,
		isArcadeGameId,
		readBestScores,
		recordBestScore,
		type ArcadeGameId,
		type BestScores
	} from '../arcade';
	import BreakoutGame from './BreakoutGame.svelte';
	import Game2048 from './Game2048.svelte';
	import SnakeGame from './SnakeGame.svelte';

	let selected = $state<ArcadeGameId>(DEFAULT_ARCADE_GAME);
	let bestScores = $state<BestScores>({ snake: 0, '2048': 0, breakout: 0 });
	let shellEl: HTMLElement | undefined = $state();

	const activeGame = $derived(getArcadeGame(selected));

	function syncFromUrl(url: URL) {
		const raw = url.searchParams.get('game');
		const next = isArcadeGameId(raw) ? raw : DEFAULT_ARCADE_GAME;
		if (next !== selected) selected = next;

		if (raw !== null && next === DEFAULT_ARCADE_GAME) {
			const cleanUrl = new URL(url.href);
			cleanUrl.searchParams.delete('game');
			void goto(cleanUrl, { state: page.state, shallow: true, replace: true }).catch(
				() => {}
			);
		}
	}

	afterNavigate(() => {
		if (typeof window === 'undefined') return;
		syncFromUrl(new URL(window.location.href));
	});

	onMount(() => {
		bestScores = readBestScores();

		function onStorage(event: StorageEvent) {
			if (
				event.key === null ||
				event.key === SCORE_STORAGE_KEY ||
				event.key === LEGACY_SNAKE_KEY
			) {
				bestScores = readBestScores();
			}
		}

		function handlePageClick(event: MouseEvent) {
			const target = event.target;
			if (
				target instanceof Element &&
				target.closest(
					'a, button, input, textarea, select, [contenteditable="true"], [role="button"], [role="tab"], .terminal-topbar, .terminal-rail'
				)
			) {
				return;
			}
			if (window.getSelection()?.toString()) return;
			focusActiveGame();
		}

		window.addEventListener('storage', onStorage);
		document.addEventListener('click', handlePageClick);
		return () => {
			window.removeEventListener('storage', onStorage);
			document.removeEventListener('click', handlePageClick);
		};
	});

	function focusActiveGame() {
		shellEl?.querySelector<HTMLElement>('.arcade-game[tabindex="0"]')?.focus({ preventScroll: true });
	}

	function updateBest(game: ArcadeGameId, value: number) {
		if (value <= bestScores[game]) return;
		bestScores = recordBestScore(game, value, bestScores);
	}

	function selectGame(game: ArcadeGameId, focusGame = false) {
		selected = game;
		if (focusGame) void tick().then(() => focusActiveGame());
		if (typeof window === 'undefined') return;
		const nextUrl = new URL(window.location.href);
		if (game === DEFAULT_ARCADE_GAME) {
			if (!nextUrl.searchParams.has('game')) return;
			nextUrl.searchParams.delete('game');
		} else {
			if (nextUrl.searchParams.get('game') === game) return;
			nextUrl.searchParams.set('game', game);
		}
		void goto(nextUrl, { state: page.state, shallow: true, replace: true }).catch(() => {});
	}
</script>

<div class="arcade-shell" bind:this={shellEl}>
	<header class="arcade-toolbar">
		<span class="arcade-toolbar-label">
			<span class="term-prompt" aria-hidden="true">$</span> games
		</span>
		<nav class="arcade-tabs" aria-label="Choose a game">
			{#each ARCADE_GAMES as game, index (game.id)}
				<button
					type="button"
					class="arcade-tab"
					aria-current={selected === game.id ? 'true' : undefined}
					onclick={(event) => selectGame(game.id, event.detail > 0)}
				>
					<span class="arcade-tab-index">{String(index + 1).padStart(2, '0')}</span>
					<span class="arcade-tab-name">{game.title}</span>
				</button>
			{/each}
		</nav>
	</header>

	{#key selected}
		<div class="arcade-game-panel">
			<header class="arcade-game-header">
				<div class="arcade-game-heading">
					<h2 id="arcade-game-title">{activeGame.title}</h2>
					<span class="arcade-game-controls">{activeGame.controls}</span>
				</div>
				<p>{activeGame.description}</p>
			</header>

			{#if selected === 'snake'}
				<SnakeGame
					best={bestScores.snake}
					onBest={(value) => updateBest('snake', value)}
				/>
			{:else if selected === '2048'}
				<Game2048
					best={bestScores['2048']}
					onBest={(value) => updateBest('2048', value)}
				/>
			{:else}
				<BreakoutGame
					best={bestScores.breakout}
					onBest={(value) => updateBest('breakout', value)}
				/>
			{/if}
		</div>
	{/key}
</div>

<style>
	.arcade-shell {
		width: 100%;
	}

	.arcade-toolbar {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		gap: 1.25rem;
		padding-bottom: 0.35rem;
		margin-bottom: 1rem;
		border-bottom: 1px solid var(--border);
	}

	.arcade-toolbar-label {
		color: var(--term-green);
		font-family: var(--font-mono);
		font-size: 0.76rem;
		white-space: nowrap;
	}

	.arcade-tabs {
		display: flex;
		gap: 0.25rem;
	}

	.arcade-tab {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.4rem 0.55rem;
		border: 0;
		border-bottom: 2px solid transparent;
		background: transparent;
		color: var(--muted);
		font: inherit;
		font-family: var(--font-mono);
		font-size: 0.78rem;
		font-weight: 600;
		line-height: 1.3;
		white-space: nowrap;
		cursor: pointer;
		transition:
			border-color 0.15s ease,
			color 0.15s ease;
	}

	.arcade-tab:hover {
		color: var(--fg);
	}

	.arcade-tab[aria-current='true'] {
		border-bottom-color: var(--term-green);
		color: var(--fg);
	}

	.arcade-tab:focus-visible {
		outline: 2px solid var(--term-green);
		outline-offset: 2px;
	}

	.arcade-tab-index {
		color: var(--term-green);
		font-size: 0.66rem;
		font-weight: 400;
	}

	.arcade-game-panel {
		animation: game-panel-in 140ms ease-out both;
	}

	@keyframes game-panel-in {
		from {
			opacity: 0;
			transform: translateY(4px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	.arcade-game-header {
		max-width: 520px;
		margin: 0 auto 0.85rem;
	}

	.arcade-game-heading {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.25rem 0.75rem;
	}

	.arcade-game-header h2 {
		margin: 0;
		font-family: var(--font-mono);
		font-size: 1.02rem;
		letter-spacing: -0.01em;
	}

	.arcade-game-controls {
		color: var(--muted);
		font-family: var(--font-mono);
		font-size: 0.68rem;
	}

	.arcade-game-header p {
		margin: 0.25rem 0 0;
		color: var(--muted);
		font-size: 0.84rem;
		line-height: 1.45;
	}

	@media (max-width: 720px) {
		.arcade-toolbar {
			gap: 0.6rem;
			padding-bottom: 0.2rem;
			margin-bottom: 0.85rem;
		}

		.arcade-toolbar-label {
			display: none;
		}

		.arcade-tabs {
			width: 100%;
			gap: 0.2rem;
		}

		.arcade-tab {
			flex: 1;
			justify-content: center;
			padding: 0.4rem 0.35rem;
			font-size: 0.75rem;
		}
	}

	@media (max-width: 380px) {
		.arcade-tab {
			padding: 0.4rem 0.25rem;
			font-size: 0.72rem;
		}

		.arcade-tab-index {
			display: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.arcade-tab {
			transition: none;
		}

		.arcade-game-panel {
			animation: none;
		}
	}
</style>
