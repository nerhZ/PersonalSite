<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		label,
		placement = 'top',
		align = 'center',
		className = '',
		ariaLabel,
		interactive = false,
		children
	}: {
		label: string;
		placement?: 'top' | 'bottom';
		align?: 'start' | 'center' | 'end';
		className?: string;
		ariaLabel?: string;
		interactive?: boolean;
		children?: Snippet;
	} = $props();

	let pinned = $state(false);
	let wrapEl: HTMLSpanElement | undefined = $state();
	const bubbleId = $props.id();

	function open() {
		if (!interactive) return;
		pinned = true;
	}

	function close() {
		if (!pinned) return;
		pinned = false;
		if (interactive && wrapEl && document.activeElement === wrapEl) {
			wrapEl.blur();
		}
	}

	function handleClick(event: MouseEvent) {
		if (!interactive) return;
		event.stopPropagation();
		open();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (!interactive) return;
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			open();
		} else if (event.key === 'Escape') {
			close();
		}
	}
</script>

<svelte:window onclick={close} />

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<span
	class="popover-wrap {className}"
	class:pinned
	data-placement={placement}
	data-align={align}
	aria-label={ariaLabel}
	role={interactive ? 'button' : undefined}
	tabindex={interactive ? 0 : undefined}
	aria-describedby={interactive ? bubbleId : undefined}
	bind:this={wrapEl}
	onclick={handleClick}
	onkeydown={handleKeydown}
	onfocusout={close}
>
	{@render children?.()}
	<span
		class="popover-bubble"
		id={bubbleId}
		role="tooltip"
		aria-hidden={interactive ? undefined : 'true'}>{label}</span
	>
</span>

<style>
	.popover-wrap {
		position: relative;
		display: inline-flex;
		align-items: center;
	}

	.popover-bubble {
		position: absolute;
		z-index: 10;
		bottom: calc(100% + 0.5rem);
		padding: 0.38rem 0.55rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--pre-bg);
		box-shadow: 0 10px 24px rgba(0, 0, 0, 0.42);
		color: var(--fg);
		font-family: var(--font-mono);
		font-size: 0.68rem;
		font-weight: 400;
		line-height: 1.4;
		white-space: nowrap;
		opacity: 0;
		transform: translate(var(--popover-x, 0), 3px);
		pointer-events: none;
		transition:
			opacity 120ms ease,
			transform 120ms ease;
	}

	.popover-wrap[data-placement='bottom'] .popover-bubble {
		top: calc(100% + 0.5rem);
		bottom: auto;
		transform: translate(var(--popover-x, 0), -3px);
	}

	.popover-wrap[data-align='center'] .popover-bubble {
		left: 50%;
		--popover-x: -50%;
	}

	.popover-wrap[data-align='start'] .popover-bubble {
		left: 0;
	}

	.popover-wrap[data-align='end'] .popover-bubble {
		right: 0;
	}

	.popover-wrap:hover .popover-bubble,
	.popover-wrap:focus-within .popover-bubble,
	.popover-wrap.pinned .popover-bubble {
		opacity: 1;
		transform: translate(var(--popover-x, 0), 0);
	}

	@media (prefers-reduced-motion: reduce) {
		.popover-bubble {
			transition: none;
		}
	}
</style>
