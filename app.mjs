import {
  today,
  calendar,
  shift,
  stats,
  pack,
  restore,
  valid,
  pad,
} from "./core.mjs";
import { open, save, read } from "./store.mjs";
const $ = (s) => document.querySelector(s),
  click = (id, fn) => ($("#" + id).onclick = fn);
const dialog = $("dialog"),
  toast = $("aside"),
  article = $("article"),
  main = $("main");
let data,
  day = today(),
  month = day.slice(0, 7),
  timer,
  busy = false;
const channel =
  typeof BroadcastChannel === "function"
    ? new BroadcastChannel("dry-days")
    : null;
const labels = { free: "Alcohol-Free", used: "Consumed Alcohol" };
const format = (
  d,
  opts = { month: "short", day: "numeric", year: "numeric" },
) =>
  new Date(d + "T12:00:00Z").toLocaleDateString("en-US", {
    ...opts,
    timeZone: "UTC",
  });
const heading = (m) => format(m + "-01", { year: "numeric", month: "long" });
const duration = (n) => n + " " + (n === 1 ? "day" : "days");
const rate = (s) => (s.percent === null ? "—" : s.percent + "%");
function notice(text, undo) {
  clearTimeout(timer);
  toast.hidden = false;
  toast.textContent = text;
  if (undo) {
    const btn = document.createElement("button");
    btn.textContent = "Undo";
    btn.onclick = undo;
    toast.append(btn);
  }
  timer = setTimeout(() => (toast.hidden = true), undo ? 7500 : 4500);
}
function sheet(title, content, actions) {
  dialog.close();
  dialog.innerHTML = '<h2 id="title">' + title + "</h2>" + content;
  for (const [label, fn, cls] of [...actions, ["Cancel"]]) {
    const b = document.createElement("button");
    b.textContent = label;
    b.className = cls || "";
    b.onclick = () => {
      dialog.close();
      fn?.();
    };
    dialog.append(b);
  }
  dialog.showModal();
}
async function commit(change, success) {
  if (busy) return;
  busy = true;
  try {
    data = await save(data.revision, change);
    channel?.postMessage("refresh");
    toast.hidden = true;
    render();
    success?.();
  } catch {
    busy = false;
    await refresh();
    notice("Could not save. Check storage and try again.");
  } finally {
    busy = false;
  }
}
function record(d, value, undo = false) {
  if (!valid(d, today())) return;
  const before = data.entries[d];
  if (before === value) return;
  const best = stats(data.entries, day).best;
  const apply = () =>
    commit(
      (s) => {
        if (!valid(d, today())) throw Error();
        if (value) s.entries[d] = value;
        else delete s.entries[d];
      },
      () => {
        const newBest = stats(data.entries, day).best;
        const rev = data.revision;
        notice(
          undo
            ? "Change undone"
            : newBest > best
              ? "✦ New personal record · " + duration(newBest)
              : value
                ? labels[value] + " saved"
                : "Entry cleared",
          undo
            ? null
            : () => {
                if (rev === data.revision) record(d, before, true);
              },
        );
      },
    );
  if (!undo && before && d < today()) {
    sheet(
      format(d),
      "<p>Change " +
        labels[before] +
        " to " +
        (labels[value] || "Unrecorded") +
        "?</p>",
      [["Confirm change", apply, "danger"]],
    );
  } else apply();
}
function edit(d) {
  if (!valid(d, today())) return;
  sheet(format(d), "<p>" + (labels[data.entries[d]] || "Unrecorded") + "</p>", [
    ["Alcohol-Free", () => record(d, "free"), "green"],
    ["Consumed Alcohol", () => record(d, "used")],
    ["Clear Entry", () => record(d), "danger"],
  ]);
  const buttons = dialog.querySelectorAll("button");
  buttons[2].disabled = !data.entries[d];
}
function render() {
  dialog.close();
  const { entries, theme } = data;
  document.documentElement.dataset.theme = theme;
  $("meta[name=theme-color]").content =
    theme === "light" ? "#eef4f8" : "#09121f";
  const s = stats(entries, day),
    a = s.active,
    n = a?.count || 0,
    v = entries[day];
  const goal = s.best + 1;
  $("#hero").innerHTML =
    '<h2>Current Alcohol-Free Streak</h2><div id="count">' +
    n +
    " <b>" +
    (n === 1 ? "day" : "days") +
    "</b></div><div>" +
    (a ? "Since " + format(a.start) : "No active streak") +
    '</div><div class="status ' +
    (v || "") +
    '">' +
    (v
      ? (v === "free" ? "✓ " : "− ") + labels[v] + " today"
      : "○ Today unconfirmed") +
    "</div>" +
    (s.best
      ? '<div class="goal"><progress max="' +
        goal +
        '" value="' +
        n +
        '" aria-label="Progress to new record"></progress>' +
        duration(goal - n) +
        " to a new record</div>"
      : "");
  $("#records").innerHTML = ["Gold", "Silver", "Bronze"]
    .map((medal, i) => {
      const r = s.ranked[i];
      return (
        '<section><div class="rank"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v5c0 9-12 9-12 0ZM6 5H2q0 7 6 7m10-7h4q0 7-6 7m-4 3v5m-5 1h10"/></svg>' +
        ["1st", "2nd", "3rd"][i] +
        "</div><strong>" +
        (r ? duration(r.count) : "—") +
        "</strong><small>" +
        (r
          ? format(r.start) +
            "<br>" +
            format(r.end) +
            (r === a ? "<br><em>Ongoing</em>" : "")
          : "No record") +
        "</small></section>"
      );
    })
    .join("");
  $("#date").textContent = format(day, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  for (const k in labels)
    $("#" + k).setAttribute("aria-pressed", String(k === v));
  $("#theme").textContent =
    "Switch to " + (theme === "dark" ? "light" : "dark") + " mode";
  $("#last").textContent =
    "Last backup requested · " +
    (data.last
      ? new Date(data.last).toLocaleString("en-US", {
          timeZone: "America/New_York",
        })
      : "Never");
  $("#recovery").hidden = !data.recovery;
  drawMonth();
  if (!article.hidden) historyView(s);
}
function drawMonth() {
  $("#month").textContent = heading(month);
  $("#prev").disabled = month === "1000-01";
  $("#next").disabled = month === "9999-12";
  const grid = $("#grid");
  grid.innerHTML = "Sun Mon Tue Wed Thu Fri Sat"
    .split(" ")
    .map((w) => "<small>" + w + "</small>")
    .join("");
  for (const d of calendar(month)) {
    if (!d) {
      grid.append(document.createElement("span"));
      continue;
    }
    const b = document.createElement("button"),
      v = data.entries[d];
    b.disabled = d > day;
    b.className = v || "";
    if (day === d) b.setAttribute("aria-current", "date");
    b.setAttribute(
      "aria-label",
      format(d) + ", " + (b.disabled ? "Future" : labels[v] || "Unrecorded"),
    );
    b.innerHTML =
      +d.slice(-2) +
      "<i>" +
      (b.disabled ? "" : v === "free" ? "✓" : v === "used" ? "−" : "·") +
      "</i>";
    b.onclick = () => edit(d);
    grid.append(b);
  }
  if (month > day.slice(0, 7)) {
    $("#summary").innerHTML =
      "<h2>Upcoming month</h2><p>You can log each day when it arrives in New York.</p>";
    return;
  }
  const s = stats(data.entries, day, month);
  $("#summary").innerHTML =
    "<h2>Monthly summary <b>" +
    rate(s) +
    "</b></h2><p>" +
    (s.percent === null
      ? "No entries this month"
      : "Alcohol-free share of recorded days") +
    '</p><progress aria-label="Alcohol-free percentage" value="' +
    (s.percent || 0) +
    '" max="100"></progress><div class="metrics">' +
    metric(s.free, "Free") +
    metric(s.used, "Consumed") +
    metric(s.missing, "Unrecorded") +
    metric(s.best, "Best streak") +
    "</div>";
}
function metric(n, label) {
  return "<div><strong>" + n + "</strong><small>" + label + "</small></div>";
}
function historyView(s) {
  const dates = Object.keys(data.entries)
    .filter((d) => d <= day)
    .sort()
    .reverse();
  function table(len, title) {
    const groups = {};
    for (const d of dates) {
      const k = d.slice(0, len);
      (groups[k] ??= {})[d] = data.entries[d];
    }
    const keys = Object.keys(groups).sort().reverse();
    return (
      "<section><h2>" +
      title +
      "</h2><table><thead><tr><th>Period</th><th>Free</th><th>Consumed</th><th>Free %</th><th>Best</th></tr></thead><tbody>" +
      keys
        .map((k) => {
          const t = stats(groups[k], day, k);
          return (
            "<tr><td>" +
            (len === 4
              ? k
              : format(k + "-01", { month: "short", year: "numeric" })) +
            "</td><td>" +
            t.free +
            "</td><td>" +
            t.used +
            "</td><td>" +
            rate(t) +
            "</td><td>" +
            t.best +
            "</td></tr>"
          );
        })
        .join("") +
      "</tbody></table></section>"
    );
  }
  article.innerHTML =
    '<section><h2>Lifetime history</h2><div class="metrics">' +
    metric(s.free, "Free") +
    metric(s.used, "Consumed") +
    metric(rate(s), "Free %") +
    "</div><p>Longest streak · " +
    duration(s.best) +
    "<br>Completed streaks · " +
    s.completed +
    "</p></section>" +
    (dates.length
      ? table(4, "By year") +
        table(7, "By month") +
        "<section><h2>Streaks</h2>" +
        s.runs
          .slice()
          .reverse()
          .map(
            (r) =>
              "<p>" +
              format(r.start) +
              " – " +
              format(r.end) +
              "<br><b>" +
              duration(r.count) +
              (r === s.active ? " · Ongoing" : "") +
              "</b></p>",
          )
          .join("") +
        "</section>"
      : "<p>Log a day to begin your history.</p>");
}
function move(k) {
  const m = shift(month, k);
  if (valid(m + "-01", "9999-12-31")) {
    month = m;
    drawMonth();
  }
}
click("month", () => {
  sheet(
    "Go to month",
    '<label>Month<select id="pick">' +
      Array.from(
        { length: 12 },
        (_, i) =>
          '<option value="' +
          pad(i + 1) +
          '">' +
          format("2000-" + pad(i + 1) + "-01", { month: "long" }) +
          "</option>",
      ).join("") +
      '</select></label><label>Year<input id="year" type="number" inputmode="numeric" min="1000" max="9999" required></label><p id="error" role="alert"></p>',
    [
      [
        "Show month",
        () => {
          const m = $("#year").value + "-" + $("#pick").value;
          if (!valid(m + "-01", "9999-12-31")) {
            dialog.showModal();
            $("#error").textContent =
              "Enter a four-digit year from 1000 to 9999.";
            return false;
          }
          month = m;
          drawMonth();
        },
      ],
    ],
  );
  $("#pick").value = month.slice(-2);
  $("#year").value = month.slice(0, 4);
});
click("next", () => move(1));
click("prev", () => move(-1));
click("today", () => {
  month = day.slice(0, 7);
  drawMonth();
});
let start;
$("#grid").ontouchstart = (e) => (start = e.touches[0]);
$("#grid").ontouchend = (e) => {
  if (!start) return;
  const t = e.changedTouches[0],
    dx = t.clientX - start.clientX;
  if (
    Math.abs(dx) > 60 &&
    Math.abs(dx) > 2 * Math.abs(t.clientY - start.clientY)
  ) {
    if (e.cancelable) e.preventDefault();
    move(dx < 0 ? 1 : -1);
  }
  start = null;
};
click("history", () => {
  if (!data) return;
  toast.hidden = true;
  article.hidden = !article.hidden;
  main.hidden = !article.hidden;
  $("#history span").textContent = article.hidden ? "History" : "Home";
  render();
  scrollTo(0, 0);
});
for (const k in labels)
  click(k, () => {
    roll();
    month = day.slice(0, 7);
    drawMonth();
    record(day, k);
  });
click("theme", () =>
  commit((s) => (s.theme = s.theme === "dark" ? "light" : "dark")),
);
function download(name, contents, type = "application/json") {
  const a = document.createElement("a");
  const url = URL.createObjectURL(new Blob([contents], { type }));
  a.href = url;
  a.download = "dry-days-" + day + "-" + name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
click("backup", () => {
  download("backup.json", JSON.stringify(pack(data)));
  commit(
    (s) => (s.last = Date.now()),
    () => notice("Check that your backup was saved."),
  );
});
click("csv", () =>
  download(
    "history.csv",
    "Date,Status\r\n" +
      pack(data)
        .entries.map(([d, v]) => d + "," + labels[v])
        .join("\r\n"),
    "text/csv",
  ),
);
click("recovery", () =>
  download("recovery.json", JSON.stringify(data.recovery)),
);
click("import", () => $("#file").click());
$("#file").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    if (f.size > 10000000) throw Error();
    const incoming = restore(await f.text(), today());
    sheet(
      "Replace your entries?",
      "<p>Restore " +
        Object.keys(incoming.entries).length +
        " entries and the saved appearance. Your current entries will be kept as the latest pre-restore backup on this device.</p>",
      [
        [
          "Replace entries",
          () =>
            commit(
              (s) => {
                if (Object.keys(s.entries).length) s.recovery = pack(s);
                Object.assign(s, incoming);
              },
              () => notice("Backup restored"),
            ),
          "danger",
        ],
      ],
    );
  } catch {
    notice("Invalid backup. No changes made.");
  }
};
click("delete", () =>
  sheet(
    "Delete all records?",
    "<p>This permanently clears all entries and the pre-restore backup on this device. Save a JSON backup first.</p>",
    [
      [
        "Delete permanently",
        () =>
          commit(
            (s) => {
              s.entries = {};
              delete s.recovery;
              delete s.last;
            },
            () => notice("Records deleted"),
          ),
        "danger",
      ],
    ],
  ),
);
function roll() {
  const now = today();
  if (now !== day && data) {
    if (month === day.slice(0, 7)) month = now.slice(0, 7);
    day = now;
    toast.hidden = true;
    render();
  }
}
async function refresh() {
  if (!data || busy) return;
  roll();
  try {
    const latest = await read();
    if (latest.revision !== data.revision) {
      data = latest;
      toast.hidden = true;
      render();
    }
  } catch {
    notice("Storage unavailable. Reopen Dry Days.");
  }
}
if (channel) channel.onmessage = refresh;
for (const event of ["pageshow", "focus"])
  window.addEventListener(event, refresh);
document.addEventListener("visibilitychange", refresh);
setInterval(roll, 1000);
try {
  data = await open();
  render();
  main.hidden = false;
} catch {
  $("footer").textContent =
    "Storage unavailable. Enable website data and reopen Dry Days.";
}
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("./sw.js", { updateViaCache: "none" })
    .then(() => navigator.serviceWorker.ready)
    .then(() => ($("#offline").textContent = "Ready offline"))
    .catch(
      () =>
        ($("#offline").textContent = "Offline setup failed. Reload online."),
    );
} else $("#offline").textContent = "Offline access needs HTTPS or localhost.";
