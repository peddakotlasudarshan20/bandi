const zone = { timeZone: 'Asia/Kolkata' };
const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const paise = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const kg = (value) => `${whole.format(value)} kg`;
export const rupees = (value) => `${value < 0 ? '−' : ''}₹${whole.format(Math.abs(value))}`;
export const perKg = (value) => `₹${paise.format(value)}`;

export const tripDay = (date) =>
  new Intl.DateTimeFormat('en-IN', { ...zone, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(date));
export const tripTime = (date) =>
  new Intl.DateTimeFormat('en-IN', { ...zone, hour: 'numeric', minute: '2-digit' }).format(new Date(date));

// For plain calendar days such as "2026-12-29", which have no time zone.
export const shortDay = (day) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(day));

export const indiaToday = (now = new Date()) => new Intl.DateTimeFormat('en-CA', zone).format(now);

// A date box and a time box, read as Indian time wherever the phone thinks it is.
export const indiaDateTime = (day, time) => (day && time ? `${day}T${time}:00+05:30` : undefined);

export function duration(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
