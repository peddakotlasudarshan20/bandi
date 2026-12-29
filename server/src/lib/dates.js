const DAY = 24 * 60 * 60 * 1000;

// Calendar day in India as YYYY-MM-DD. Servers usually run in UTC, where
// "today" is wrong for the first five and a half hours of an Indian day.
export const indiaDay = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date);

export const daysAgo = (days, from = new Date()) => indiaDay(new Date(from.getTime() - days * DAY));
export const daysAhead = (days) => new Date(Date.now() + days * DAY);
