const INTERACTIVE_SELECTOR =
	'a, button, input, textarea, select, [contenteditable="true"], [role="button"], [role="tab"], .terminal-topbar, .terminal-rail';

export function handleBackgroundClick(event: MouseEvent, focus: () => void): void {
	const target = event.target;
	if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR)) return;
	if (window.getSelection()?.toString()) return;
	focus();
}
