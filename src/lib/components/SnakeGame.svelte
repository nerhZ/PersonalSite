<script lang="ts">
	import { onMount } from 'svelte';

	const GRID = 20;
	const CELL = 40;
	const SIZE = GRID * CELL;
	const STORAGE_KEY = 'lymbery-snake-best';

	type Point = { x: number; y: number };
	type Direction = 'up' | 'down' | 'left' | 'right';
	type Status = 'idle' | 'playing' | 'paused' | 'over';

	const DIRECTIONS: Record<Direction, Point> = {
		up: { x: 0, y: -1 },
		down: { x: 0, y: 1 },
		left: { x: -1, y: 0 },
		right: { x: 1, y: 0 }
	};

	const OPPOSITE: Record<Direction, Direction> = {
		up: 'down',
		down: 'up',
		left: 'right',
		right: 'left'
	};

	let canvas: HTMLCanvasElement | undefined = $state();
	let status = $state<Status>('idle');
	let snake = $state<Point[]>(createSnake());
	let food = $state<Point>({ x: 14, y: 10 });
	let score = $state(0);
	let highScore = $state(0);
	let direction: Direction = 'right';
	let inputQueue: Direction[] = [];
	let bestAtStart = $state(0);
	let raf = 0;
	let lastTime = 0;
	let accumulator = 0;

	let primaryLabel = $derived(
		status === 'playing'
			? 'Pause'
			: status === 'paused'
				? 'Resume'
				: status === 'over'
					? 'Play again'
					: 'Start game'
	);

	function createSnake(): Point[] {
		return [
			{ x: 8, y: 10 },
			{ x: 7, y: 10 },
			{ x: 6, y: 10 }
		];
	}

	function randomFood(current: Point[]): Point {
		const occupied = new Set(current.map((segment) => `${segment.x},${segment.y}`));
		const free: Point[] = [];

		for (let y = 0; y < GRID; y += 1) {
			for (let x = 0; x < GRID; x += 1) {
				if (!occupied.has(`${x},${y}`)) free.push({ x, y });
			}
		}

		return free[Math.floor(Math.random() * free.length)] ?? { x: 0, y: 0 };
	}

	function roundRect(
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		width: number,
		height: number,
		radius: number
	) {
		ctx.beginPath();
		ctx.moveTo(x + radius, y);
		ctx.arcTo(x + width, y, x + width, y + height, radius);
		ctx.arcTo(x + width, y + height, x, y + height, radius);
		ctx.arcTo(x, y + height, x, y, radius);
		ctx.arcTo(x, y, x + width, y, radius);
		ctx.closePath();
		ctx.fill();
	}

	function draw() {
		const ctx = canvas?.getContext('2d');
		if (!ctx) return;

		ctx.fillStyle = '#10100f';
		ctx.fillRect(0, 0, SIZE, SIZE);

		ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
		ctx.lineWidth = 1;
		for (let i = 1; i < GRID; i += 1) {
			const position = i * CELL + 0.5;
			ctx.beginPath();
			ctx.moveTo(position, 0);
			ctx.lineTo(position, SIZE);
			ctx.moveTo(0, position);
			ctx.lineTo(SIZE, position);
			ctx.stroke();
		}

		ctx.fillStyle = '#e08b63';
		ctx.beginPath();
		ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.3, 0, Math.PI * 2);
		ctx.fill();

		snake.forEach((segment, index) => {
			ctx.fillStyle = index === 0 ? '#c7f0d4' : '#97dbae';
			const padding = 3;
			roundRect(
				ctx,
				segment.x * CELL + padding,
				segment.y * CELL + padding,
				CELL - padding * 2,
				CELL - padding * 2,
				7
			);
		});
	}

	function saveHighScore(value: number) {
		try {
			localStorage.setItem(STORAGE_KEY, String(value));
		} catch {
			// Ignore storage errors (private browsing / disabled storage).
		}
	}

	function endGame() {
		if (status !== 'playing') return;
		status = 'over';
	}

	function step() {
		if (inputQueue.length > 0) {
			const next = inputQueue.shift()!;
			if (OPPOSITE[next] !== direction) direction = next;
		}

		const head = snake[0];
		const delta = DIRECTIONS[direction];
		const newHead = { x: head.x + delta.x, y: head.y + delta.y };

		if (newHead.x < 0 || newHead.x >= GRID || newHead.y < 0 || newHead.y >= GRID) {
			endGame();
			return;
		}

		const eating = newHead.x === food.x && newHead.y === food.y;
		const body = eating ? snake : snake.slice(0, -1);
		if (body.some((segment) => segment.x === newHead.x && segment.y === newHead.y)) {
			endGame();
			return;
		}

		const nextSnake = [newHead, ...snake];
		if (!eating) nextSnake.pop();
		snake = nextSnake;

		if (eating) {
			score += 1;
			if (score > highScore) {
				highScore = score;
				saveHighScore(highScore);
			}
			food = randomFood(nextSnake);
		}
	}

	function loop(time: number) {
		if (status === 'playing') {
			if (!lastTime) lastTime = time;
			accumulator += time - lastTime;
			lastTime = time;

			const stepDuration = Math.max(70, 140 - Math.floor(score / 5) * 8);
			while (accumulator >= stepDuration && status === 'playing') {
				accumulator -= stepDuration;
				step();
			}
			draw();
		} else {
			lastTime = time;
		}

		raf = requestAnimationFrame(loop);
	}

	function startGame() {
		const initialSnake = createSnake();
		snake = initialSnake;
		food = randomFood(initialSnake);
		score = 0;
		direction = 'right';
		inputQueue = [];
		bestAtStart = highScore;
		accumulator = 0;
		lastTime = 0;
		status = 'playing';
	}

	function primaryAction() {
		if (status === 'playing') {
			status = 'paused';
		} else if (status === 'paused') {
			status = 'playing';
			lastTime = 0;
		} else {
			startGame();
		}
	}

	function queueDirection(next: Direction) {
		if (status !== 'playing') return;
		const last = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : direction;
		if (next === last || OPPOSITE[next] === last) return;
		if (inputQueue.length < 2) inputQueue.push(next);
	}

	function handleKeydown(event: KeyboardEvent) {
		const keyDirections: Record<string, Direction> = {
			arrowup: 'up',
			w: 'up',
			arrowdown: 'down',
			s: 'down',
			arrowleft: 'left',
			a: 'left',
			arrowright: 'right',
			d: 'right'
		};

		const next = keyDirections[event.key.toLowerCase()];
		if (next) {
			if (status !== 'playing') return;
			const target = event.target;
			if (target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
			event.preventDefault();
			queueDirection(next);
			return;
		}

		if (event.code === 'Space') {
			if (event.repeat) return;
			if (event.target instanceof HTMLButtonElement) return;
			event.preventDefault();
			primaryAction();
		}
	}

	onMount(() => {
		try {
			const stored = Number(localStorage.getItem(STORAGE_KEY));
			if (Number.isFinite(stored) && stored > 0) highScore = stored;
		} catch {
			// Ignore storage errors.
		}

		draw();
		raf = requestAnimationFrame(loop);

		function onVisibilityChange() {
			if (document.hidden && status === 'playing') status = 'paused';
		}

		document.addEventListener('visibilitychange', onVisibilityChange);

		return () => {
			cancelAnimationFrame(raf);
			document.removeEventListener('visibilitychange', onVisibilityChange);
		};
	});
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="arcade">
	<div class="arcade-top">
		<div class="scores">
			<div class="score-box">
				<span>Score</span>
				<strong>{score}</strong>
			</div>
			<div class="score-box">
				<span>Best</span>
				<strong>{highScore}</strong>
			</div>
		</div>

		<div class="arcade-actions">
			<button type="button" class="arcade-btn primary" onclick={primaryAction}>
				{primaryLabel}
			</button>
			{#if status !== 'idle'}
				<button type="button" class="arcade-btn" onclick={startGame}>Restart</button>
			{/if}
		</div>
	</div>

	<div class="stage">
		<canvas bind:this={canvas} width={SIZE} height={SIZE} aria-label="Snake game board"></canvas>

		{#if status !== 'playing'}
			<div class="overlay" aria-live="polite">
				{#if status === 'idle'}
					<strong>Snake</strong>
					<span>Eat the food. Avoid the walls and yourself.</span>
				{:else if status === 'paused'}
					<strong>Paused</strong>
					<span>Press Space or Resume to continue.</span>
				{:else}
					<strong>Game over</strong>
					<span>
						Score: {score}
						{#if score > bestAtStart}
							· New best!
						{:else}
							· Best: {highScore}
						{/if}
					</span>
				{/if}
			</div>
		{/if}
	</div>

	<div class="arcade-bottom">
		<p class="hint">Arrow keys or WASD · Space to pause</p>
		<div class="dpad" role="group" aria-label="Direction controls">
			<button
				type="button"
				class="dpad-btn up"
				onclick={() => queueDirection('up')}
				disabled={status !== 'playing'}
				aria-label="Move up">↑</button
			>
			<button
				type="button"
				class="dpad-btn left"
				onclick={() => queueDirection('left')}
				disabled={status !== 'playing'}
				aria-label="Move left">←</button
			>
			<button
				type="button"
				class="dpad-btn down"
				onclick={() => queueDirection('down')}
				disabled={status !== 'playing'}
				aria-label="Move down">↓</button
			>
			<button
				type="button"
				class="dpad-btn right"
				onclick={() => queueDirection('right')}
				disabled={status !== 'playing'}
				aria-label="Move right">→</button
			>
		</div>
	</div>
</div>

<style>
	.arcade {
		max-width: 460px;
		margin: 0 auto;
		padding: 1rem;
		border: 1px solid var(--border);
		border-radius: 12px;
	}

	.arcade-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.75rem 1rem;
		margin-bottom: 0.85rem;
	}

	.scores {
		display: flex;
		gap: 1.25rem;
	}

	.score-box {
		display: flex;
		flex-direction: column;
		line-height: 1.1;
	}

	.score-box span {
		color: var(--muted);
		font-size: 0.7rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.score-box strong {
		font-family: var(--font-mono);
		font-size: 1.25rem;
		font-weight: 600;
	}

	.arcade-actions {
		display: flex;
		gap: 0.5rem;
	}

	.arcade-btn {
		padding: 0.42rem 0.8rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: transparent;
		color: var(--fg);
		font: inherit;
		font-size: 0.875rem;
		cursor: pointer;
	}

	.arcade-btn:hover {
		border-color: var(--muted);
	}

	.arcade-btn.primary {
		border-color: var(--fg);
		background: var(--fg);
		color: var(--bg);
	}

	.arcade-btn.primary:hover {
		border-color: var(--accent);
		background: var(--accent);
	}

	.arcade-btn:focus-visible,
	.dpad-btn:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.stage {
		position: relative;
		aspect-ratio: 1;
		overflow: hidden;
		border: 1px solid #2c2a27;
		border-radius: 10px;
		background: #10100f;
	}

	.stage canvas {
		display: block;
		width: 100%;
		height: 100%;
	}

	.overlay {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		padding: 1.5rem;
		background: rgba(16, 16, 15, 0.72);
		color: #f1efe9;
		font-family: var(--font-mono);
		text-align: center;
	}

	.overlay strong {
		font-size: 1.5rem;
		letter-spacing: -0.02em;
	}

	.overlay span {
		max-width: 22rem;
		color: #c4bfb6;
		font-size: 0.85rem;
	}

	.arcade-bottom {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-top: 0.85rem;
	}

	.hint {
		margin: 0;
		color: var(--muted);
		font-size: 0.8125rem;
	}

	.dpad {
		display: grid;
		grid-template-columns: repeat(3, 2.3rem);
		grid-template-rows: repeat(2, 2.3rem);
		gap: 0.3rem;
		flex-shrink: 0;
	}

	.dpad-btn {
		display: grid;
		place-items: center;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: transparent;
		color: var(--fg);
		font-size: 1rem;
		cursor: pointer;
		touch-action: manipulation;
	}

	.dpad-btn:hover:not(:disabled) {
		background: var(--code-bg);
	}

	.dpad-btn:disabled {
		opacity: 0.35;
		cursor: default;
	}

	.dpad-btn.up {
		grid-column: 2;
		grid-row: 1;
	}

	.dpad-btn.left {
		grid-column: 1;
		grid-row: 2;
	}

	.dpad-btn.down {
		grid-column: 2;
		grid-row: 2;
	}

	.dpad-btn.right {
		grid-column: 3;
		grid-row: 2;
	}

	@media (max-width: 480px) {
		.arcade {
			padding: 0.8rem;
		}

		.arcade-bottom {
			flex-direction: column;
			align-items: flex-start;
		}

		.dpad {
			align-self: center;
		}
	}
</style>
