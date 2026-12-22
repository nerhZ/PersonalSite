<script lang="ts">
	import { tick } from 'svelte';
	import type { Snippet } from 'svelte';

	let {
		open = $bindable(false),
		title,
		trigger,
		describedBy,
		wide = false,
		children
	}: {
		open?: boolean;
		title: string;
		trigger?: HTMLElement;
		describedBy?: string;
		wide?: boolean;
		children?: Snippet;
	} = $props();

	let visible = $state(false);
	let panelEl: HTMLDivElement | undefined = $state();
	let backdropEl: HTMLDivElement | undefined = $state();
	let closing = false;

	const titleId = $props.id();

	$effect(() => {
		if (open) {
			if (visible) return;
			closing = false;
			const triggerRect = trigger?.getBoundingClientRect() ?? null;
			visible = true;
			void tick().then(() => {
				if (!open) return;
				animateOpen(triggerRect);
				focusModal();
			});
			return;
		}

		if (!visible || closing) return;
		closing = true;
		const triggerRect = trigger?.getBoundingClientRect() ?? null;
		void (async () => {
			await animateClose(triggerRect);
			visible = false;
			closing = false;
			await tick();
			if (!open) trigger?.focus({ preventScroll: true });
		})();
	});

	$effect(() => {
		if (!visible || typeof document === 'undefined') return;
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		document.documentElement.classList.add('modal-open');
		return () => {
			document.body.style.overflow = previousOverflow;
			document.documentElement.classList.remove('modal-open');
		};
	});

	function prefersReducedMotion() {
		return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	}

	function animateOpen(triggerRect: DOMRect | null) {
		if (!panelEl || !triggerRect || prefersReducedMotion()) return;
		const panelRect = panelEl.getBoundingClientRect();
		const dx = triggerRect.left + triggerRect.width / 2 - (panelRect.left + panelRect.width / 2);
		const dy = triggerRect.top + triggerRect.height / 2 - (panelRect.top + panelRect.height / 2);
		const scale = Math.max(0.18, Math.min(1, triggerRect.width / panelRect.width));
		panelEl.getAnimations().forEach((animation) => animation.cancel());
		panelEl.animate(
			[
				{ transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 0 },
				{ transform: 'translate(0, 0) scale(1)', opacity: 1 }
			],
			{ duration: 220, easing: 'cubic-bezier(0.2, 0.75, 0.2, 1)' }
		);
		if (backdropEl) {
			backdropEl.getAnimations().forEach((animation) => animation.cancel());
			backdropEl.animate([{ opacity: 0 }, { opacity: 1 }], {
				duration: 160,
				easing: 'ease-out'
			});
		}
	}

	async function animateClose(triggerRect: DOMRect | null) {
		if (!panelEl || !triggerRect || prefersReducedMotion()) return;
		panelEl.getAnimations().forEach((animation) => animation.cancel());
		const panelRect = panelEl.getBoundingClientRect();
		const dx = triggerRect.left + triggerRect.width / 2 - (panelRect.left + panelRect.width / 2);
		const dy = triggerRect.top + triggerRect.height / 2 - (panelRect.top + panelRect.height / 2);
		const scale = Math.max(0.18, Math.min(1, triggerRect.width / panelRect.width));
		const animation = panelEl.animate(
			[
				{ transform: 'translate(0, 0) scale(1)', opacity: 1 },
				{ transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 0 }
			],
			{ duration: 150, easing: 'cubic-bezier(0.4, 0, 0.8, 0.4)', fill: 'forwards' }
		);
		if (backdropEl) {
			backdropEl.animate([{ opacity: getComputedStyle(backdropEl).opacity }, { opacity: 0 }], {
				duration: 150,
				easing: 'ease-in',
				fill: 'forwards'
			});
		}
		await animation.finished.catch(() => {});
	}

	function getFocusable(): HTMLElement[] {
		if (!panelEl) return [];
		return Array.from(
			panelEl.querySelectorAll<HTMLElement>(
				'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
			)
		).filter((element) => element.getClientRects().length > 0);
	}

	function focusModal() {
		const target =
			panelEl?.querySelector<HTMLElement>('[data-autofocus]') ??
			getFocusable()[0] ??
			panelEl;
		target?.focus({ preventScroll: true });
	}

	function handleBackdropClick(event: MouseEvent) {
		if (event.target === event.currentTarget) open = false;
	}

	function handleKeydown(event: KeyboardEvent) {
		if (!visible || !open) return;

		if (event.key === 'Escape') {
			event.preventDefault();
			open = false;
			return;
		}

		if (event.key !== 'Tab') return;

		const focusable = getFocusable();
		if (focusable.length === 0) {
			event.preventDefault();
			panelEl?.focus({ preventScroll: true });
			return;
		}

		const first = focusable[0];
		const last = focusable[focusable.length - 1];
		const active = document.activeElement;

		if (event.shiftKey) {
			if (active === first || active === panelEl) {
				event.preventDefault();
				last.focus();
			}
		} else if (active === last) {
			event.preventDefault();
			first.focus();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if visible}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="modal-backdrop"
		bind:this={backdropEl}
		role="presentation"
		onclick={handleBackdropClick}
	>
		<div
			class="modal-panel"
			class:wide
			bind:this={panelEl}
			role="dialog"
			aria-modal="true"
			aria-labelledby={titleId}
			aria-describedby={describedBy}
			tabindex="-1"
		>
			<div class="modal-bar">
				<div class="terminal-dots" aria-hidden="true">
					<span></span><span></span><span></span>
				</div>
				<h2 id={titleId} class="modal-title">
					<span class="term-prompt" aria-hidden="true">$</span>
					<span class="modal-title-text"
						>{title}<span class="blink-cursor modal-cursor" aria-hidden="true"></span></span
					>
				</h2>
				<button
					type="button"
					class="modal-close"
					aria-label="Close dialog"
					onclick={() => (open = false)}>×</button
				>
			</div>
			<div class="modal-body">
				{@render children?.()}
			</div>
		</div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		z-index: 200;
		display: grid;
		place-items: center;
		padding: 1.25rem;
		background: rgba(8, 8, 7, 0.72);
		backdrop-filter: blur(4px);
	}

	.modal-panel {
		width: min(100%, 30rem);
		max-height: calc(100dvh - 2.5rem);
		overflow: auto;
		border: 1px solid var(--border);
		border-radius: 12px;
		background: var(--bg);
		box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
		color: var(--fg);
		font-family: var(--font-mono);
		will-change: transform, opacity;
	}

	.modal-panel.wide {
		width: fit-content;
		max-width: min(100%, 72rem);
	}

	.modal-panel.wide .modal-title {
		flex: 1 1 0;
		width: 0;
		min-width: 0;
	}

	.modal-title-text {
		flex: 1;
		min-width: 0;
		overflow-wrap: break-word;
	}

	.modal-bar {
		display: flex;
		align-items: flex-start;
		gap: 0.65rem;
		padding: 0.65rem 0.8rem;
		border-bottom: 1px solid var(--border);
		background: rgba(255, 255, 255, 0.02);
	}

	.modal-bar .terminal-dots {
		margin-top: 0.2rem;
	}

	.modal-title {
		display: flex;
		flex: 1;
		align-items: flex-start;
		gap: 0.35rem;
		margin: 0;
		color: var(--muted);
		font-size: 0.77rem;
		font-weight: 500;
		line-height: 1.35;
	}

	.modal-cursor {
		width: 0.3ch;
		height: 1em;
		margin-left: 0.05rem;
		vertical-align: 0;
	}

	.modal-close {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		margin-top: -0.2rem;
		padding: 0;
		border: 1px solid transparent;
		border-radius: 6px;
		background: transparent;
		color: var(--muted);
		font: inherit;
		font-size: 1.05rem;
		line-height: 1;
		cursor: pointer;
		transition:
			border-color 0.15s ease,
			color 0.15s ease;
	}

	.modal-close:hover {
		border-color: var(--border);
		color: var(--fg);
	}

	.modal-close:focus-visible {
		outline: 2px solid var(--term-green);
		outline-offset: 2px;
	}

	.modal-body {
		padding: 1rem;
	}

	@media (prefers-reduced-motion: reduce) {
		.modal-close {
			transition: none;
		}
	}
</style>
