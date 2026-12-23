<script lang="ts">
	import { onMount } from 'svelte';
	import ArcadeControls from './ArcadeControls.svelte';

	const SIZE = 4;
	const CELL_COUNT = SIZE * SIZE;
	const EMPTY_CELLS = Array.from({ length: CELL_COUNT }, (_, index) => index);
	const SWIPE_THRESHOLD = 24;
	const SLIDE_MS = 120;

	type Direction = 'up' | 'down' | 'left' | 'right';
	type Status = 'idle' | 'playing' | 'over' | 'won';

	type Tile = {
		id: number;
		value: number;
		row: number;
		col: number;
		leaving: boolean;
	};

	type PendingMerge = {
		survivorId: number;
		absorbedId: number;
		value: number;
	};

	type PendingMove = {
		merges: PendingMerge[];
		gained: number;
		reachedWin: boolean;
	};

	const TILE_COLORS: Record<number, { background: string; color: string; boxShadow?: string }> = {
		2: { background: 'rgba(255, 255, 255, 0.07)', color: '#eceae5' },
		4: { background: 'rgba(151, 219, 174, 0.14)', color: '#d8f3e1' },
		8: { background: 'rgba(151, 219, 174, 0.24)', color: '#e8f8ee' },
		16: { background: 'rgba(224, 139, 99, 0.28)', color: '#f7e8df' },
		32: { background: 'rgba(224, 139, 99, 0.44)', color: '#fff4ec' },
		64: { background: '#e08b63', color: '#141210' },
		128: { background: '#97dbae', color: '#141210' },
		256: { background: '#b4e7c5', color: '#141210' },
		512: { background: '#cdf1d9', color: '#141210' },
		1024: { background: '#e5f8ec', color: '#141210' },
		2048: {
			background: '#f3f1eb',
			color: '#0e0d0c',
			boxShadow: '0 0 18px rgba(243, 241, 235, 0.32)'
		}
	};

	let { best, onBest }: { best: number; onBest: (value: number) => void } = $props();

	let tiles = $state<Tile[]>([]);
	let score = $state(0);
	let gameEl: HTMLDivElement | undefined = $state();
	let status = $state<Status>('idle');
	let wonBefore = $state(false);
	let bestAtStart = $state(0);
	let pointerStart: { x: number; y: number } | null = null;

	let nextTileId = 0;
	let animating = false;
	let animationTimer: ReturnType<typeof setTimeout> | undefined;
	let queuedDirection: Direction | null = null;
	let queuedFrame = 0;

	let primaryLabel = $derived(
		status === 'playing'
			? 'New game'
			: status === 'won'
				? 'Keep going'
				: status === 'over'
					? 'Play again'
					: 'Start game'
	);

	function createTile(value: number, row: number, col: number): Tile {
		nextTileId += 1;
		return { id: nextTileId, value, row, col, leaving: false };
	}

	function createSpawnTile(current: Tile[]): Tile | null {
		const occupied = new Set(current.map((tile) => `${tile.row},${tile.col}`));
		const free: Array<{ row: number; col: number }> = [];
		for (let row = 0; row < SIZE; row += 1) {
			for (let col = 0; col < SIZE; col += 1) {
				if (!occupied.has(`${row},${col}`)) free.push({ row, col });
			}
		}
		if (free.length === 0) return null;

		const slot = free[Math.floor(Math.random() * free.length)];
		return createTile(Math.random() < 0.9 ? 2 : 4, slot.row, slot.col);
	}

	function clearPending() {
		if (animationTimer !== undefined) {
			clearTimeout(animationTimer);
			animationTimer = undefined;
		}
		cancelAnimationFrame(queuedFrame);
		queuedFrame = 0;
		animating = false;
		queuedDirection = null;
	}

	function startGame() {
		gameEl?.focus({ preventScroll: true });
		clearPending();
		const initial: Tile[] = [];
		const first = createSpawnTile(initial);
		if (first) initial.push(first);
		const second = createSpawnTile(initial);
		if (second) initial.push(second);

		tiles = initial;
		score = 0;
		wonBefore = false;
		bestAtStart = best;
		status = 'playing';
	}

	function hasMovesFromTiles(current: Tile[]): boolean {
		if (current.length < CELL_COUNT) return true;
		const grid = Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(0));
		for (const tile of current) grid[tile.row][tile.col] = tile.value;
		for (let row = 0; row < SIZE; row += 1) {
			for (let col = 0; col < SIZE; col += 1) {
				const value = grid[row][col];
				if (col + 1 < SIZE && value === grid[row][col + 1]) return true;
				if (row + 1 < SIZE && value === grid[row + 1][col]) return true;
			}
		}
		return false;
	}

	function finishMove(pending: PendingMove) {
		animationTimer = undefined;
		const mergesById = new Map(pending.merges.map((merge) => [merge.survivorId, merge.value]));
		const settled = tiles
			.filter((tile) => !tile.leaving)
			.map((tile) => {
				const mergedValue = mergesById.get(tile.id);
				return {
					...tile,
					value: mergedValue ?? tile.value,
					leaving: false
				};
			});

		const spawn = createSpawnTile(settled);
		if (spawn) settled.push(spawn);
		tiles = settled;

		if (pending.gained > 0) {
			score += pending.gained;
			if (score > best) onBest(score);
		}

		animating = false;

		if (pending.reachedWin && !wonBefore) {
			wonBefore = true;
			status = 'won';
			queuedDirection = null;
			return;
		}

		if (status === 'playing' && !hasMovesFromTiles(settled)) {
			status = 'over';
			queuedDirection = null;
			return;
		}

		if (queuedDirection && status === 'playing') {
			const nextDirection = queuedDirection;
			queuedDirection = null;
			queuedFrame = requestAnimationFrame(() => {
				queuedFrame = 0;
				if (status === 'playing' && !animating) move(nextDirection);
			});
		}
	}

	function move(direction: Direction) {
		if (status !== 'playing') return;
		if (animating) {
			queuedDirection = direction;
			return;
		}

		const horizontal = direction === 'left' || direction === 'right';
		const forward = direction === 'left' || direction === 'up';
		const nextTiles = tiles
			.filter((tile) => !tile.leaving)
			.map((tile) => ({ ...tile, leaving: false }));
		const merges: PendingMerge[] = [];
		let gained = 0;
		let moved = false;
		let reachedWin = false;

		for (let lineIndex = 0; lineIndex < SIZE; lineIndex += 1) {
			const lineTiles = nextTiles.filter((tile) =>
				horizontal ? tile.row === lineIndex : tile.col === lineIndex
			);
			lineTiles.sort((a, b) => {
				const aPos = horizontal ? a.col : a.row;
				const bPos = horizontal ? b.col : b.row;
				return forward ? aPos - bPos : bPos - aPos;
			});

			let outputIndex = 0;
			for (let index = 0; index < lineTiles.length; index += 1) {
				const current = lineTiles[index];
				const next = lineTiles[index + 1];
				const targetLine = forward ? outputIndex : SIZE - 1 - outputIndex;
				const targetRow = horizontal ? current.row : targetLine;
				const targetCol = horizontal ? targetLine : current.col;

				if (next && next.value === current.value) {
					current.row = targetRow;
					current.col = targetCol;
					next.row = targetRow;
					next.col = targetCol;
					next.leaving = true;
					merges.push({
						survivorId: current.id,
						absorbedId: next.id,
						value: current.value * 2
					});
					gained += current.value * 2;
					if (!wonBefore && current.value * 2 >= 2048) reachedWin = true;
					moved = true;
					index += 1;
				} else {
					if (current.row !== targetRow || current.col !== targetCol) moved = true;
					current.row = targetRow;
					current.col = targetCol;
				}
				outputIndex += 1;
			}
		}

		if (!moved) return;

		tiles = nextTiles;
		animating = true;
		animationTimer = setTimeout(
			() => finishMove({ merges, gained, reachedWin }),
			SLIDE_MS
		);
	}

	function primaryAction() {
		gameEl?.focus({ preventScroll: true });
		if (status === 'playing') {
			startGame();
		} else if (status === 'won') {
			status = hasMovesFromTiles(tiles) ? 'playing' : 'over';
		} else {
			startGame();
		}
	}

	function tileStyle(value: number): string {
		const colors = TILE_COLORS[value] ?? { background: '#f3f1eb', color: '#0e0d0c' };
		const shadow = colors.boxShadow ? ` box-shadow: ${colors.boxShadow};` : '';
		return `background: ${colors.background}; color: ${colors.color};${shadow}`;
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.metaKey || event.ctrlKey || event.altKey) return;

		const target = event.target;
		if (
			target instanceof HTMLElement &&
			target.closest('button, a, input, textarea, select, [contenteditable="true"]')
		) {
			return;
		}

		const directions: Record<string, Direction> = {
			arrowup: 'up',
			w: 'up',
			arrowdown: 'down',
			s: 'down',
			arrowleft: 'left',
			a: 'left',
			arrowright: 'right',
			d: 'right'
		};

		const direction = directions[event.key.toLowerCase()];
		if (!direction || status !== 'playing') return;
		event.preventDefault();
		if (!event.repeat) move(direction);
	}

	function handlePointerDown(event: PointerEvent) {
		gameEl?.focus({ preventScroll: true });
		if (status !== 'playing') return;
		pointerStart = { x: event.clientX, y: event.clientY };
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}

	function handlePointerUp(event: PointerEvent) {
		if (!pointerStart || status !== 'playing') {
			pointerStart = null;
			return;
		}

		const dx = event.clientX - pointerStart.x;
		const dy = event.clientY - pointerStart.y;
		pointerStart = null;

		if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD) return;
		if (Math.abs(dx) > Math.abs(dy)) {
			move(dx > 0 ? 'right' : 'left');
		} else {
			move(dy > 0 ? 'down' : 'up');
		}
	}

	onMount(() => {
		return () => {
			if (animationTimer !== undefined) clearTimeout(animationTimer);
			cancelAnimationFrame(queuedFrame);
		};
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
	class="arcade-game"
	role="application"
	aria-label="2048 game"
	tabindex="0"
	bind:this={gameEl}
	onkeydown={handleKeydown}
>
	<div class="arcade-game-top">
		<div class="arcade-scores">
			<div class="arcade-score">
				<span>Score</span>
				<strong>{score}</strong>
			</div>
			<div class="arcade-score">
				<span>Best</span>
				<strong>{best}</strong>
			</div>
		</div>

		<div class="arcade-actions">
			<button type="button" class="arcade-btn btn primary" onclick={primaryAction}>
				{primaryLabel}
			</button>
			{#if status === 'won'}
				<button type="button" class="arcade-btn btn" onclick={startGame}>New game</button>
			{/if}
		</div>
	</div>

	<div
		class="arcade-stage game-2048-stage"
		role="group"
		aria-label="2048 board"
		onpointerdown={handlePointerDown}
		onpointerup={handlePointerUp}
		onpointercancel={() => (pointerStart = null)}
	>
		<div class="game-2048-board">
			<div class="game-2048-grid" aria-hidden="true">
				{#each EMPTY_CELLS as index (index)}
					<div class="game-2048-cell"></div>
				{/each}
			</div>

			<div class="game-2048-tile-layer">
				{#each tiles as tile (tile.id)}
					<div
						class="game-2048-tile"
						class:leaving={tile.leaving}
						style={`transform: translate(${tile.col * 100}%, ${tile.row * 100}%);`}
					>
						{#key tile.value}
							<div class="game-2048-tile-face" style={tileStyle(tile.value)}>
								{tile.value}
							</div>
						{/key}
					</div>
				{/each}
			</div>
		</div>

		{#if status !== 'playing'}
			<div class="arcade-overlay" aria-live="polite">
				{#if status === 'idle'}
					<strong>2048</strong>
					<span>Merge matching tiles to reach 2048.</span>
				{:else if status === 'won'}
					<strong>2048!</strong>
					<span>You reached 2048. Keep going for a higher score or start a new game.</span>
				{:else}
					<strong>Game over</strong>
					<span>
						Score: {score}
						{#if score > bestAtStart}
							· New best!
						{:else}
							· Best: {best}
						{/if}
					</span>
				{/if}
			</div>
		{/if}
	</div>

	<ArcadeControls
		hint="Arrow keys, WASD, or swipe on the board"
		disabled={status !== 'playing'}
		onPress={(direction) => {
			move(direction);
			gameEl?.focus({ preventScroll: true });
		}}
	/>
</div>

<style>
	.game-2048-stage {
		--board-pad: 0.55rem;
		--board-gap: 0.55rem;
		touch-action: none;
		user-select: none;
	}

	.game-2048-board {
		position: absolute;
		inset: 0;
	}

	.game-2048-grid {
		position: absolute;
		inset: var(--board-pad);
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		grid-template-rows: repeat(4, minmax(0, 1fr));
		gap: var(--board-gap);
	}

	.game-2048-cell {
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.045);
	}

	.game-2048-tile-layer {
		position: absolute;
		inset: calc(var(--board-pad) - var(--board-gap) / 2);
	}

	.game-2048-tile {
		position: absolute;
		top: 0;
		left: 0;
		width: 25%;
		height: 25%;
		padding: calc(var(--board-gap) / 2);
		z-index: 2;
		transition: transform 120ms ease-out;
		will-change: transform;
	}

	.game-2048-tile.leaving {
		z-index: 1;
	}

	.game-2048-tile-face {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 8px;
		color: var(--fg);
		font-family: var(--font-mono);
		font-size: clamp(0.95rem, 6.8vw, 1.75rem);
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		animation: tile-pop 140ms ease-out;
	}

	@keyframes tile-pop {
		from {
			transform: scale(0.55);
			opacity: 0;
		}
		to {
			transform: scale(1);
			opacity: 1;
		}
	}

	@media (max-width: 480px) {
		.game-2048-stage {
			--board-pad: 0.35rem;
			--board-gap: 0.35rem;
		}

		.game-2048-cell,
		.game-2048-tile-face {
			border-radius: 6px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.game-2048-tile {
			transition: none;
		}

		.game-2048-tile-face {
			animation: none;
		}
	}
</style>
