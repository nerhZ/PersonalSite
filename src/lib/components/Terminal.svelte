<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import { getProjects } from '../projects';
	import { site } from '../site';

	type Line = { kind: 'command' | 'output' | 'error'; text: string };

	const projects = getProjects();
	const commandNames = ['help', 'whoami', 'projects', 'open', 'ls', 'contact', 'date', 'echo', 'clear'];
	const prompt = 'visitor@lymbery.dev:~$';

	let lines = $state<Line[]>([
		{
			kind: 'output',
			text: 'lymbery.dev terminal\nType "help" to see available commands.'
		}
	]);
	let input = $state('');
	let inputEl: HTMLInputElement | undefined = $state();
	let outputEl: HTMLDivElement | undefined = $state();
	let terminalEl: HTMLDivElement | undefined = $state();
	let measureEl: HTMLSpanElement | undefined = $state();
	let caretLeft = $state(0);
	let selectionStart = $state(0);
	let inputScrollLeft = $state(0);
	let history: string[] = [];
	let historyIndex = -1;

	function syncSelection() {
		if (!inputEl) return;
		selectionStart = inputEl.selectionStart ?? inputEl.value.length;
		inputScrollLeft = inputEl.scrollLeft;
	}

	function setInput(value: string) {
		input = value;
		selectionStart = value.length;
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
		if (window.matchMedia('(pointer: fine)').matches) {
			inputEl?.focus();
		}

		function focusInput() {
			inputEl?.focus();
		}

		terminalEl?.addEventListener('click', focusInput);
		document.addEventListener('selectionchange', syncSelection);
		return () => {
			terminalEl?.removeEventListener('click', focusInput);
			document.removeEventListener('selectionchange', syncSelection);
		};
	});

	async function append(...newLines: Line[]) {
		lines = [...lines, ...newLines];
		await tick();
		if (outputEl) {
			outputEl.scrollTop = outputEl.scrollHeight;
		}
	}

	function openExternal(url: string) {
		window.open(url, '_blank', 'noopener,noreferrer');
	}

	async function openTarget(rawTarget: string) {
		const target = rawTarget.toLowerCase();

		if (target === 'github') {
			await append({ kind: 'output', text: 'Opening GitHub...' });
			openExternal(site.github);
			return;
		}

		if (target === 'linkedin') {
			await append({ kind: 'output', text: 'Opening LinkedIn...' });
			openExternal(site.linkedin);
			return;
		}

		const routes: Record<string, string> = {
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
			blog: '/blog'
		};

		const route = routes[target];
		if (route) {
			const suffix = target === 'blog' && !site.showBlog ? ' (hidden for now)' : '';
			await append({ kind: 'output', text: `Opening ${route}${suffix}...` });
			await goto(route);
			return;
		}

		const project = projects.find((item) => {
			const name = item.name.toLowerCase();
			return name === target || name.startsWith(target);
		});

		if (project) {
			const destination = project.homepage ?? project.url;
			await append({ kind: 'output', text: `Opening ${project.name} → ${destination}` });
			openExternal(destination);
			return;
		}

		await append({
			kind: 'error',
			text: `open: unknown target "${rawTarget}". Try "projects" or "ls".`
		});
	}

	async function executeCommand(raw: string) {
		await append({ kind: 'command', text: raw });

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
			await append({ kind: 'output', text });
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
					'  ls                  List site pages',
					'  contact             Social links',
					'  date                Print the current date and time',
					'  echo <text>         Print text',
					'  clear               Clear the terminal',
					'',
					'Try "open poke", "open arcade", or "open github".'
				].join('\n');
				await append({ kind: 'output', text: help });
				return;
			}

			case 'whoami':
				await append({ kind: 'output', text: 'James Lymbery - Software Engineer @ SOLARPORT' });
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
				await append({
					kind: 'output',
					text: `Pinned projects\n\n${list}\n\nUse "open <name>" to launch one (e.g. open poke).`
				});
				return;
			}

			case 'ls': {
				const entries = ['projects/', 'terminal/', 'arcade/', 'site/'];
				if (site.showBlog) entries.push('blog/');
				await append({ kind: 'output', text: entries.join('   ') });
				return;
			}

			case 'open': {
				if (!args.length) {
					await append({ kind: 'error', text: 'usage: open <target>' });
					return;
				}
				await openTarget(args.join(' '));
				return;
			}

			case 'contact':
				await append({
					kind: 'output',
					text: `GitHub:   ${site.github}\nLinkedIn: ${site.linkedin}`
				});
				return;

			case 'date':
				await append({
					kind: 'output',
					text: new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' })
				});
				return;

			case 'echo': {
				const rest = trimmed.slice(commandToken.length).trim();
				await append({ kind: 'output', text: rest });
				return;
			}

			case 'rm':
				await append({
					kind: 'error',
					text: "rm: permission denied - this site is static, there's nothing to delete."
				});
				return;

			case 'matrix':
				await append({
					kind: 'output',
					text: 'Wake up, Neo...\n\nFollow the white rabbit: /arcade'
				});
				return;

			case 'exit':
				await append({ kind: 'output', text: 'There is no exit. Just close the tab.' });
				return;

			default:
				await append({
					kind: 'error',
					text: `command not found: ${commandToken}\nType "help" for available commands.`
				});
		}
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const raw = input;
		setInput('');
		historyIndex = -1;
		if (raw.trim()) {
			history = [...history, raw.trim()];
		}
		void executeCommand(raw);
	}

	function completeInput(): boolean {
		const value = input.trimStart();
		const hasTrailingSpace = /\s$/.test(value);
		const tokens = value.split(/\s+/);

		if (tokens.length <= 1 && !hasTrailingSpace) {
			const fragment = (tokens[0] ?? '').toLowerCase();
			if (!fragment) return false;
			const matches = commandNames.filter((name) => name.startsWith(fragment));
			if (matches.length === 0) return false;
			if (matches.length === 1) {
				setInput(`${matches[0]} `);
			} else {
				void append({ kind: 'output', text: matches.join('   ') });
			}
			return true;
		}

		if (tokens[0].toLowerCase() === 'open' && tokens.length <= 2) {
			const fragment = hasTrailingSpace ? '' : (tokens[1] ?? '').toLowerCase();
			const targets = [
				'projects',
				'terminal',
				'arcade',
				'snake',
				'2048',
				'breakout',
				'site',
				'github',
				'linkedin',
				'blog',
				...projects.map((project) => project.name)
			];
			const matches = targets.filter((target) => target.toLowerCase().startsWith(fragment));
			if (matches.length === 0) return false;
			if (matches.length === 1) {
				setInput(`open ${matches[0]}`);
			} else {
				void append({ kind: 'output', text: matches.join('   ') });
			}
			return true;
		}

		return false;
	}

	function handleKeydown(event: KeyboardEvent) {
		requestAnimationFrame(syncSelection);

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

		if (event.key === 'Tab') {
			if (event.shiftKey) return;
			if (completeInput()) event.preventDefault();
		}
	}
</script>

<div class="terminal-app" bind:this={terminalEl}>
	<div class="terminal-output" bind:this={outputEl}>
		<div class="terminal-history" aria-live="polite">
			{#each lines as line, index (index)}
				{#if line.kind === 'command'}
					<div class="terminal-line terminal-command">
						<span class="terminal-prompt">{prompt}</span>
						<span>{line.text}</span>
					</div>
				{:else}
					<div class="terminal-line" class:terminal-error={line.kind === 'error'}>{line.text}</div>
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
					oninput={syncSelection}
					onkeyup={syncSelection}
					onclick={syncSelection}
					onselect={syncSelection}
					onfocus={syncSelection}
					onscroll={syncSelection}
					autocomplete="off"
					autocapitalize="off"
					autocorrect="off"
					spellcheck="false"
				/>
			</span>
		</form>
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

	.terminal-form {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.1rem;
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
