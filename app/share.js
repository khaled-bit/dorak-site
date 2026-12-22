// Free cafés and Dorak's share of each paid tournament entry (backend/025_free_share.sql).
// The super admin sets the default percentage and the payment fee model, and may give one café
// its own percentage. A café owner sees their own percentage and earnings, read only.
// Uses cafeName, assignedCafe, identity, live, cloudData, syncAction, head, sec, row, btn, I,
// tenantIds, tenantName, openTenant and demoLog (tenants.js).
const demoShare = { share_pct: 10, fee_pct: 2.75, fee_egp: 3, own: { 1: 15 } };
// Same rule as hold_entry: the platform gets pct of the entry, the payment fee comes out of the
// café's part, the café gets the rest.
function splitEntry(amount, pct, set) {
  const platform = Math.round((amount * pct) / 100),
    fee = pct >= 100 ? 0 : Math.min(amount - platform, Math.round((amount * set.fee_pct) / 100 + set.fee_egp * 100));
  return { platform, fee, cafe: amount - platform - fee };
}
const demoEarn = (cafe, cup, title, entries, fee, pct) => {
  const s = splitEntry(fee * 100, pct, demoShare);
  return {
    cafe, cup, title, scope: "cafe", starts: "2026-12-15T17:00:00Z", entries, share_pct: pct,
    gross_cents: entries * fee * 100, platform_cents: entries * s.platform, fee_cents: entries * s.fee, cafe_cents: entries * s.cafe,
  };
};
const demoEarnings = [
  demoEarn(0, 10, "كأس FC الكبير", 16, 50, 10),
  demoEarn(0, 11, "تحدي Tekken", 8, 40, 10),
  demoEarn(1, 12, "كأس Call of Duty", 12, 50, 15),
];
const money = (cents) => {
  const v = cents / 100;
  return (Number.isInteger(v) ? v : v.toFixed(2).replace(/0$/, "")) + " جنيه";
};
const shareDefaults = () => (live() ? (cloudData?.shareSettings?.[0] ?? { share_pct: 10, fee_pct: 2.75, fee_egp: 3 }) : demoShare);
const ownPct = (c) => (live() ? cloudData?.cafeShares?.find((x) => x.cafe === c)?.pct : demoShare.own[c]) ?? null;
function ratePct(c) {
  if (live() && !identity?.admin) return cloudData?.ownShare?.[c]?.share_pct ?? shareDefaults().share_pct;
  return ownPct(c) ?? shareDefaults().share_pct;
}
const earnRows = (c = null) => (live() ? (cloudData?.earnings ?? []) : demoEarnings).filter((r) => c === null || r.cafe === c);
const sumRows = (rows) =>
  rows.reduce(
    (t, r) => ({
      entries: t.entries + Number(r.entries),
      gross: t.gross + Number(r.gross_cents),
      platform: t.platform + Number(r.platform_cents),
      fee: t.fee + Number(r.fee_cents),
      cafe: t.cafe + Number(r.cafe_cents),
    }),
    { entries: 0, gross: 0, platform: 0, fee: 0, cafe: 0 },
  );
const earnLine = (r, admin) =>
  '<div class="item"><div class="grow"><h3>' + escapeText(r.title) + "</h3><small>" + r.entries + " لاعب" +
  (admin ? " · " + r.share_pct + "%" : "") + "</small></div><b>" + money(admin ? r.platform_cents : r.cafe_cents) + "</b></div>";
// Café owner: the percentage and what the café gets, read only.
function earningsPanel() {
  const c = assignedCafe(),
    rows = earnRows(c),
    t = sumRows(rows);
  return (
    sec("الأرباح") +
    '<div class="panel">' +
    row("نسبة دورك", ratePct(c) + "%") +
    row("اللاعيبة دفعوا", money(t.gross)) +
    row("نصيب السايبر", '<b class="on">' + money(t.cafe) + "</b>") +
    "</div>" +
    rows.slice(0, 4).map((r) => earnLine(r, false)).join("")
  );
}
// Super admin: the default percentage, the fee model, totals and each café's percentage.
function shareScreen() {
  const s = shareDefaults(),
    t = sumRows(earnRows());
  return (
    head("الحصة", "platform") +
    '<div class="stats">' +
    [
      [Math.round(t.platform / 100), "جنيه حصة دورك"],
      [Math.round(t.cafe / 100), "جنيه للسايبرات"],
      [t.entries, "لاعب دفعوا"],
    ]
      .map(([n, label]) => '<div class="panel stat"><b>' + n + "</b><small>" + label + "</small></div>")
      .join("") +
    "</div>" +
    '<form class="panel" onsubmit="saveShare(event)">' +
    '<label for="shPct">نسبة دورك %</label><input id="shPct" type="number" min="0" max="50" step="0.5" required value="' + s.share_pct + '">' +
    '<label for="shFeePct">رسوم الدفع %</label><input id="shFeePct" type="number" min="0" max="10" step="0.01" required value="' + s.fee_pct + '">' +
    '<label for="shFeeEgp">رسوم الدفع جنيه</label><input id="shFeeEgp" type="number" min="0" max="20" step="0.5" required value="' + s.fee_egp + '">' +
    '<button class="cta">احفظ</button></form>' +
    sec("السايبرات") +
    tenantIds()
      .map((c) => {
        const mine = sumRows(earnRows(c));
        return btn(
          '<div class="grow"><h3>' + tenantName(c) + "</h3><small>" + ratePct(c) + "%" + (ownPct(c) !== null ? " · خاصة" : "") +
            "</small></div><b>" + money(mine.platform) + "</b>" + I("chevron-left"),
          "openTenant(" + c + ")",
          "item",
        );
      })
      .join("")
  );
}
function saveShare(ev) {
  ev.preventDefault();
  const pct = Number(ev.target.shPct.value),
    feePct = Number(ev.target.shFeePct.value),
    feeEgp = Number(ev.target.shFeeEgp.value);
  if (!(pct >= 0 && pct <= 50 && feePct >= 0 && feePct <= 10 && feeEgp >= 0 && feeEgp <= 20)) return;
  if (live()) return syncAction(() => window.cloud.setShare(pct, feePct, feeEgp));
  demoLog("share", null, {
    share_pct: [demoShare.share_pct, pct],
    fee_pct: [demoShare.fee_pct, feePct],
    fee_egp: [demoShare.fee_egp, feeEgp],
  });
  Object.assign(demoShare, { share_pct: pct, fee_pct: feePct, fee_egp: feeEgp });
  render(false);
}
// One café's own percentage. An empty box, or the reset button, goes back to the default.
function saveCafeShare(ev, c, reset) {
  ev?.preventDefault();
  const raw = reset ? "" : document.querySelector("#cafePct")?.value.trim();
  const pct = raw === "" || raw == null ? null : Number(raw);
  if (pct !== null && !(pct >= 0 && pct <= 50)) return;
  if (live()) return syncAction(() => window.cloud.setCafeShare(c, pct));
  demoLog("share", c, { cafe_pct: [ownPct(c), pct] });
  if (pct === null) delete demoShare.own[c];
  else demoShare.own[c] = pct;
  render(false);
}
