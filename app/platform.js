// Platform layer: the super admin screen, each café's own points system, and café enrollment.
// Live mode reads cloudData (backend/009_platform.sql); demo mode keeps sample rows in memory.
const shortDate = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  timeZone: "Africa/Cairo",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const isoDay = (d) => d.toISOString().slice(0, 10);
const today = () => isoDay(new Date());
const demoPlatform = {
  cafes: {
    0: { status: "active" },
    1: { status: "active" },
    2: { status: "active" },
  },
  requests: [
    { id: 1, name: "جيم ستيشن", city: 0, area: "المعادي", phone: "01012345678", stations: 6, state: "pending" },
  ],
  loyalty: { 0: { per_hour: 10, per_cup: 50 }, 1: { per_hour: 15, per_cup: 40 }, 2: { per_hour: 10, per_cup: 60 } },
  rewards: [
    { id: 1, cafe: 0, title: "ساعة سنجل مجانًا", cost: 200, active: true },
    { id: 2, cafe: 0, title: "مشروب ساقع", cost: 60, active: true },
    { id: 3, cafe: 1, title: "ساعة مالتي مجانًا", cost: 300, active: true },
    { id: 4, cafe: 2, title: "ساعة سنجل مجانًا", cost: 220, active: true },
  ],
  points: [{ cafe: 0, player: "demo-player", delta: 240 }, { cafe: 0, player: "demo-owner", delta: 90 }],
  redemptions: [],
};
const P = () => (live() ? cloudData : demoPlatform);
function cafeMeta(c) {
  return (live() ? cloudData.cafes[c] : demoPlatform.cafes[c]) ?? {};
}
function loyaltyOf(c) {
  return (live() ? cloudData.loyalty?.find((x) => x.cafe === c) : demoPlatform.loyalty[c]) ?? { per_hour: 0, per_cup: 0 };
}
function rewardsOf(c, all = false) {
  return (P().rewards ?? []).filter((r) => r.cafe === c && (all || r.active));
}
function balanceOf(c, player = identity?.id) {
  return (P().points ?? []).filter((m) => m.cafe === c && m.player === player).reduce((n, m) => n + m.delta, 0);
}
function redemptionsOf(c, mine) {
  return (P().redemptions ?? []).filter(
    (r) => r.cafe === c && r.state === "ready" && (!mine || r.player === identity?.id),
  );
}
function requestsList() {
  return P().requests ?? [];
}
// Player side: the café's points rules, balance, rewards and ready codes (venue screen).
function pointsPanel(c) {
  const rule = loyaltyOf(c),
    rewards = rewardsOf(c);
  if (!rule.per_hour && !rule.per_cup && !rewards.length) return "";
  const balance = identity ? balanceOf(c) : 0;
  return (
    sec("نقاط " + cafeName(c)) +
    '<div class="panel points">' +
    row("كل ساعة لعب", rule.per_hour + " نقطة") +
    row("كل بطولة", rule.per_cup + " نقطة") +
    (identity ? row("رصيدك هنا", '<span class="on">' + balance + " نقطة</span>") : "") +
    "</div>" +
    redemptionsOf(c, true)
      .map(
        (r) =>
          '<div class="item reward ready">' + I("gift") + '<div class="grow"><h3>' + escapeText(r.title) +
          '</h3><small>ورّي الكود للاستقبال</small></div><b class="code">' + escapeText(r.code) + "</b></div>",
      )
      .join("") +
    rewards
      .map(
        (r) =>
          '<div class="item reward">' + I("gift") + '<div class="grow"><h3>' + escapeText(r.title) + "</h3><small>" +
          r.cost + " نقطة</small></div>" +
          (!identity
            ? btn("سجّل دخولك", "signInFor('venue')", "link")
            : balance >= r.cost
              ? btn("استبدل", "redeemReward(" + r.id + ")", "link")
              : '<small class="muted">فاضلك ' + (r.cost - balance) + "</small>") +
          "</div>",
      )
      .join("")
  );
}
async function redeemReward(id) {
  if (!identity) return signInFor("venue");
  if (live()) return syncAction(() => window.cloud.redeem(id));
  const r = demoPlatform.rewards.find((x) => x.id === id);
  if (!r || balanceOf(r.cafe) < r.cost) return render(false);
  const code = "DR " + (1000 + demoPlatform.redemptions.length * 7 + id);
  demoPlatform.redemptions.push({ id: code, cafe: r.cafe, player: identity.id, title: r.title, cost: r.cost, code, state: "ready" });
  demoPlatform.points.push({ cafe: r.cafe, player: identity.id, delta: -r.cost });
  render(false);
}
// Owner side: design the café's points system and its rewards, hand over redeemed codes.
function loyaltyScreen() {
  const c = assignedCafe(),
    rule = loyaltyOf(c);
  return (
    head("النقاط والمكافآت", "owner") +
    '<div class="label">' + cafeName(c) + "</div>" +
    '<h1 class="space">نظام النقاط</h1>' +
    '<form class="panel" onsubmit="saveRules(event)"><label for="perHour">نقاط الساعة</label><input id="perHour" type="number" min="0" max="1000" required value="' +
    rule.per_hour + '"><label for="perCup">نقاط البطولة</label><input id="perCup" type="number" min="0" max="5000" required value="' +
    rule.per_cup + '"><button class="cta">احفظ القواعد</button></form>' +
    sec("الأكواد المستنية") +
    (redemptionsOf(c).length
      ? redemptionsOf(c)
          .map(
            (r) =>
              '<div class="item reward ready"><b class="code">' + escapeText(r.code) + '</b><div class="grow"><h3>' +
              escapeText(r.title) + "</h3><small>" + r.cost + " نقطة</small></div>" +
              btn("اتسلّمت", "handOver('" + escapeText(r.id) + "')", "link") + "</div>",
          )
          .join("")
      : '<p class="sub">مفيش أكواد مستنية.</p>') +
    sec("المكافآت") +
    rewardsOf(c, true)
      .map(
        (r) =>
          '<div class="item reward' + (r.active ? "" : " off") + '">' + I("gift") + '<div class="grow"><h3>' +
          escapeText(r.title) + "</h3><small>" + r.cost + " نقطة" + (r.active ? "" : " · موقوفة") + "</small></div>" +
          btn(r.active ? "وقّفها" : "شغّلها", "toggleReward(" + r.id + "," + !r.active + ")", "link") + "</div>",
      )
      .join("") +
    '<form class="panel" onsubmit="addReward(event)"><label for="rewardTitle">مكافأة جديدة</label><input id="rewardTitle" required minlength="2" maxlength="40" placeholder="مثلًا: ساعة سنجل مجانًا"><label for="rewardCost">بكام نقطة؟</label><input id="rewardCost" type="number" min="1" max="100000" required value="100"><button class="cta">ضيف المكافأة</button></form>'
  );
}
function saveRules(ev) {
  ev.preventDefault();
  const h = Number(ev.target.perHour.value),
    k = Number(ev.target.perCup.value),
    c = assignedCafe();
  if (live()) return syncAction(() => window.cloud.saveLoyalty(c, h, k));
  demoPlatform.loyalty[c] = { per_hour: h, per_cup: k };
  render(false);
}
function addReward(ev) {
  ev.preventDefault();
  const title = ev.target.rewardTitle.value.trim(),
    cost = Number(ev.target.rewardCost.value),
    c = assignedCafe();
  if (title.length < 2) return;
  if (live()) return syncAction(() => window.cloud.addReward(c, title, cost));
  demoPlatform.rewards.push({ id: Date.now(), cafe: c, title, cost, active: true });
  render(false);
}
function toggleReward(id, active) {
  if (live()) return syncAction(() => window.cloud.setReward(id, active));
  const r = demoPlatform.rewards.find((x) => x.id === id);
  if (r) r.active = active;
  render(false);
}
function handOver(id) {
  if (live()) return syncAction(() => window.cloud.useRedemption(id));
  const r = demoPlatform.redemptions.find((x) => x.id === id);
  if (r) r.state = "used";
  render(false);
}
// Café owners apply to join; the platform admin reviews.
function joinScreen() {
  const mine = requestsList().find((r) => r.applicant === identity?.id || (demo() && r.mine));
  if (mine && mine.state === "pending")
    return (
      head("سجّل سايبرك", "account") +
      '<div class="empty panel"><div class="on">' + I("hourglass") + '</div><h1 class="compact space">طلبك وصل</h1><p>' +
      escapeText(mine.name) + " · هنكلمك على " + escapeText(mine.phone) + "</p></div>"
    );
  return (
    head("سجّل سايبرك", "account") +
    '<h1 class="space">ضيف سايبرك على دورك</h1>' +
    '<form onsubmit="sendRequest(event)"><label for="cafeName">اسم السايبر</label><input id="cafeName" required minlength="2" maxlength="40"><label for="cafeCity">المدينة</label><select id="cafeCity">' +
    cities.map((x, i) => '<option value="' + i + '">' + x[0] + "</option>").join("") +
    '</select><label for="cafeArea">المنطقة</label><input id="cafeArea" required minlength="2" maxlength="40"><label for="cafePhone">رقم الموبايل</label><input id="cafePhone" dir="ltr" required pattern="01[0-9]{9}" inputmode="numeric" placeholder="01xxxxxxxxx"><label for="cafeStations">عدد الأجهزة</label><input id="cafeStations" type="number" min="1" max="40" required value="4"><button class="cta">ابعت الطلب</button></form>'
  );
}
function sendRequest(ev) {
  ev.preventDefault();
  const f = ev.target,
    row = {
      name: f.cafeName.value.trim(),
      city: Number(f.cafeCity.value),
      area: f.cafeArea.value.trim(),
      phone: f.cafePhone.value.trim(),
      stations: Number(f.cafeStations.value),
    };
  if (live()) return syncAction(() => window.cloud.requestCafe(row));
  demoPlatform.requests.unshift({ ...row, id: Date.now(), state: "pending", mine: true });
  render(false);
}
// Super admin: enrollment requests, every café's status and the platform share.
function platformScreen() {
  const ids = live()
      ? cloudData.cafes.map((c, i) => (c ? i : -1)).filter((i) => i >= 0)
      : Object.keys(demoPlatform.cafes).map(Number),
    pendingRequests = requestsList().filter((r) => r.state === "pending"),
    total = sumRows(earnRows()),
    active = ids.filter((c) => cafeMeta(c).status === "active");
  const name = (c) => (live() ? escapeText(cloudData.cafes[c]?.name ?? "") : cafeName(c));
  return (
    "<header>" + logo + to("حسابي " + I("user-round"), "account", "pill") + "</header>" +
    '<div class="label">إدارة دورك</div><h1 class="space">لوحة المنصة</h1>' +
    '<div class="stats">' +
    [
      [active.length, "سايبر شغّال"],
      [pendingRequests.length, "طلب جديد"],
      [Math.round(total.platform / 100), "جنيه حصة دورك"],
    ]
      .map(([n, label]) => '<div class="panel stat"><b>' + n + "</b><small>" + label + "</small></div>")
      .join("") +
    "</div>" +
    sec("طلبات الانضمام") +
    (pendingRequests.length
      ? pendingRequests
          .map(
            (r) =>
              '<div class="panel request"><h3>' + escapeText(r.name) + "</h3><p class=\"sub\">" +
              escapeText(cities[r.city]?.[0] ?? "") + " · " + escapeText(r.area) + " · " + r.stations + " أجهزة</p>" +
              '<p dir="ltr" class="sub">' + escapeText(r.phone) + "</p>" +
              '<div class="row">' + btn("اقبل", "reviewRequest(" + r.id + ",true)", "cta") +
              btn("ارفض", "reviewRequest(" + r.id + ",false)", "link orange") + "</div></div>",
          )
          .join("")
      : '<p class="sub">مفيش طلبات جديدة.</p>') +
    (TOURNAMENTS ? nationalForm() : "") +
    sec("إدارة") +
    adminLinks() +
    sec("السايبرات") +
    tenantList()
  );
}
function adminSave(c, change) {
  const m = { ...cafeMeta(c), ...change };
  if (live()) return syncAction(() => window.cloud.setCafe(c, m.status, m.plan ?? "trial", m.paid_until ?? "2099-12-31"));
  const old = { ...demoPlatform.cafes[c] };
  Object.assign(demoPlatform.cafes[c], change);
  demoLog("cafe", c, { status: [old.status, demoPlatform.cafes[c].status] });
  render(false);
}
function toggleCafe(c) {
  if (cafeMeta(c).status === "active" && !confirm("توقّف السايبر؟ اللاعيبة مش هتشوفه.")) return;
  adminSave(c, { status: cafeMeta(c).status === "active" ? "suspended" : "active" });
}
function reviewRequest(id, approve) {
  if (live()) return syncAction(() => window.cloud.reviewCafe(id, approve));
  const r = demoPlatform.requests.find((x) => x.id === id);
  if (!r) return;
  r.state = approve ? "approved" : "rejected";
  if (approve) {
    const c = venues.length;
    venues[c] = [escapeText(r.name), escapeText(r.area), "", 80, seedVenues[0][4], 120];
    demoPlatform.cafes[c] = { status: "active" };
    demoPlatform.loyalty[c] = { per_hour: 10, per_cup: 50 };
  }
  render(false);
}
function addManager(ev, c) {
  ev.preventDefault();
  const email = ev.target.email.value.trim();
  if (live()) return syncAction(() => window.cloud.setManager(c, email, true));
  demoAdmin.managers.push({ cafe: c, member: "m" + Date.now(), email, name: "" });
  demoLog("manager", c, { added: email });
  render(false);
}
function switchCafe(c) {
  if (!identity?.cafes?.includes(c)) return;
  identity.cafe = c;
  applyCloud(cloudData);
  render(false);
}
function platformScreens() {
  return { platform: platformScreen, loyalty: loyaltyScreen, join: joinScreen, ...tenantScreens() };
}
// Delete account (DK-15). Live: the server deletes it (backend/010_account.sql, account.ts).
async function deleteAccount() {
  if (!identity) return;
  if (!confirm("تمسح حسابك وكل بياناتك نهائيًا؟")) return;
  if (live()) {
    try {
      await window.cloud.deleteAccount();
    } catch {
      alert("الحساب ما اتمسحش. جرّب تاني.");
      return;
    }
    identity = null;
    cloudData = null;
    profiles = {};
    mode = "player";
    restoreSamples();
    go("welcome");
    return;
  }
  return logout();
}
// Owner prices (DK-38): single and multi, per hour.
function pricePanel() {
  const c = assignedCafe();
  return (
    '<form class="panel" onsubmit="savePrices(event)"><h3>الأسعار في الساعة</h3><label for="singlePrice">سنجل</label><input id="singlePrice" type="number" min="1" max="5000" required value="' +
    rate(c, 2) + '"><label for="multiPrice">مالتي</label><input id="multiPrice" type="number" min="1" max="5000" required value="' +
    rate(c, 4) + '"><button class="cta">احفظ الأسعار</button></form>'
  );
}
function savePrices(ev) {
  ev.preventDefault();
  const c = assignedCafe(),
    h = Number(ev.target.singlePrice.value),
    m = Number(ev.target.multiPrice.value);
  if (live()) return syncAction(() => window.cloud.savePrices(c, h, m));
  venues[c][3] = h;
  venues[c][5] = m;
  render(false);
}
// Publishing cups (DK-39, DK-40). Times are Cairo local "YYYY-MM-DDTHH:MM".
const gameNames = ["EA FC", "Call of Duty", "Tekken"];
function addDemoCup(cafe, title, game, local, rate, scope, hrs = 1) {
  const d = new Date(local + ":00+02:00"),
    id = Math.max(...eventIds(), 1) + 1;
  events[id] = [escapeText(title), ["EA FC", "COD", "Tekken"][game] + " • فردي", cupDay.format(d), cupClock.format(d), rate * hrs, cafe, scope, d.getTime(), hrs];
}
function publishDraft() {
  if (!draft) return go("host");
  const [title, g, local, fee, hrs] = draft,
    game = Math.max(0, gameNames.indexOf(g)),
    c = assignedCafe();
  if (live())
    return syncAction(async () => {
      await window.cloud.publishCup(c, title.trim(), game, local, Number(fee), "cafe", Number(hrs));
      draft = null;
    }, "manage");
  addDemoCup(c, title, game, local, Number(fee), "cafe", Number(hrs));
  draft = null;
  go("cups");
}
function nationalForm() {
  const ids = live()
    ? cloudData.cafes.map((c, i) => (c && c.status === "active" ? i : -1)).filter((i) => i >= 0)
    : Object.keys(venues).map(Number);
  return (
    sec("بطولة مصر جديدة") +
    '<form class="panel" onsubmit="publishNational(event)"><label for="natTitle">اسم البطولة</label><input id="natTitle" required minlength="2" maxlength="40" placeholder="مثلًا: دوري دورك مصر"><label for="natGame">هتلعبوا إيه؟</label><select id="natGame">' +
    gameNames.map((g, i) => '<option value="' + i + '">' + g + "</option>").join("") +
    '</select><label for="natCafe">النهائي في</label><select id="natCafe">' +
    ids.map((c) => '<option value="' + c + '">' + (live() ? escapeText(cloudData.cafes[c].name) : cafeName(c)) + "</option>").join("") +
    '</select><label for="natStart">المعاد</label><input id="natStart" type="datetime-local" required><label for="natFee">سعر الساعة بالجنيه</label><input id="natFee" type="number" min="1" max="4000" required value="50"><label for="natHrs">عدد الساعات</label><select id="natHrs"><option>1</option><option>2</option><option selected>3</option><option>4</option><option>5</option><option>6</option></select><button class="cta">انشر بطولة مصر</button></form>'
  );
}
function publishNational(ev) {
  ev.preventDefault();
  const f = ev.target,
    args = [Number(f.natCafe.value), f.natTitle.value.trim(), Number(f.natGame.value), f.natStart.value, Number(f.natFee.value)],
    hrs = Number(f.natHrs.value);
  if (live()) return syncAction(() => window.cloud.publishCup(...args, "egypt", hrs));
  addDemoCup(...args, "egypt", hrs);
  render(false);
}
