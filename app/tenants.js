// Super admin: the tenant (café) list and detail, and the activity log (backend/023_admin.sql).
// Cafés are free (025_free_share.sql); money is the share of paid entries, in share.js.
// Uses cafeMeta, adminSave, demoPlatform (platform.js) and the share helpers (share.js).
const adminPages = ["platform", "tenant", "share", "adminlog", "collect"];
let tenant = 0;
const stamp = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  timeZone: "Africa/Cairo",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
});
const demoAdmin = {
  managers: [
    { cafe: 0, member: "m1", email: "saif@example.com", name: "سيف" },
    { cafe: 1, member: "m2", email: "mona@example.com", name: "منى" },
  ],
  log: [
    { id: 4, at: "2026-12-21T12:30:00Z", actor: "a", action: "share", cafe: 1, detail: { cafe_pct: [null, 15] } },
    { id: 3, at: "2026-12-20T10:05:00Z", actor: "a", action: "share", cafe: null, detail: { share_pct: [8, 10], fee_pct: [2.75, 2.75], fee_egp: [3, 3] } },
    { id: 2, at: "2026-12-18T09:00:00Z", actor: "a", action: "request", cafe: 2, detail: { request: 1, name: "ليفل أب", state: "approved" } },
    { id: 1, at: "2026-12-18T09:00:00Z", actor: "a", action: "manager", cafe: 2, detail: { added: "m3" } },
  ],
};
const adminData = () =>
  live()
    ? { managers: cloudData.adminManagers ?? [], log: cloudData.adminLog ?? [] }
    : demoAdmin;
const tenantIds = () =>
  live()
    ? cloudData.cafes.map((c, i) => (c ? i : -1)).filter((i) => i >= 0)
    : Object.keys(demoPlatform.cafes).map(Number);
const tenantName = (c) => (live() ? escapeText(cloudData.cafes[c]?.name ?? "") : cafeName(c));
const tenantTag = (c) => (cafeMeta(c).status === "active" ? ["on", "شغّال"] : ["orange", "موقوف"]);
const demoLog = (action, cafe, detail) =>
  demoAdmin.log.unshift({ id: Date.now(), at: new Date().toISOString(), actor: "a", action, cafe, detail });
const adminLinks = () =>
  '<div class="stats">' +
  [
    [Math.round(owedOpen() / 100), "التحصيل", "collect"],
    [shareDefaults().share_pct + "%", "الحصة", "share"],
    [adminData().log.length, "السجل", "adminlog"],
  ]
    .map(([n, label, p]) => btn("<b>" + n + "</b><small>" + label + "</small>", "go('" + p + "')", "panel stat"))
    .join("") +
  "</div>";
function tenantList() {
  return tenantIds()
    .map((c) => {
      const m = cafeMeta(c),
        [cls, label] = tenantTag(c);
      return btn(
        '<div class="grow"><h3>' + tenantName(c) + "</h3><small>" + ratePct(c) + "%" + (ownPct(c) !== null ? " · خاصة" : "") +
          '</small></div><span class="tag ' + cls + '">' + label + "</span>" + I("chevron-left"),
        "openTenant(" + c + ")",
        "item",
      );
    })
    .join("");
}
function openTenant(c) {
  tenant = c;
  if (location.hash === "#tenant") render(false);
  else go("tenant");
}
function tenantScreen() {
  const c = tenant,
    m = cafeMeta(c),
    on = m.status === "active",
    [cls, label] = tenantTag(c),
    data = adminData(),
    boss = data.managers.filter((x) => x.cafe === c),
    rows = earnRows(c).slice(0, 4),
    t = sumRows(earnRows(c)),
    moves = data.log.filter((x) => x.cafe === c).slice(0, 4);
  return (
    head(tenantName(c), "platform") +
    '<div class="panel tenant' + (on ? "" : " off") + '"><div class="row"><h3>' + (on ? "شغّال" : "موقوف") +
    '</h3><span class="tag ' + cls + '">' + label + "</span></div>" +
    '<div class="row">' + btn(on ? "وقّف السايبر" : "شغّل السايبر", "toggleCafe(" + c + ")", "link " + (on ? "orange" : "")) + "</div></div>" +
    sec("الحصة") +
    '<form class="panel" onsubmit="saveCafeShare(event,' + c + ')">' +
    row("نسبة دورك", "<b>" + ratePct(c) + "%</b>" + (ownPct(c) !== null ? ' <span class="tag">خاصة</span>' : "")) +
    '<label for="cafePct">نسبة السايبر %</label><input id="cafePct" type="number" min="0" max="50" step="0.5" placeholder="' + shareDefaults().share_pct +
    '" value="' + (ownPct(c) ?? "") + '"><div class="row"><button class="cta">احفظ</button>' +
    (ownPct(c) !== null ? btn("الافتراضي", "saveCafeShare(null," + c + ",true)", "link") : "") + "</div></form>" +
    row("اللاعيبة دفعوا", money(t.gross)) +
    row("حصة دورك", '<b class="on">' + money(t.platform) + "</b>") +
    row("نصيب السايبر", money(t.cafe)) +
    rows.map((r) => earnLine(r, true)).join("") +
    sec("المديرين") +
    (boss.length
      ? boss
          .map(
            (x) =>
              '<div class="item"><div class="grow"><h3>' + escapeText(x.name || x.email) + '</h3><small dir="ltr">' +
              escapeText(x.email) + "</small></div>" + btn(I("x"), "dropManager(" + c + ",'" + escapeText(x.member) + "')", "link orange") + "</div>",
          )
          .join("")
      : '<p class="sub orange">من غير مدير</p>') +
    '<form class="panel" onsubmit="addManager(event,' + c + ')"><input name="email" type="email" dir="ltr" required aria-label="إيميل المدير"><button class="link">إضافة مدير ' + I("user-plus") + "</button></form>" +
    sec("آخر الحركات") +
    (moves.length ? moves.map(logLine).join("") : '<p class="sub">مفيش حركات.</p>')
  );
}
function logText(x) {
  const d = x.detail ?? {};
  if (x.action === "cafe") {
    return d.status?.[0] !== d.status?.[1] ? (d.status[1] === "suspended" ? "وقّف السايبر" : "شغّل السايبر") : "";
  }
  if (x.action === "manager") return d.added ? "ضاف مدير" : "شال مدير";
  if (x.action === "share") {
    const pct = (v) => (v == null ? "الافتراضية" : v + "%");
    return d.cafe_pct ? "نسبة دورك للسايبر " + pct(d.cafe_pct[0]) + " ← " + pct(d.cafe_pct[1]) : "نسبة دورك " + d.share_pct?.[0] + " ← " + d.share_pct?.[1] + "%";
  }
  if (x.action === "settle") return (d.collected ? "حصّل " : "رجّع تحصيل ") + (d.day ?? "");
  if (x.action === "request") return "طلب " + escapeText(d.name ?? "") + " · " + (d.state === "approved" ? "اتقبل" : "اترفض");
  return "";
}
function logLine(x) {
  return (
    '<div class="item"><div class="grow"><h3>' + logText(x) + "</h3><small>" +
    (x.cafe != null ? tenantName(x.cafe) + " · " : "") + (x.actor ? "الإدارة" : "تلقائي") + " · " + stamp.format(new Date(x.at)) + "</small></div></div>"
  );
}
function adminLogScreen() {
  const list = adminData().log.slice(0, 50);
  return head("سجل الإدارة", "platform") + (list.length ? list.map(logLine).join("") : '<p class="sub">مفيش حركات.</p>');
}
function dropManager(c, member) {
  if (!confirm("تشيل المدير ده؟")) return;
  if (live()) return syncAction(() => window.cloud.dropManager(c, member));
  demoAdmin.managers = demoAdmin.managers.filter((x) => !(x.cafe === c && x.member === member));
  demoLog("manager", c, { removed: member });
  render(false);
}
function tenantScreens() {
  return { tenant: tenantScreen, share: shareScreen, adminlog: adminLogScreen, collect: collectScreen };
}
