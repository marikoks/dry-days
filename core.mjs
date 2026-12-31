const eastern = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export function today(now = new Date()) {
  const p = Object.fromEntries(
    eastern.formatToParts(now).map((x) => [x.type, x.value]),
  );
  return [p.year, p.month, p.day].join("-");
}
export const pad = (n) => String(n).padStart(2, "0");
// Calendar arithmetic uses civil dates only, never elapsed milliseconds.
export function days(m) {
  const [y, n] = m.split("-").map(Number);
  return [
    31,
    y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ][n - 1];
}
export function shift(m, k) {
  const [y, n] = m.split("-").map(Number),
    i = y * 12 + n - 1 + k;
  return Math.floor(i / 12) + "-" + pad((i % 12) + 1);
}
export function previous(d) {
  const m = d.slice(0, 7),
    n = +d.slice(-2);
  if (n > 1) return m + "-" + pad(n - 1);
  const last = shift(m, -1);
  return last + "-" + days(last);
}
export function calendar(m) {
  const [y, n] = m.split("-").map(Number);
  return [
    ...Array(new Date(y, n - 1, 1, 12).getDay()).fill(null),
    ...Array.from({ length: days(m) }, (_, i) => m + "-" + pad(i + 1)),
  ];
}
export function valid(d, end) {
  return (
    typeof d === "string" &&
    /^[1-9]\d{3}-(0[1-9]|1[012])-(0[1-9]|[12]\d|3[01])$/.test(d) &&
    +d.slice(-2) <= days(d.slice(0, 7)) &&
    d <= end
  );
}
export function stats(entries, end, prefix = "") {
  const runs = [];
  let free = 0,
    used = 0,
    last;
  for (const d of Object.keys(entries).sort()) {
    if (d > end || !d.startsWith(prefix)) continue;
    if (entries[d] === "used") {
      used++;
      continue;
    }
    if (entries[d] !== "free") continue;
    free++;
    if (last?.end !== previous(d)) {
      last = { start: d, count: 0 };
      runs.push(last);
    }
    last.end = d;
    last.count++;
  }
  const active =
    last && (last.end === end || (!entries[end] && last.end === previous(end)))
      ? last
      : null;
  const ranked = [...runs].sort(
    (a, b) => b.count - a.count || b.end.localeCompare(a.end),
  );
  const elapsed =
    prefix.length === 7
      ? calendar(prefix).filter((d) => d && d <= end).length
      : 0;
  return {
    runs,
    ranked,
    active,
    free,
    used,
    missing: Math.max(0, elapsed - free - used),
    percent:
      free + used ? Math.round((1000 * free) / (free + used)) / 10 : null,
    best: ranked[0]?.count || 0,
    completed: runs.length - Number(!!active),
  };
}
export function pack({ entries, theme }) {
  return {
    app: "Dry Days",
    version: 1,
    theme,
    entries: Object.entries(entries).sort(([a], [b]) => a.localeCompare(b)),
  };
}
export function restore(raw, end) {
  const b = JSON.parse(raw),
    entries = {};
  if (
    b?.app !== "Dry Days" ||
    b.version !== 1 ||
    !["dark", "light"].includes(b.theme) ||
    !Array.isArray(b.entries)
  )
    throw Error();
  for (const pair of b.entries) {
    if (!Array.isArray(pair) || pair.length !== 2) throw Error();
    const [d, v] = pair;
    if (!valid(d, end) || entries[d] || !["free", "used"].includes(v))
      throw Error();
    entries[d] = v;
  }
  return { theme: b.theme, entries };
}
