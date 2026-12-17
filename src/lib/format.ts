const dateFormatter = new Intl.DateTimeFormat('en-GB', {
	day: 'numeric',
	month: 'long',
	year: 'numeric',
	timeZone: 'UTC'
});

const monthYearFormatter = new Intl.DateTimeFormat('en-GB', {
	month: 'long',
	year: 'numeric',
	timeZone: 'UTC'
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
	dateStyle: 'long',
	timeStyle: 'short',
	timeZone: 'UTC'
});

const relativeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

export function formatDate(date: string | Date): string {
	const value = typeof date === 'string' ? new Date(`${date}T00:00:00Z`) : date;
	return dateFormatter.format(value);
}

export function formatMonthYear(date: string | Date): string {
	const value = typeof date === 'string' ? new Date(date) : date;
	return monthYearFormatter.format(value);
}

export function formatDateTime(date: string | Date): string {
	const value = typeof date === 'string' ? new Date(date) : date;
	return `${dateTimeFormatter.format(value)} UTC`;
}

export function formatRelativeTime(date: string | Date, now: number = Date.now()): string {
	const value = typeof date === 'string' ? new Date(date) : date;
	const delta = value.getTime() - now;
	const absolute = Math.abs(delta);

	if (!Number.isFinite(delta)) return '';
	if (absolute < MINUTE) return 'just now';
	if (absolute < HOUR) return relativeFormatter.format(Math.round(delta / MINUTE), 'minute');
	if (absolute < DAY) return relativeFormatter.format(Math.round(delta / HOUR), 'hour');
	if (absolute < MONTH) return relativeFormatter.format(Math.round(delta / DAY), 'day');
	if (absolute < YEAR) return relativeFormatter.format(Math.round(delta / MONTH), 'month');
	return relativeFormatter.format(Math.round(delta / YEAR), 'year');
}
