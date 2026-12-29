const IST = 5.5 * 60 * 60 * 1000;

// "2027-01-08" -> the last moment of that day in India
export const endOfDayIST = (day) => new Date(`${day}T23:59:59.999+05:30`);

export const todayIST = (now = new Date()) => new Date(now.getTime() + IST).toISOString().slice(0, 10);

export function isRealDate(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

export function ageOn(dob, today = todayIST()) {
  const [y, m, d] = dob.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}
