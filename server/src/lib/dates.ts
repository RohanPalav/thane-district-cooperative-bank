// The bank operates in India; calendar days are interpreted in IST (UTC+05:30).
const IST_MS = 330 * 60_000;

export const dayRange = (from: string, to: string) => ({
  ...(from ? { gte: new Date(`${from}T00:00:00+05:30`) } : {}),
  ...(to ? { lte: new Date(`${to}T23:59:59.999+05:30`) } : {}),
});

export const istDay = (date: Date) => new Date(date.getTime() + IST_MS).toISOString().slice(0, 10);
