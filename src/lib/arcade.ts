export const ARCADE_GAMES = [
	{
		id: 'snake',
		title: 'Snake',
		description: 'Eat the food, grow longer, and avoid the walls and yourself.',
		controls: 'Arrows / WASD · Space to pause'
	},
	{
		id: '2048',
		title: '2048',
		description: 'Slide and merge matching tiles to reach 2048.',
		controls: 'Arrows / WASD / swipe'
	},
	{
		id: 'breakout',
		title: 'Breakout',
		description: 'Clear every brick without dropping the ball.',
		controls: 'Mouse / touch / ← → / A D · Space to pause'
	}
] as const;

export type ArcadeGame = (typeof ARCADE_GAMES)[number];
export type ArcadeGameId = ArcadeGame['id'];
export type ArcadeDirection = 'up' | 'down' | 'left' | 'right';
export type BestScores = Record<ArcadeGameId, number>;

export const DEFAULT_ARCADE_GAME: ArcadeGameId = 'snake';

export const SCORE_STORAGE_KEY = 'lymbery:arcade:v1';
export const LEGACY_SNAKE_KEY = 'lymbery-snake-best';

function emptyScores(): BestScores {
	return { snake: 0, '2048': 0, breakout: 0 };
}

function toScore(value: unknown): number {
	const numeric = typeof value === 'number' ? value : Number(value);
	return Number.isFinite(numeric) && numeric > 0 ? Math.floor(numeric) : 0;
}

export function isArcadeGameId(value: string | null): value is ArcadeGameId {
	return ARCADE_GAMES.some((game) => game.id === value);
}

export function getArcadeGame(id: ArcadeGameId): ArcadeGame {
	return ARCADE_GAMES.find((game) => game.id === id) ?? ARCADE_GAMES[0];
}

export function readBestScores(): BestScores {
	const scores = emptyScores();
	if (typeof window === 'undefined') return scores;

	try {
		const raw = window.localStorage.getItem(SCORE_STORAGE_KEY);
		if (raw) {
			const parsed = JSON.parse(raw) as Partial<Record<ArcadeGameId, unknown>> | null;
			if (parsed && typeof parsed === 'object') {
				for (const game of ARCADE_GAMES) {
					scores[game.id] = toScore(parsed[game.id]);
				}
			}
		}
	} catch {
		// Ignore storage errors (private browsing / disabled storage).
	}

	try {
		const legacySnake = toScore(window.localStorage.getItem(LEGACY_SNAKE_KEY));
		if (legacySnake > scores.snake) {
			scores.snake = legacySnake;
			writeBestScores(scores);
		}
	} catch {
		// Ignore storage errors.
	}

	return scores;
}

export function writeBestScores(scores: BestScores): void {
	try {
		window.localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(scores));
	} catch {
		// Ignore storage errors (private browsing / disabled storage).
	}
}

export function recordBestScore(
	game: ArcadeGameId,
	value: number,
	current?: BestScores
): BestScores {
	const stored = readBestScores();
	const scores = emptyScores();
	for (const item of ARCADE_GAMES) {
		scores[item.id] = Math.max(stored[item.id], current?.[item.id] ?? 0);
	}
	const nextValue = toScore(value);
	if (nextValue > scores[game]) scores[game] = nextValue;
	writeBestScores(scores);
	return scores;
}
