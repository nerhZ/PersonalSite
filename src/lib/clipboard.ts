export async function copyText(text: string): Promise<boolean> {
	let copied = false;

	try {
		if (navigator.clipboard?.writeText) {
			await navigator.clipboard.writeText(text);
			return true;
		}
	} catch {
		// Fall back to a temporary textarea below.
	}

	const previouslyFocused = document.activeElement as HTMLElement | null;
	const textarea = document.createElement('textarea');
	textarea.value = text;
	textarea.setAttribute('readonly', '');
	textarea.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
	document.body.appendChild(textarea);
	try {
		textarea.select();
		textarea.setSelectionRange(0, textarea.value.length);
		copied = document.execCommand('copy');
	} catch {
		copied = false;
	} finally {
		textarea.remove();
		previouslyFocused?.focus({ preventScroll: true });
	}

	return copied;
}
