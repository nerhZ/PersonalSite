<script lang="ts">
	import { onMount } from 'svelte';

	const GRID = 20;
	const CELL = 40;
	const SIZE = GRID * CELL;

	type Point = { x: number; y: number };
	type Direction = 'up' | 'down' | 'left' | 'right';
	type Status = 'idle' | 'playing' | 'paused' | 'over';

	let { best, onBest }: { best: number; onBest: (value: number) => void } = $props();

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
	let gameEl: HTMLDivElement | undefined = $state();
	let status = $state<Status>('idle');
	let snake = $state<Point[]>(createSnake());
	let food = $state<Point>({ x: 14, y: 10 });
	let score = $state(0);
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
			if (score > best) onBest(score);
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
		gameEl?.focus({ preventScroll: true });
		const initialSnake = createSnake();
		snake = initialSnake;
		food = randomFood(initialSnake);
		score = 0;
		direction = 'right';
		inputQueue = [];
		bestAtStart = best;
		accumulator = 0;
		lastTime = 0;
		status = 'playing';
	}

	function primaryAction() {
		gameEl?.focus({ preventScroll: true });
		if (status === 'playing') {
			status = 'paused';
		} else if (status === 'paused') {
			status = 'playing';
			lastTime = 0;
		} else {
			startGame();
		}
	}

	function handleGamePointerDown(event: PointerEvent) {
		const target = event.target;
		if (target instanceof Element && target.closest('button, a, input, select, textarea')) return;
		gameEl?.focus({ preventScroll: true });
	}

	function queueDirection(next: Direction) {
		if (status !== 'playing') return;
		const last = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : direction;
		if (next === last || OPPOSITE[next] === last) return;
		if (inputQueue.length < 2) inputQueue.push(next);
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
			event.preventDefault();
			queueDirection(next);
			return;
		}

		if (event.code === 'Space') {
			if (target instanceof HTMLButtonElement) return;
			event.preventDefault();
			if (event.repeat) return;
			primaryAction();
		}
	}

	onMount(() => {
		draw();
		raf = requestAnimationFrame(loop);

		function onVisibilityChange() {
			if (document.hidden && status === 'playing') status = 'paused';
		}

		function onWindowBlur() {
			if (status === 'playing') status = 'paused';
		}

		document.addEventListener('visibilitychange', onVisibilityChange);
		window.addEventListener('blur', onWindowBlur);

		return () => {
			cancelAnimationFrame(raf);
			document.removeEventListener('visibilitychange', onVisibilityChange);
			window.removeEventListener('blur', onWindowBlur);
		};
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
	class="arcade-game"
	role="application"
	aria-label="Snake game"
	tabindex="0"
	bind:this={gameEl}
	onkeydown={handleKeydown}
	onpointerdown={handleGamePointerDown}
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
			<button type="button" class="arcade-btn primary" onclick={primaryAction}>
				{primaryLabel}
			</button>
			{#if status !== 'idle'}
				<button type="button" class="arcade-btn" onclick={startGame}>Restart</button>
			{/if}
		</div>
	</div>

	<div class="arcade-stage">
		<canvas
			class="arcade-canvas"
			bind:this={canvas}
			width={SIZE}
			height={SIZE}
			aria-label="Snake game board"
		></canvas>

		{#if status !== 'playing'}
			<div class="arcade-overlay" aria-live="polite">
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
							· Best: {best}
						{/if}
					</span>
				{/if}
			</div>
		{/if}
	</div>

	<div class="arcade-game-bottom">
		<p class="arcade-hint">Arrow keys or WASD · Space to pause</p>
		<div class="arcade-dpad" role="group" aria-label="Direction controls">
			<button
				type="button"
				class="arcade-dpad-btn up"
				onclick={() => {
					queueDirection('up');
					gameEl?.focus({ preventScroll: true });
				}}
				disabled={status !== 'playing'}
				aria-label="Move up">↑</button
			>
			<button
				type="button"
				class="arcade-dpad-btn left"
				onclick={() => {
					queueDirection('left');
					gameEl?.focus({ preventScroll: true });
				}}
				disabled={status !== 'playing'}
				aria-label="Move left">←</button
			>
			<button
				type="button"
				class="arcade-dpad-btn down"
				onclick={() => {
					queueDirection('down');
					gameEl?.focus({ preventScroll: true });
				}}
				disabled={status !== 'playing'}
				aria-label="Move down">↓</button
			>
			<button
				type="button"
				class="arcade-dpad-btn right"
				onclick={() => {
					queueDirection('right');
					gameEl?.focus({ preventScroll: true });
				}}
				disabled={status !== 'playing'}
				aria-label="Move right">→</button
			>
		</div>
	</div>
</div>
