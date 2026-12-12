const DAY = 86400000;
const formatter = (options) => new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' });
const short = formatter({ day: 'numeric', month: 'short' });
const long = formatter({ weekday: 'long', day: 'numeric', month: 'long' });

export const toDay = (iso) => Date.parse(`${iso}T00:00:00Z`) / DAY;
export const fromDay = (day) => new Date(day * DAY).toISOString().slice(0, 10);
export const shortDate = (iso) => short.format(new Date(`${iso}T00:00:00Z`));
export const longDate = (iso) => long.format(new Date(`${iso}T00:00:00Z`));

// Today in the phone's own time zone.
export function today() {
  const now = new Date();
  return fromDay(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);
}

export const amount = (n, unit) => `${n.toFixed(1)}${unit === '%' ? '' : ' '}${unit}`;
