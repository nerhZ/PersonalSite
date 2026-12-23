<script lang="ts">
	import { onMount } from 'svelte';
	import type { ArcadeDirection } from '../arcade';
	import ArcadeControls from './ArcadeControls.svelte';

	const WIDTH = 480;
	const HEIGHT = 360;
	const PADDLE_WIDTH = 82;
	const PADDLE_HEIGHT = 10;
	const PADDLE_Y = HEIGHT - 34;
	const BALL_RADIUS = 6;
	const BRICK_COLS = 8;
	const BRICK_ROWS = 5;
	const BRICK_GAP = 5;
	const BRICK_SIDE = 16;
	const BRICK_TOP = 46;
	const BRICK_HEIGHT = 16;
	const BRICK_WIDTH =
		(WIDTH - BRICK_SIDE * 2 - BRICK_GAP * (BRICK_COLS - 1)) / BRICK_COLS;
	const ROW_POINTS = [50, 40, 30, 20, 10];
	const ROW_COLORS = ['#e08b63', '#97dbae', '#f3f1eb', '#97dbae', '#e08b63'];

	type Status = 'idle' | 'playing' | 'paused' | 'over' | 'won';
	type Brick = {
		x: number;
		y: number;
		width: number;
		height: number;
		active: boolean;
		points: number;
		color: string;
	};

	let { best, onBest }: { best: number; onBest: (value: number) => void } = $props();

	let canvas: HTMLCanvasElement | undefined = $state();
	let gameEl: HTMLDivElement | undefined = $state();
	let status = $state<Status>('idle');
	let score = $state(0);
	let lives = $state(3);
	let bestAtStart = $state(0);

	let bricks: Brick[] = createBricks();
	let paddleX = WIDTH / 2 - PADDLE_WIDTH / 2;
	let ball = { x: WIDTH / 2, y: PADDLE_Y - BALL_RADIUS - 2, vx: 0, vy: 0 };
	let leftPressed = false;
	let rightPressed = false;
	let raf = 0;
	let lastTime = 0;

	let primaryLabel = $derived(
		status === 'playing'
			? 'Pause'
			: status === 'paused'
				? 'Resume'
				: status === 'over' || status === 'won'
					? 'Play again'
					: 'Start game'
	);

	function createBricks(): Brick[] {
		const next: Brick[] = [];
		for (let row = 0; row < BRICK_ROWS; row += 1) {
			for (let col = 0; col < BRICK_COLS; col += 1) {
				next.push({
					x: BRICK_SIDE + col * (BRICK_WIDTH + BRICK_GAP),
					y: BRICK_TOP + row * (BRICK_HEIGHT + BRICK_GAP),
					width: BRICK_WIDTH,
					height: BRICK_HEIGHT,
					active: true,
					points: ROW_POINTS[row] ?? 10,
					color: ROW_COLORS[row] ?? '#97dbae'
				});
			}
		}
		return next;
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
		ctx.fillRect(0, 0, WIDTH, HEIGHT);

		ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
		ctx.lineWidth = 1;
		for (let y = 30; y < HEIGHT; y += 30) {
			const position = y + 0.5;
			ctx.beginPath();
			ctx.moveTo(0, position);
			ctx.lineTo(WIDTH, position);
			ctx.stroke();
		}

		for (const brick of bricks) {
			if (!brick.active) continue;
			ctx.fillStyle = brick.color;
			roundRect(ctx, brick.x, brick.y, brick.width, brick.height, 3);
		}

		ctx.fillStyle = '#eceae5';
		roundRect(ctx, paddleX, PADDLE_Y, PADDLE_WIDTH, PADDLE_HEIGHT, 5);

		ctx.fillStyle = '#e08b63';
		ctx.beginPath();
		ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
		ctx.fill();
	}

	function launchBall() {
		const speed = 240;
		const angle = Math.random() * 1.1 - 0.55;
		ball.x = paddleX + PADDLE_WIDTH / 2;
		ball.y = PADDLE_Y - BALL_RADIUS - 2;
		ball.vx = Math.sin(angle) * speed;
		ball.vy = -Math.cos(angle) * speed;
	}

	function startGame() {
		gameEl?.focus({ preventScroll: true });
		bricks = createBricks();
		paddleX = WIDTH / 2 - PADDLE_WIDTH / 2;
		score = 0;
		lives = 3;
		bestAtStart = best;
		leftPressed = false;
		rightPressed = false;
		lastTime = 0;
		launchBall();
		status = 'playing';
		draw();
	}

	function primaryAction() {
		gameEl?.focus({ preventScroll: true });
		if (status === 'playing') {
			status = 'paused';
		} else if (status === 'paused') {
			status = 'playing';
			leftPressed = false;
			rightPressed = false;
			lastTime = 0;
		} else {
			startGame();
		}
	}

	function loseLife() {
		lives -= 1;
		leftPressed = false;
		rightPressed = false;
		if (lives <= 0) {
			ball.vx = 0;
			ball.vy = 0;
			status = 'over';
			return;
		}
		paddleX = WIDTH / 2 - PADDLE_WIDTH / 2;
		launchBall();
	}

	function update(dt: number) {
		if (leftPressed) paddleX -= 360 * dt;
		if (rightPressed) paddleX += 360 * dt;
		paddleX = Math.max(0, Math.min(WIDTH - PADDLE_WIDTH, paddleX));

		ball.x += ball.vx * dt;
		ball.y += ball.vy * dt;

		if (ball.x - BALL_RADIUS < 0) {
			ball.x = BALL_RADIUS;
			ball.vx = Math.abs(ball.vx);
		} else if (ball.x + BALL_RADIUS > WIDTH) {
			ball.x = WIDTH - BALL_RADIUS;
			ball.vx = -Math.abs(ball.vx);
		}
		if (ball.y - BALL_RADIUS < 0) {
			ball.y = BALL_RADIUS;
			ball.vy = Math.abs(ball.vy);
		}

		const paddleTop = PADDLE_Y;
		if (
			ball.vy > 0 &&
			ball.y + BALL_RADIUS >= paddleTop &&
			ball.y - BALL_RADIUS <= paddleTop + PADDLE_HEIGHT &&
			ball.x + BALL_RADIUS >= paddleX &&
			ball.x - BALL_RADIUS <= paddleX + PADDLE_WIDTH
		) {
			const hit = (ball.x - (paddleX + PADDLE_WIDTH / 2)) / (PADDLE_WIDTH / 2);
			const speed = Math.hypot(ball.vx, ball.vy);
			const nextSpeed = Math.min(speed * 1.02, 440);
			const angle = Math.max(-1, Math.min(1, hit)) * (Math.PI / 3);
			ball.vx = Math.sin(angle) * nextSpeed;
			ball.vy = -Math.cos(angle) * nextSpeed;
			ball.y = paddleTop - BALL_RADIUS;
		}

		for (const brick of bricks) {
			if (!brick.active) continue;
			const nearestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.width));
			const nearestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.height));
			const dx = ball.x - nearestX;
			const dy = ball.y - nearestY;
			if (dx * dx + dy * dy > BALL_RADIUS * BALL_RADIUS) continue;

			brick.active = false;
			score += brick.points;
			if (score > best) onBest(score);

			const centerX = brick.x + brick.width / 2;
			const centerY = brick.y + brick.height / 2;
			const overlapX = BALL_RADIUS + brick.width / 2 - Math.abs(ball.x - centerX);
			const overlapY = BALL_RADIUS + brick.height / 2 - Math.abs(ball.y - centerY);
			if (overlapX < overlapY) {
				ball.vx = ball.x < centerX ? -Math.abs(ball.vx) : Math.abs(ball.vx);
				ball.x += ball.x < centerX ? -overlapX : overlapX;
			} else {
				ball.vy = ball.y < centerY ? -Math.abs(ball.vy) : Math.abs(ball.vy);
				ball.y += ball.y < centerY ? -overlapY : overlapY;
			}

			if (bricks.every((item) => !item.active)) {
				ball.vx = 0;
				ball.vy = 0;
				status = 'won';
				return;
			}
			break;
		}

		if (ball.y - BALL_RADIUS > HEIGHT) loseLife();
	}

	function loop(time: number) {
		if (status === 'playing') {
			if (!lastTime) lastTime = time;
			const dt = Math.min((time - lastTime) / 1000, 0.033);
			lastTime = time;
			update(dt);
			draw();
		} else {
			lastTime = time;
		}
		raf = requestAnimationFrame(loop);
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

		const key = event.key.toLowerCase();
		if (key === 'arrowleft' || key === 'a') {
			if (status !== 'playing') return;
			event.preventDefault();
			leftPressed = true;
			return;
		}
		if (key === 'arrowright' || key === 'd') {
			if (status !== 'playing') return;
			event.preventDefault();
			rightPressed = true;
			return;
		}

		if (event.code === 'Space') {
			if (target instanceof HTMLButtonElement) return;
			event.preventDefault();
			if (event.repeat) return;
			primaryAction();
		}
	}

	function handleKeyup(event: KeyboardEvent) {
		const key = event.key.toLowerCase();
		if (key === 'arrowleft' || key === 'a') leftPressed = false;
		if (key === 'arrowright' || key === 'd') rightPressed = false;
	}

	function handleWindowBlur() {
		leftPressed = false;
		rightPressed = false;
		if (status === 'playing') status = 'paused';
	}

	function setPaddleDirection(direction: ArcadeDirection, pressed: boolean) {
		if (pressed && status !== 'playing') return;
		if (direction === 'left') leftPressed = pressed;
		if (direction === 'right') rightPressed = pressed;
		if (pressed) gameEl?.focus({ preventScroll: true });
	}

	function movePaddleFromPointer(event: PointerEvent) {
		if (status !== 'playing') return;
		const rect = canvas?.getBoundingClientRect();
		if (!rect) return;
		const gameX = ((event.clientX - rect.left) / rect.width) * WIDTH;
		paddleX = Math.max(0, Math.min(WIDTH - PADDLE_WIDTH, gameX - PADDLE_WIDTH / 2));
	}

	function handlePointerDown(event: PointerEvent) {
		gameEl?.focus({ preventScroll: true });
		if (status !== 'playing') return;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
		movePaddleFromPointer(event);
	}

	onMount(() => {
		draw();
		raf = requestAnimationFrame(loop);

		function onVisibilityChange() {
			if (document.hidden && status === 'playing') {
				status = 'paused';
				leftPressed = false;
				rightPressed = false;
			}
		}

		document.addEventListener('visibilitychange', onVisibilityChange);

		return () => {
			cancelAnimationFrame(raf);
			document.removeEventListener('visibilitychange', onVisibilityChange);
		};
	});
</script>

<svelte:window onkeyup={handleKeyup} onblur={handleWindowBlur} />

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
	class="arcade-game"
	role="application"
	aria-label="Breakout game"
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
			<div class="arcade-score">
				<span>Lives</span>
				<strong>{lives}</strong>
			</div>
		</div>

		<div class="arcade-actions">
			<button type="button" class="arcade-btn btn primary" onclick={primaryAction}>
				{primaryLabel}
			</button>
			{#if status !== 'idle'}
				<button type="button" class="arcade-btn btn" onclick={startGame}>Restart</button>
			{/if}
		</div>
	</div>

	<div
		class="arcade-stage wide"
		role="group"
		aria-label="Breakout board"
		onpointerdown={handlePointerDown}
		onpointermove={movePaddleFromPointer}
	>
		<canvas
			class="arcade-canvas"
			bind:this={canvas}
			width={WIDTH}
			height={HEIGHT}
			aria-label="Breakout game board"
		></canvas>

		{#if status !== 'playing'}
			<div class="arcade-overlay" aria-live="polite">
				{#if status === 'idle'}
					<strong>Breakout</strong>
					<span>Clear the bricks without dropping the ball.</span>
				{:else if status === 'paused'}
					<strong>Paused</strong>
					<span>Press Space or Resume to continue.</span>
				{:else if status === 'won'}
					<strong>Board clear!</strong>
					<span>
						Score: {score}
						{#if score > bestAtStart}
							· New best!
						{:else}
							· Best: {best}
						{/if}
					</span>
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
		hint="Mouse, touch, or ← → / A D · Space to pause"
		directions={['left', 'right']}
		disabled={status !== 'playing'}
		hold
		onPress={(direction) => setPaddleDirection(direction, true)}
		onRelease={(direction) => setPaddleDirection(direction, false)}
	/>
</div>
