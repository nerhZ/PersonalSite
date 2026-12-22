<script lang="ts">
	import type { ArcadeDirection } from '../arcade';

	const ARROWS: Record<ArcadeDirection, string> = {
		up: '↑',
		down: '↓',
		left: '←',
		right: '→'
	};

	const LABELS: Record<ArcadeDirection, string> = {
		up: 'Move up',
		down: 'Move down',
		left: 'Move left',
		right: 'Move right'
	};

	let {
		hint,
		directions = ['up', 'left', 'down', 'right'],
		disabled = false,
		hold = false,
		onPress,
		onRelease
	}: {
		hint: string;
		directions?: ArcadeDirection[];
		disabled?: boolean;
		hold?: boolean;
		onPress: (direction: ArcadeDirection) => void;
		onRelease?: (direction: ArcadeDirection) => void;
	} = $props();

	function handlePointerDown(event: PointerEvent, direction: ArcadeDirection) {
		if (!hold || disabled) return;
		(event.currentTarget as HTMLButtonElement).setPointerCapture?.(event.pointerId);
		onPress(direction);
	}

	function handlePointerRelease(direction: ArcadeDirection) {
		if (!hold || disabled) return;
		onRelease?.(direction);
	}

	function handleKeyDown(event: KeyboardEvent, direction: ArcadeDirection) {
		if (!hold || disabled) return;
		if (event.key !== ' ' && event.key !== 'Enter') return;
		event.preventDefault();
		if (!event.repeat) onPress(direction);
	}

	function handleKeyUp(event: KeyboardEvent, direction: ArcadeDirection) {
		if (!hold || disabled) return;
		if (event.key !== ' ' && event.key !== 'Enter') return;
		event.preventDefault();
		onRelease?.(direction);
	}
</script>

<div class="arcade-game-bottom">
	<p class="arcade-hint">{hint}</p>
	<div
		class="arcade-dpad"
		class:two-way={directions.length === 2}
		role="group"
		aria-label="Direction controls"
	>
		{#each directions as direction (direction)}
			<button
				type="button"
				class={`arcade-dpad-btn ${direction}`}
				class:hold
				disabled={disabled}
				aria-label={LABELS[direction]}
				onclick={hold ? undefined : () => onPress(direction)}
				onpointerdown={(event) => handlePointerDown(event, direction)}
				onpointerup={() => handlePointerRelease(direction)}
				onpointercancel={() => handlePointerRelease(direction)}
				onlostpointercapture={() => handlePointerRelease(direction)}
				onkeydown={(event) => handleKeyDown(event, direction)}
				onkeyup={(event) => handleKeyUp(event, direction)}
				onblur={() => {
					if (hold) onRelease?.(direction);
				}}
			>
				{ARROWS[direction]}
			</button>
		{/each}
	</div>
</div>
