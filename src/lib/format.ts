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
