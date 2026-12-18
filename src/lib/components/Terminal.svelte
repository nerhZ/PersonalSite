<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import { getProjects } from '../projects';
	import { site } from '../site';

	type Line = { kind: 'command' | 'output' | 'error'; text: string };
	type Segment = { text: string; href?: string };
	type CompletionMenu = {
		matches: string[];
		index: number;
		baseInput: string;
		prefix: string;
		suffix: string;
	};

	const projects = getProjects();
	const commandNames = [
		'help',
		'whoami',
		'projects',
		'open',
		'cd',
		'ls',
		'contact',
		'date',
		'echo',
		'clear'
	];
	const cdDestinations: Record<string, string> = {
		'~': '/',
		'/': '/',
		'..': '/',
		home: '/',
		projects: '/projects',
		project: '/projects',
		terminal: '/terminal',
		arcade: '/arcade',
		site: '/site',
		stack: '/site',
		'this-site': '/site',
		...(site.showBlog ? { blog: '/blog' } : {})
	};
	const routeTargets: Record<string, string> = {
		projects: '/projects',
		project: '/projects',
		terminal: '/terminal',
		arcade: '/arcade',
		snake: '/arcade',
		'2048': '/arcade?game=2048',
		breakout: '/arcade?game=breakout',
		site: '/site',
		stack: '/site',
		'this-site': '/site',
		...(site.showBlog ? { blog: '/blog' } : {})
	};
	const cdCompletionTargets = [
		'home',
		'projects',
		'terminal',
		'arcade',
		'site',
		...(site.showBlog ? ['blog'] : [])
	];
	const openCompletionTargets = [
		'projects',
		'terminal',
		'arcade',
		'snake',
		'2048',
		'breakout',
		'site',
		'github',
		'linkedin',
		...(site.showBlog ? ['blog'] : []),
		...projects.map((project) => project.name)
	];
	const prompt = 'visitor@lymbery.dev:~$';
	const HISTORY_KEY = 'lymbery:terminal-history:v1';
	const MAX_HISTORY = 100;
	const URL_PATTERN = /https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)\]]/g;

	let lines = $state<Line[]>([
		{
			kind: 'output',
			text: 'lymbery.dev terminal\nType "help" to see available commands.'
		}
	]);
	let input = $state('');
	let inputEl: HTMLInputElement | undefined = $state();
	let outputEl: HTMLDivElement | undefined = $state();
	let measureEl: HTMLSpanElement | undefined = $state();
	let caretLeft = $state(0);
	let selectionStart = $state(0);
	let inputScrollLeft = $state(0);
	let isTouch = $state(false);
	let inputFocused = $state(false);
	let completionMenu = $state<CompletionMenu | null>(null);
	let history: string[] = [];
	let historyIndex = -1;

	function linkify(text: string): Segment[] {
		const parts: Segment[] = [];
		let lastIndex = 0;

		for (const match of text.matchAll(URL_PATTERN)) {
			const index = match.index ?? 0;
			if (index > lastIndex) parts.push({ text: text.slice(lastIndex, index) });
			parts.push({ text: match[0], href: match[0] });
			lastIndex = index + match[0].length;
		}

		if (lastIndex < text.length) parts.push({ text: text.slice(lastIndex) });
		return parts.length > 0 ? parts : [{ text }];
	}

	function focusInput() {
		if (window.getSelection()?.toString()) return;
		inputEl?.focus();
	}

	function handleTerminalClick(event: MouseEvent) {
		const target = event.target;
		if (
			target instanceof Element &&
			target.closest(
				'a, button, input, textarea, select, [contenteditable="true"], [role="button"], .terminal-topbar, .terminal-rail'
			)
		) {
			return;
		}
		focusInput();
	}

	function loadHistory(): string[] {
		try {
			const raw = window.sessionStorage.getItem(HISTORY_KEY);
			if (!raw) return [];
			const parsed: unknown = JSON.parse(raw);
			if (!Array.isArray(parsed)) return [];
			return parsed.filter((item): item is string => typeof item === 'string').slice(-MAX_HISTORY);
		} catch {
			return [];
		}
	}

	function saveHistory() {
		try {
			window.sessionStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-MAX_HISTORY)));
		} catch {
			// Ignore storage errors (private browsing / disabled storage).
		}
	}

	function syncSelection() {
		if (!inputEl) return;
		selectionStart = inputEl.selectionStart ?? inputEl.value.length;
		inputScrollLeft = inputEl.scrollLeft;
	}

	function handleInput() {
		completionMenu = null;
		syncSelection();
	}

	function setInput(value: string) {
		input = value;
		selectionStart = value.length;
	}

	function completionValue(menu: CompletionMenu, index: number): string {
		return `${menu.prefix}${menu.matches[index] ?? ''}${menu.suffix}`;
	}

	function openCompletionMenu(matches: string[], prefix: string, suffix: string) {
		if (matches.length === 0) {
			completionMenu = null;
			return;
		}
		if (matches.length === 1) {
			completionMenu = null;
			setInput(`${prefix}${matches[0]}${suffix}`);
			return;
		}

		const menu: CompletionMenu = {
			matches,
			index: 0,
			baseInput: input,
			prefix,
			suffix
		};
		completionMenu = menu;
		setInput(completionValue(menu, 0));
		void tick().then(() => {
			if (outputEl) outputEl.scrollTop = outputEl.scrollHeight;
		});
	}

	function cycleCompletion(direction: number) {
		const menu = completionMenu;
		if (!menu) return;
		const index = (menu.index + direction + menu.matches.length) % menu.matches.length;
		completionMenu = { ...menu, index };
		setInput(completionValue(menu, index));
	}

	$effect(() => {
		const el = measureEl;
		const text = input.slice(0, selectionStart);
		if (!el) {
			caretLeft = 0;
			return;
		}
		el.textContent = text;
		const maxLeft = inputEl?.clientWidth ?? 0;
		const nextLeft = el.getBoundingClientRect().width - inputScrollLeft;
		caretLeft = maxLeft > 0 ? Math.max(0, Math.min(nextLeft, maxLeft)) : Math.max(0, nextLeft);
	});

	onMount(() => {
		history = loadHistory();
		isTouch = window.matchMedia('(pointer: coarse)').matches;

		if (window.matchMedia('(pointer: fine)').matches) {
			inputEl?.focus();
		}

		document.addEventListener('click', handleTerminalClick);
		document.addEventListener('selectionchange', syncSelection);
		return () => {
			document.removeEventListener('click', handleTerminalClick);
			document.removeEventListener('selectionchange', syncSelection);
		};
	});

	function append(...newLines: Line[]) {
		lines = [...lines, ...newLines];
		void tick().then(() => {
			if (outputEl) {
				outputEl.scrollTop = outputEl.scrollHeight;
			}
		});
	}

	function openExternal(url: string) {
		window.open(url, '_blank', 'noopener,noreferrer');
	}

	async function openTarget(rawTarget: string) {
		const target = rawTarget.toLowerCase();

		if (target === 'github') {
			openExternal(site.github);
			append({ kind: 'output', text: 'Opening GitHub...' });
			return;
		}

		if (target === 'linkedin') {
			openExternal(site.linkedin);
			append({ kind: 'output', text: 'Opening LinkedIn...' });
			return;
		}

		const route = routeTargets[target];
		if (route) {
			append({ kind: 'output', text: `Opening ${route}...` });
			await goto(route);
			return;
		}

		const project = projects.find((item) => {
			const name = item.name.toLowerCase();
			return name === target || name.startsWith(target);
		});

		if (project) {
			const destination = project.homepage ?? project.url;
			openExternal(destination);
			append({ kind: 'output', text: `Opening ${project.name} → ${destination}` });
			return;
		}

		append({
			kind: 'error',
			text: `open: unknown target "${rawTarget}". Try "projects" or "ls".`
		});
	}

	async function executeCommand(raw: string) {
		append({ kind: 'command', text: raw });

		const trimmed = raw.trim();
		if (!trimmed) return;

		const [commandToken, ...args] = trimmed.split(/\s+/);
		const command = commandToken.toLowerCase();

		if (command === 'clear') {
			lines = [];
			await tick();
			if (outputEl) outputEl.scrollTop = 0;
			return;
		}

		if (command === 'sudo') {
			const request = args.join(' ').toLowerCase();
			const text =
				request.includes('hire') || request.includes('job')
					? "Let's talk - type `contact` to find me."
					: 'Nice try - this terminal is read-only.';
			append({ kind: 'output', text });
			return;
		}

		switch (command) {
			case 'help': {
				const help = [
					'Available commands:',
					'  help                Show this help',
					'  whoami              Who is James?',
					'  projects            List pinned projects',
					'  open <target>       Open a project or page',
					'  cd [path]           Go to a site page (default: home)',
					'  ls                  List site pages',
					'  contact             Social links',
					'  date                Print the current date and time',
					'  echo <text>         Print text',
					'  clear               Clear the terminal',
					'',
					'Try "open poke", "open arcade", or "open github".'
				].join('\n');
				append({ kind: 'output', text: help });
				return;
			}

			case 'whoami':
				append({ kind: 'output', text: 'James Lymbery - Software Engineer @ SOLARPORT' });
				return;

			case 'projects': {
				const list = projects
					.map((project) => {
						const heading = `${project.name}${project.language ? `  [${project.language}]` : ''}`;
						const lines = [heading, `  ${project.description ?? 'No description.'}`, `  ${project.url}`];
						if (project.homepage) lines.push(`  ${project.homepage}`);
						return lines.join('\n');
					})
					.join('\n\n');
				append({
					kind: 'output',
					text: `Pinned projects\n\n${list}\n\nUse "open <name>" to launch one (e.g. open poke).`
				});
				return;
			}

			case 'ls': {
				const entries = ['projects/', 'terminal/', 'arcade/', 'site/'];
				if (site.showBlog) entries.push('blog/');
				append({ kind: 'output', text: entries.join('   ') });
				return;
			}

			case 'open': {
				if (!args.length) {
					append({ kind: 'error', text: 'usage: open <target>' });
					return;
				}
				await openTarget(args.join(' '));
				return;
			}

			case 'cd': {
				const target = (args[0] ?? '~').toLowerCase();
				const destination = cdDestinations[target];
				if (!destination) {
					append({ kind: 'error', text: `cd: no such directory: ${args[0]}` });
					return;
				}
				append({ kind: 'output', text: `Changing directory to ${destination}...` });
				await goto(destination);
				return;
			}

			case 'contact':
				append({
					kind: 'output',
					text: `Email:    ${site.email}\nGitHub:   ${site.github}\nLinkedIn: ${site.linkedin}`
				});
				return;

			case 'date':
				append({
					kind: 'output',
					text: new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' })
				});
				return;

			case 'echo': {
				const rest = trimmed.slice(commandToken.length).trim();
				append({ kind: 'output', text: rest });
				return;
			}

			case 'rm':
				append({
					kind: 'error',
					text: "rm: permission denied - this site is static, there's nothing to delete."
				});
				return;

			case 'matrix':
				append({
					kind: 'output',
					text: 'Wake up, Neo...\n\nFollow the white rabbit: /arcade'
				});
				return;

			case 'exit':
				append({ kind: 'output', text: 'There is no exit. Just close the tab.' });
				return;

			default:
				append({
					kind: 'error',
					text: `command not found: ${commandToken}\nType "help" for available commands.`
				});
		}
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const raw = input;
		completionMenu = null;
		setInput('');
		historyIndex = -1;
		if (raw.trim()) {
			history = [...history, raw.trim()].slice(-MAX_HISTORY);
			saveHistory();
		}
		void executeCommand(raw);
	}

	function completeInput() {
		const value = input.trimStart();
		const hasTrailingSpace = /\s$/.test(value);
		const tokens = value.split(/\s+/);

		if (tokens.length <= 1 && !hasTrailingSpace) {
			const fragment = (tokens[0] ?? '').toLowerCase();
			const matches = commandNames.filter((name) => name.startsWith(fragment));
			if (matches.length === 0) {
				completionMenu = null;
				return;
			}
			if (matches.length === 1) {
				completionMenu = null;
				setInput(`${matches[0]} `);
			} else {
				openCompletionMenu(matches, '', ' ');
			}
			return;
		}

		const command = tokens[0].toLowerCase();
		if ((command === 'open' || command === 'cd') && tokens.length <= 2) {
			const fragment = hasTrailingSpace ? '' : (tokens[1] ?? '').toLowerCase();
			const targets = command === 'open' ? openCompletionTargets : cdCompletionTargets;
			const matches = targets.filter((target) => target.toLowerCase().startsWith(fragment));
			if (matches.length === 0) {
				completionMenu = null;
				return;
			}
			openCompletionMenu(matches, `${command} `, '');
			return;
		}

		completionMenu = null;
	}

	function handleKeydown(event: KeyboardEvent) {
		requestAnimationFrame(syncSelection);

		const menu = completionMenu;
		if (menu) {
			if (event.key === 'Tab') {
				event.preventDefault();
				cycleCompletion(event.shiftKey ? -1 : 1);
				return;
			}

			if (event.key === 'Escape') {
				event.preventDefault();
				completionMenu = null;
				setInput(menu.baseInput);
				return;
			}

			if (event.key === 'Backspace' && !event.ctrlKey && !event.metaKey && !event.altKey) {
				event.preventDefault();
				completionMenu = null;
				setInput(menu.baseInput.slice(0, -1));
				return;
			}

			if (
				event.key.length === 1 &&
				!event.ctrlKey &&
				!event.metaKey &&
				!event.altKey &&
				!event.isComposing
			) {
				event.preventDefault();
				completionMenu = null;
				setInput(`${menu.baseInput}${event.key}`);
				return;
			}

			if (!['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) {
				completionMenu = null;
			}
		}

		if (event.key === 'ArrowUp') {
			if (!history.length) return;
			event.preventDefault();
			historyIndex =
				historyIndex < 0 ? history.length - 1 : Math.max(0, historyIndex - 1);
			setInput(history[historyIndex] ?? '');
			return;
		}

		if (event.key === 'ArrowDown') {
			if (historyIndex < 0) return;
			event.preventDefault();
			historyIndex += 1;
			if (historyIndex >= history.length) {
				historyIndex = -1;
				setInput('');
			} else {
				setInput(history[historyIndex] ?? '');
			}
			return;
		}

		if (event.key === 'Escape') {
			const next = document.querySelector<HTMLElement>('.terminal-nav a, .terminal-meta a');
			if (next) {
				event.preventDefault();
				next.focus();
			}
			return;
		}

		if (event.key === 'Tab') {
			if (event.shiftKey) return;
			event.preventDefault();
			completeInput();
		}
	}
</script>

<div class="terminal-app">
	<div class="terminal-output" bind:this={outputEl}>
		<div class="terminal-history" aria-live="polite">
			{#each lines as line, index (index)}
				{#if line.kind === 'command'}
					<div class="terminal-line terminal-command">
						<span class="terminal-prompt">{prompt}</span>
						<span>{line.text}</span>
					</div>
				{:else}
					<div class="terminal-line" class:terminal-error={line.kind === 'error'}>{#each linkify(line.text) as part, index (index)}{#if part.href}<a href={part.href} target="_blank" rel="noopener noreferrer">{part.text}</a>{:else}{part.text}{/if}{/each}</div>
				{/if}
			{/each}
		</div>

		<form class="terminal-form" onsubmit={handleSubmit}>
			<label class="sr-only" for="terminal-input">Terminal command</label>
			<span class="terminal-prompt" aria-hidden="true">{prompt}</span>
			<span class="terminal-input-wrap">
				<span class="terminal-measure-clip" aria-hidden="true">
					<span class="terminal-measure" bind:this={measureEl}></span>
				</span>
				<span
					class="blink-cursor terminal-caret"
					style={`left: ${caretLeft}px`}
					aria-hidden="true"
				></span>
				<input
					id="terminal-input"
					type="text"
					bind:value={input}
					bind:this={inputEl}
					onkeydown={handleKeydown}
					oninput={handleInput}
					onkeyup={syncSelection}
					onclick={syncSelection}
					onselect={syncSelection}
					onfocus={() => {
						inputFocused = true;
						syncSelection();
					}}
					onblur={() => {
						inputFocused = false;
						completionMenu = null;
					}}
					onscroll={syncSelection}
					aria-autocomplete="list"
					autocomplete="off"
					autocapitalize="off"
					autocorrect="off"
					spellcheck="false"
				/>
			</span>
		</form>
		{#if completionMenu}
			<div class="terminal-suggestions" aria-hidden="true">
				{#each completionMenu.matches as match, index (match)}
					<span class="terminal-suggestion" class:active={index === completionMenu.index}
						>{match}</span
					>
				{/each}
			</div>
			<span class="sr-only" aria-live="polite">
				{completionMenu.matches[completionMenu.index]} selected,
				{completionMenu.index + 1} of {completionMenu.matches.length}. Use Tab or Shift+Tab to
				cycle, Enter to run, Escape to dismiss.
			</span>
		{/if}
		{#if isTouch && !inputFocused}
			<button type="button" class="terminal-touch-hint" onclick={focusInput}>tap to type</button>
		{/if}
	</div>
</div>

<style>
	.terminal-app {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-height: 0;
		color: var(--fg);
		font-family: var(--font-mono);
		font-size: 0.9rem;
		line-height: 1.6;
		cursor: text;
	}

	.terminal-output {
		flex: 1;
		min-height: 0;
		overflow-x: hidden;
		overflow-y: auto;
		padding: 0.75rem 0 0;
		scrollbar-color: #3a3733 transparent;
	}

	.terminal-history {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
	}

	.terminal-line {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.terminal-command {
		color: var(--fg);
	}

	.terminal-prompt {
		color: var(--term-green);
		white-space: nowrap;
	}

	.terminal-error {
		color: var(--term-red);
	}

	.terminal-line a {
		color: var(--link);
		text-decoration: underline;
		text-underline-offset: 0.16em;
	}

	.terminal-line a:hover {
		color: var(--link-hover);
	}

	.terminal-form {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.1rem;
	}

	.terminal-suggestions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.35rem;
		margin-top: 0.15rem;
		padding-left: 0.45rem;
		border-left: 2px solid var(--border);
		color: var(--term-muted);
		font-size: 0.78rem;
		line-height: 1.45;
	}

	.terminal-suggestion {
		padding: 0 0.3rem;
		border-radius: 4px;
	}

	.terminal-suggestion.active {
		background: rgba(151, 219, 174, 0.14);
		color: var(--term-green);
	}

	.terminal-input-wrap {
		position: relative;
		display: flex;
		flex: 1;
		align-items: center;
		min-width: 0;
		padding-right: 0.6ch;
	}

	.terminal-input-wrap:not(:focus-within) .terminal-caret {
		visibility: hidden;
	}

	.terminal-measure-clip {
		position: absolute;
		inset: 0;
		overflow: hidden;
		visibility: hidden;
		pointer-events: none;
	}

	.terminal-measure {
		position: absolute;
		top: 0;
		left: 0;
		white-space: pre;
		font-family: var(--font-mono);
		font-size: 16px;
		line-height: 1.6;
	}

	.terminal-caret {
		position: absolute;
		top: 50%;
		z-index: 1;
		font-size: 16px;
		pointer-events: none;
		transform: translateY(-50%);
	}

	.terminal-form input {
		flex: 1;
		min-width: 0;
		padding: 0;
		border: 0;
		outline: 0;
		background: transparent;
		color: var(--fg);
		font: inherit;
		font-size: 16px;
		caret-color: transparent;
	}

	.terminal-touch-hint {
		align-self: flex-end;
		margin: 0.45rem 0 0;
		padding: 0.25rem 0.55rem;
		border: 1px dashed var(--border);
		border-radius: 999px;
		background: transparent;
		color: var(--muted);
		font: inherit;
		font-size: 0.72rem;
		cursor: pointer;
	}

	.terminal-touch-hint:hover {
		border-color: var(--muted);
		color: var(--fg);
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	@media (max-width: 480px) {
		.terminal-app {
			font-size: 0.8rem;
		}

		.terminal-output {
			padding: 0.65rem 0 0;
		}
	}
</style>
