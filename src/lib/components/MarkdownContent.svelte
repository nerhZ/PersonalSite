<script lang="ts">
	import type { Snippet } from 'svelte';
	import Modal from './Modal.svelte';

	let {
		children,
		html,
		contentKey = ''
	}: {
		children?: Snippet;
		html?: string;
		contentKey?: string;
	} = $props();

	let proseEl: HTMLDivElement | undefined = $state();
	let lightboxOpen = $state(false);
	let lightboxSrc = $state('');
	let lightboxAlt = $state('');
	let lightboxTrigger = $state<HTMLImageElement | undefined>();

	$effect(() => {
		void contentKey;
		void html;
		if (!proseEl) return;

		for (const image of proseEl.querySelectorAll<HTMLImageElement>('img')) {
			image.tabIndex = 0;
			image.setAttribute('role', 'button');
			image.setAttribute(
				'aria-label',
				image.alt ? `Enlarge image: ${image.alt}` : 'Enlarge image'
			);
		}

		const timers = new Set<number>();
		const tableWrappers: { wrapper: HTMLDivElement; table: HTMLTableElement }[] = [];
		const codeBlocks: {
			wrapper: HTMLDivElement;
			pre: HTMLPreElement;
		}[] = [];

		for (const table of proseEl.querySelectorAll<HTMLTableElement>('table')) {
			if (table.parentElement?.classList.contains('table-scroll')) continue;
			const wrapper = document.createElement('div');
			wrapper.className = 'table-scroll';
			table.before(wrapper);
			wrapper.append(table);
			tableWrappers.push({ wrapper, table });
		}

		for (const pre of proseEl.querySelectorAll<HTMLPreElement>('pre')) {
			if (pre.parentElement?.classList.contains('code-block')) continue;
			const wrapper = document.createElement('div');
			wrapper.className = 'code-block';
			pre.before(wrapper);
			wrapper.append(pre);
			const button = document.createElement('button');
			button.type = 'button';
			button.className = 'code-copy-btn';
			button.textContent = 'Copy';
			button.setAttribute('aria-label', 'Copy code');
			button.addEventListener('click', async () => {
				const code = pre.querySelector('code')?.textContent ?? '';
				let copied = false;
				try {
					await navigator.clipboard.writeText(code);
					copied = true;
				} catch {
					const hadFocus = document.activeElement === button;
					const textarea = document.createElement('textarea');
					textarea.value = code;
					textarea.setAttribute('readonly', '');
					textarea.style.position = 'fixed';
					textarea.style.opacity = '0';
					document.body.append(textarea);
					textarea.select();
					try {
						copied = document.execCommand('copy');
					} catch {
						copied = false;
					}
					textarea.remove();
					if (hadFocus) button.focus({ preventScroll: true });
				}
				button.textContent = copied ? 'Copied' : 'Copy failed';
				button.dataset.copied = copied ? 'true' : 'false';
				const timer = window.setTimeout(() => {
					timers.delete(timer);
					button.textContent = 'Copy';
					delete button.dataset.copied;
				}, 1600);
				timers.add(timer);
			});
			wrapper.append(button);
			codeBlocks.push({ wrapper, pre });
		}

		return () => {
			for (const timer of timers) clearTimeout(timer);
			for (const { wrapper, pre } of codeBlocks) {
				if (pre.parentElement === wrapper && wrapper.parentNode) {
					wrapper.parentNode.insertBefore(pre, wrapper);
				}
				wrapper.remove();
			}
			for (const { wrapper, table } of tableWrappers) {
				if (table.parentElement === wrapper && wrapper.parentNode) {
					wrapper.parentNode.insertBefore(table, wrapper);
				}
				wrapper.remove();
			}
		};
	});

	function openLightbox(image: HTMLImageElement) {
		lightboxSrc = image.currentSrc || image.src;
		lightboxAlt = image.alt || 'Image';
		lightboxTrigger = image;
		lightboxOpen = true;
	}

	function handleClick(event: MouseEvent) {
		const target = event.target;
		if (!(target instanceof HTMLImageElement) || target.closest('a')) return;
		openLightbox(target);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key !== 'Enter' && event.key !== ' ') return;
		const target = event.target;
		if (!(target instanceof HTMLImageElement) || target.closest('a')) return;
		event.preventDefault();
		openLightbox(target);
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
	class="prose markdown-prose"
	bind:this={proseEl}
	onclick={handleClick}
	onkeydown={handleKeydown}
>
	{#if html !== undefined}
		{@html html}
	{:else if children}
		{@render children()}
	{/if}
</div>

<Modal bind:open={lightboxOpen} title={lightboxAlt} trigger={lightboxTrigger} wide>
	<img class="lightbox-image" src={lightboxSrc} alt={lightboxAlt} />
</Modal>
