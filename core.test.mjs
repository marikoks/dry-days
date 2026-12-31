import test from "node:test";
import assert from "node:assert/strict";
import {
  previous,
  shift,
  calendar,
  stats,
  today,
  pack,
  restore,
  valid,
  days,
} from "./core.mjs";
const end = "2026-01-03",
  y = previous(end);
function run(n, d = end) {
  const entries = {};
  while (n--) {
    entries[d] = "free";
    d = previous(d);
  }
  return entries;
}
for (const n of [1, 7, 30, 100])
  test(n + " days across dates", () => {
    const s = stats(run(n), end);
    assert.equal(s.active.count, n);
    assert.equal(s.best, n);
    assert.equal(s.completed, 0);
  });
test("consumption first", () =>
  assert.equal(stats({ [end]: "used" }, end).percent, 0));
test("consumption ends active run", () =>
  assert.equal(stats({ ...run(4, y), [end]: "used" }, end).completed, 1));
test("pending today preserves credit until midnight", () => {
  const e = run(2, y);
  assert.equal(stats(e, end).active.count, 2);
  assert.equal(stats(e, "2026-01-04").active, null);
});
test("gap, equal ties, backfill and correction", () => {
  const e = run(5),
    gap = previous(y);
  delete e[gap];
  const split = () => {
    const s = stats(e, end);
    assert.deepEqual(
      s.ranked.map((r) => r.count),
      [2, 2],
    );
    assert.equal(s.active, s.ranked[0]);
  };
  split();
  e[gap] = "free";
  assert.equal(stats(e, end).active.count, 5);
  e[gap] = "used";
  split();
});
test("top three include latest active tied run once", () => {
  const e = run(11);
  for (const d of ["2026-01-01", "2025-12-29", "2025-12-26"]) delete e[d];
  const s = stats(e, end);
  assert.deepEqual(
    s.ranked.slice(0, 3).map((r) => r.end),
    ["2026-01-03", "2025-12-31", "2025-12-28"],
  );
});
test("month and lifetime metrics exclude unrecorded and future", () => {
  const e = { ...run(4, y), [end]: "used", "2026-01-04": "free" };
  const m = stats(e, end, "2026-01");
  assert.deepEqual([m.percent, m.best, m.missing], [66.7, 2, 0]);
  assert.equal(stats(e, end).percent, 80);
  assert.equal(stats(e, end).best, 4);
  assert.equal(stats({}, end, "2026-01").percent, null);
  assert.equal(stats({}, end, "2026-01").missing, 3);
});
test("month navigation and weekdays", () => {
  assert.equal(shift("2025-12", 1), "2026-01");
  assert.equal(shift("2026-01", -1), "2025-12");
  assert.equal(calendar("2026-12")[2], "2026-12-01");
  assert.equal(calendar("2024-02").at(-1), "2024-02-29");
  assert.equal(days("2025-02"), 28);
  assert.equal(days("2100-02"), 28);
  assert.equal(previous("2024-03-01"), "2024-02-29");
});
test("New York midnight and both DST transitions", () => {
  for (const [stamp, d] of [
    ["2026-01-01T04:59Z", "2025-12-31"],
    ["2026-01-01T05:00Z", "2026-01-01"],
    ["2026-03-08T07:00Z", "2026-03-08"],
    ["2026-03-09T04:00Z", "2026-03-09"],
    ["2026-11-01T05:30Z", "2026-11-01"],
    ["2026-11-01T06:30Z", "2026-11-01"],
  ])
    assert.equal(today(new Date(stamp)), d);
});
test("JSON round trip", () => {
  const s = { entries: run(100), theme: "light" };
  assert.deepEqual(restore(JSON.stringify(pack(s)), end), s);
});
test("invalid, duplicate, future or corrupt data rejected", () => {
  assert(!valid("2026-01-04", end));
  assert.throws(() => restore("{", end));
  for (const entries of [
    [
      [end, "free"],
      [end, "used"],
    ],
    [["2025-02-29", "free"]],
    [["2027-01-01", "free"]],
    [[end, "maybe"]],
    null,
  ])
    assert.throws(() =>
      restore(
        JSON.stringify({ ...pack({ entries: {}, theme: "dark" }), entries }),
        end,
      ),
    );
});
test("2027 rollover and future previews never award credit", () => {
  const last = "2026-12-31";
  assert.equal(shift("2026-12", 1), "2027-01");
  assert.equal(calendar("2027-01")[5], "2027-01-01");
  assert.equal(calendar("2028-02").at(-1), "2028-02-29");
  assert.equal(shift("2099-12", 1), "2100-01");
  assert.equal(stats(run(2, last), last, "2027-01").missing, 0);
  assert.equal(valid("2027-01-01", last), false);
  assert.equal(stats(run(2, last), "2027-01-01").active.count, 2);
  assert.equal(stats(run(2, last), "2027-01-02").active, null);
});
