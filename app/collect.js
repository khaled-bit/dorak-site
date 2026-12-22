// Day-by-day collection from cafés (backend/029_collect.sql). Players pay the café in cash, so
// the platform admin charges each café its share of that day's app bookings and marks the day
// collected. Uses live, cloudData, identity, syncAction, head, sec, btn, I, money (share.js),
// tenantName, escapeText, demoLog (tenants.js) and cafeName.
const dayFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { timeZone: "Africa/Cairo", weekday: "long", day: "numeric", month: "long" });
const hourFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { timeZone: "Africa/Cairo", hour: "numeric", minute: "2-digit" });
const demoBook = (day, cafe, handle, h, hours, seats, price, pct) => ({
  day, cafe, id: day + cafe + handle, starts: day + "T" + String(h - 2).padStart(2, "0") + ":00:00Z", hours, seats, state: "done",
  handle, price_egp: price, pct, share_cents: Math.round(price * pct), collected: false,
});
const demoBookings = [
  demoBook("2026-12-21", 0, "سامي", 18, 2, 2, 120, 10),
  demoBook("2026-12-21", 0, "ماجد", 20, 1, 4, 90, 10),
  demoBook("2026-12-21", 1, "منى", 16, 3, 2, 210, 15),
  demoBook("2026-12-20", 0, "يوسف", 18, 2, 2, 120, 10),
  demoBook("2026-12-20", 1, "هدى", 20, 2, 4, 180, 15),
];
const bookRows = () => (live() ? (cloudData?.adminBookings ?? []) : demoBookings);
const rowDays = () => {
  const days = new Map();
  for (const r of bookRows()) {
    if (!days.has(r.day)) days.set(r.day, new Map());
    const cafes = days.get(r.day);
    if (!cafes.has(r.cafe)) cafes.set(r.cafe, []);
    cafes.get(r.cafe).push(r);
  }
  return [...days.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
};
const owedCents = (rows) => rows.reduce((t, r) => t + Number(r.share_cents), 0);
// What is still to collect, across every day shown.
const owedOpen = () =>
  rowDays().reduce((t, [, cafes]) => t + [...cafes.values()].reduce((s, rows) => s + (rows[0].collected ? 0 : owedCents(rows)), 0), 0);
function collectLine(r) {
  return (
    '<div class="item"><div class="grow"><h3>' + escapeText(r.handle) + "</h3><small>" + hourFmt.format(new Date(r.starts)) +
    " · " + r.hours + " ساعة · " + (r.seats > 2 ? "مالتي" : "سنجل") + "</small></div><b>" + r.price_egp + " جنيه</b></div>"
  );
}
function collectScreen() {
  const days = rowDays();
  return (
    head("التحصيل", "platform") +
    '<div class="stats">' +
    [
      [Math.round(owedOpen() / 100), "جنيه لسه"],
      [bookRows().length, "حجز"],
    ]
      .map(([n, label]) => '<div class="panel stat"><b>' + n + "</b><small>" + label + "</small></div>")
      .join("") +
    "</div>" +
    (days.length
      ? days
          .map(([day, cafes]) =>
            sec(dayFmt.format(new Date(day + "T12:00:00Z"))) +
            [...cafes.entries()]
              .map(([c, rows]) => {
                const done = rows[0].collected;
                return (
                  '<div class="panel"><div class="item"><div class="grow"><h3>' + tenantName(c) + "</h3><small>" + rows.length +
                  " حجز · " + rows[0].pct + "%</small></div><b>تحصّل " + money(owedCents(rows)) + "</b></div>" +
                  rows.map(collectLine).join("") +
                  btn(done ? "اتحصّل · رجّعه " + I("rotate-ccw") : "تم التحصيل " + I("check"), "collectDay(" + c + ",'" + day + "'," + !done + ")", done ? "link wide mid muted" : "cta") +
                  "</div>"
                );
              })
              .join(""),
          )
          .join("")
      : '<p class="sub">مفيش حجوزات.</p>')
  );
}
function collectDay(c, day, on) {
  if (live()) return syncAction(() => window.cloud.collectDay(c, day, on));
  for (const r of demoBookings) if (r.cafe === c && r.day === day) r.collected = on;
  demoLog("settle", c, { day, collected: on });
  render(false);
}
