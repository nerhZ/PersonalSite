<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		label,
		placement = 'top',
		align = 'center',
		className = '',
		ariaLabel,
		children
	}: {
		label: string;
		placement?: 'top' | 'bottom';
		align?: 'start' | 'center' | 'end';
		className?: string;
		ariaLabel?: string;
		children?: Snippet;
	} = $props();
</script>

<span
	class="popover-wrap {className}"
	data-placement={placement}
	data-align={align}
	aria-label={ariaLabel}
>
	{@render children?.()}
	<span class="popover-bubble" role="tooltip" aria-hidden="true">{label}</span>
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
		padding: 0.32rem 0.55rem;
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
	.popover-wrap:focus-within .popover-bubble {
		opacity: 1;
		transform: translate(var(--popover-x, 0), 0);
	}

	@media (prefers-reduced-motion: reduce) {
		.popover-bubble {
			transition: none;
		}
	}
</style>
