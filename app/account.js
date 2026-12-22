// The preview is isolated from real accounts. No preview identity is sent to Supabase.
let identity = null,
  mode = "player",
  cloudData = null,
  returnTo = "",
  authNote = "",
  pending = false;
const adminRoutes = [
  "owner",
  "room",
  "stations",
  "reservations",
  "manage",
  "host",
  "draft",
  "loyalty",
  "hours",
  "results",
  "matches",
];
const demo = () => identity?.id?.startsWith("demo-");
// Signed-out phones show the real public data too (DK-41): guestLive is set once loadPublic answers.
let guestLive = false;
const live = () => (!!identity && !demo()) || (!identity && guestLive);
const playerName = () =>
  live() ? escapeText(myProfile()?.display_name ?? "حسابي") : identity?.admin ? "إدارة دورك" : identity?.owner ? "سيف" : "عمر";
// Profiles by account ID (own row, plus a manager's customers). Photos are optional.
let profiles = {};
const profileOf = (id) => profiles[id];
const myProfile = () => profiles[identity?.id];
function avatarHtml(profile, name, cls = "avatar") {
  const path = profile?.avatar_path;
  return path && window.cloud?.photoUrl
    ? `<span class="${cls} photo"><img alt="" src="${window.cloud.photoUrl(path)}"></span>`
    : `<span class="${cls}">${escapeText((name || "؟").trim().charAt(0))}</span>`;
}
function rolePage() {
  return identity?.admin && mode === "admin"
    ? "platform"
    : identity?.owner && mode === "owner"
    ? "owner"
    : city === null
      ? "city"
      : "home";
}
function openApp() {
  go(identity ? rolePage() : "welcome");
}
function signInFor(route) {
  returnTo = route;
  go("login");
}
function switchView(target = "owner") {
  if (target === "admin" ? !identity?.admin : !identity?.owner) return;
  mode = mode === target ? "player" : target;
  go(rolePage());
}
function loginFailure() {
  pending = false;
  authNote = "الدخول ما نفعش. راجع بياناتك.";
  if (["login", "signup"].includes(page)) render();
  else go("login");
}
function accountScreens() {
  const auth = (create) =>
    head(create ? "حساب جديد" : "تسجيل الدخول", returnTo || "welcome") +
    '<div class="identity">' +
    logo +
    "<h1>" +
    (create ? "ابدأ مع دورك" : "نورت تاني!") +
    "</h1></div>" +
    ["google", "apple"]
      .map((provider, i) =>
        btn(
          '<img src="assets/' +
            provider +
            '.svg" alt="">' +
            (i ? "الاستمرار باستخدام Apple" : "كمّل بحساب Google"),
          "social('" + provider + "')",
          "provider " + provider,
        ),
      )
      .join("") +
    '<div class="or">أو بالإيميل</div><form onsubmit="emailLogin(event,' +
    create +
    ')"><label for="email">الإيميل</label><input dir="ltr" id="email" autocomplete="email" type="email" required placeholder="name@example.com"><label for="password">كلمة السر</label><input id="password" dir="ltr" type="password" autocomplete="' +
    (create ? "new" : "current") +
    '" minlength="8" required placeholder="••••••••"><p role="status" class="orange">' +
    authNote +
    '</p><button class="cta">' +
    (create ? "اعمل حساب" : "دخول") +
    "</button></form>" +
    to(
      create ? "عندك حساب؟ ادخل" : "أول مرة؟ اعمل حساب",
      create ? "login" : "signup",
      "link wide mid",
    ) +
    to("جرّب بحساب تجريبي", "demo", "link wide mid muted");
  return {
    login: () => auth(false),
    signup: () => auth(true),
    demo: () =>
      head("حسابات تجريبية", "login") +
      '<h1 class="space">جرّب دورك</h1>' +
      btn(
        '<span class="avatar">ع</span><div class="grow">عمر حسن<small>لاعب · القاهرة</small></div>' +
          I("arrow-left"),
        "demoLogin(false)",
        "item",
      ) +
      btn(
        '<span class="avatar">س</span><div class="grow">سيف علي<small>مدير بيكسل هاوس ولاعب</small></div>' +
          I("arrow-left"),
        "demoLogin(true)",
        "item",
      ) +
      btn(
        '<span class="avatar">د</span><div class="grow">إدارة دورك<small>مدير المنصة</small></div>' +
          I("arrow-left"),
        "demoLogin(false,true)",
        "item",
      ),
    account: accountScreen,
  };
}
async function emailLogin(ev, create) {
  ev.preventDefault();
  if (pending) return;
  pending = true;
  try {
    const form = ev.target;
    const account = await window.cloud.email(
      form.email.value.trim(),
      form.password.value,
      create,
    );
    if (!account) {
      authNote = "فعّل حسابك من الإيميل وادخل.";
      go("login");
      return;
    }
    await signedIn(account);
  } catch {
    loginFailure();
  } finally {
    pending = false;
  }
}
async function social(provider) {
  try {
    await window.cloud.social(provider);
  } catch {
    loginFailure();
  }
}
function demoLogin(owner, admin = false) {
  identity = { id: admin ? "demo-admin" : owner ? "demo-owner" : "demo-player", owner, admin };
  mode = admin ? "admin" : owner ? "owner" : "player";
  const target = returnTo;
  returnTo = "";
  if (target) mode = "player";
  go(target || rolePage());
}
// Rows are stored at their database ID, so new cafés or cups (IDs 10+) resolve correctly.
const byId = (rows) => rows.reduce((a, r) => ((a[r.id] = r), a), []);
const gameLabels = ["EA FC", "COD", "Tekken"];
const cupDay = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  timeZone: "Africa/Cairo",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const cupClock = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  timeZone: "Africa/Cairo",
  hour: "numeric",
});
function syncCatalog(data) {
  venues.length = 0;
  events.length = 0;
  for (const c of data.cafes)
    // A platform admin also loads suspended cafés; players never see them.
    if (c && (c.status ?? "active") === "active") {
      const s = seedVenues[c.id];
      venues[c.id] = [escapeText(c.name), s?.[1] ?? "", s?.[2] ?? "", c.hourly_egp, s?.[4] ?? seedVenues[0][4], c.multi_egp ?? Math.round(c.hourly_egp * 1.5), c.lat ?? null, c.lng ?? null, c.hours ?? null, c.accepting ?? true, c.rating_count ? c.rating_sum / c.rating_count : 0, c.rating_count ?? 0];
    }
  for (const c of data.cups)
    if (c) {
      const d = new Date(c.starts);
      events[c.id] = [escapeText(c.title), (gameLabels[c.game] ?? "") + " • فردي", cupDay.format(d), cupClock.format(d), c.fee_egp, c.cafe, c.scope ?? "cafe", d.getTime(), c.hours ?? 1];
    }
}
function restoreSamples() {
  venues.length = 0;
  events.length = 0;
  seedVenues.forEach((x, i) => (venues[i] = [...x]));
  seedEvents.forEach((x, i) => (events[i] = [...x]));
}
function applyCloud(data) {
  data.cafes = byId(data.cafes);
  data.cups = byId(data.cups);
  profiles = Object.fromEntries((data.profiles ?? []).map((p) => [p.id, p]));
  cloudData = data;
  syncCatalog(data);
  loadSchedule();
  desk.rooms = (data.cafes[assignedCafe()] ?? data.cafes.find(Boolean))?.rooms ?? [];
  desk.cupOpen = data.cups[managedCup()]?.open ?? false;
  desk.visits = {};
  for (const item of data.bookings)
    desk.visits[item.code] = ["reserved", "playing", "done"].indexOf(
      item.state,
    );
  const own = data.bookings.filter(
    (x) => x.customer === identity?.id && availableNow(x),
  );
  book = own.length ? bookingRow(own[0]) : null;
  joined = data.entries
    .filter((a) => a.player === identity?.id)
    .map((a) => a.cup);
}
function bookingRow(a) {
  const d = new Date(a.starts),
    h = Number(cairoHour.format(d));
  return {
    ...a,
    id: a.code || a.token,
    uid: a.id,
    v: a.cafe,
    roomName: cloudData.cafes[a.cafe]?.rooms[a.room]?.name ?? "",
    name: escapeText(profileOf(a.customer)?.display_name ?? "لاعب"),
    // Before 6 AM belongs to the night before: day - 1 at hour 24 + h (hours.js).
    day: schedule.findIndex((t) => cairoDate.format(t) === cairoDate.format(h < 6 ? d - 86400000 : d)),
    time: h < 6 ? h + 24 : h,
  };
}
async function signedIn(user) {
  if (!user) return;
  const data = await window.cloud.load();
  identity = user;
  mode =
    user.owner || user.admin
      ? localStorage.getItem("view." + user.id) || (user.admin ? "admin" : "owner")
      : "player";
  draft = null;
  applyCloud(data);
  const target = returnTo;
  returnTo = "";
  if (target) mode = "player";
  authNote = "";
  go(target || rolePage());
}
async function logout() {
  if (live())
    try {
      await window.cloud.logout();
    } catch {
      alert("الخروج ما نفعش. جرّب تاني.");
      return;
    }
  days.splice(0, 3, ...demoDays);
  restoreSamples();
  profiles = {};
  identity = null;
  mode = "player";
  book = null;
  joined = [];
  draft = null;
  cloudData = null;
  returnTo = "";
  authNote = "";
  desk = { rooms: initialRooms(), visits: {}, cupOpen: true };
  localStorage.removeItem(storageKey);
  go("welcome");
  loadGuest();
}
// Public cafés, cups, rankings and rewards for a signed-out phone (DK-41). Samples stay only
// in the demo accounts and the design preview (no window.cloud).
async function loadGuest() {
  if (!window.cloud?.loadPublic || identity) return;
  try {
    const data = await window.cloud.loadPublic();
    if (identity) return;
    guestLive = true;
    applyCloud(data);
    render(false);
  } catch {
    guestLive = false;
  }
}
async function syncAction(action, route) {
  if (pending) return;
  pending = true;
  try {
    await action();
    applyCloud(await window.cloud.load());
    if (route) go(route);
    else render(false);
  } catch (err) {
    try {
      applyCloud(await window.cloud.load());
    } catch {}
    render(false);
    // Known database refusals get a specific message (see backend/005_limits.sql).
    const known = {
      "booking limit": "عندك حجزين. الغي واحد الأول.",
      "too far ahead": "الحجز متاح لحد 3 أيام قدام بس.",
      "station taken": "الجهاز اتحجز. اختار ميعاد تاني.",
      "not enough chairs": "مفيش كراسي كفاية في الميعاد ده.",
      "invalid time": "الميعاد ده عدّى.",
      "cafe closed": "السايبر مش بياخد حجوزات.",
      "cafe paused": "الحجوزات واقفة دلوقتي.",
      "cafe hours": "الميعاد ده برا مواعيد السايبر.",
      "visit not done": "قيّم بعد ما الزيارة تخلص.",
      "not your visit": "الزيارة دي مش بتاعتك.",
      "invalid stars": "اختار من 1 لـ 5.",
      "no plan": "الباقة دي مش متاحة.",
      "billing details": "اكتب رقم موبايل صحيح.",
      "invalid hours": "مواعيد الشغل مش مظبوطة.",
      "not enough points": "نقاطك مش كفاية.",
      "no reward": "المكافأة دي مبقتش متاحة.",
      "not admin": "الصلاحية دي لإدارة دورك بس.",
      "no user": "الإيميل ده مفيش عليه حساب.",
      "not manager": "الصلاحية دي لمدير السايبر بس.",
      "cup time": "اختار معاد بعد ساعة لحد 60 يوم.",
      "invalid title": "الاسم من 2 لـ 40 حرف.",
      "not organizer": "النتايج بتتسجل من صاحب السايبر بس.",
      "cup finished": "البطولة خلصت. النتايج اتقفلت.",
      "not entrant": "اللاعب ده مش مشترك في البطولة.",
      "bad mode": "طريقة النتيجة مش صح.",
      "tie needs winner": "فيه ماتش متعادل. اختار الفايز.",
      "same player": "اختار لاعبين مختلفين.",
      "bad name": "الاسم من 2 لـ 20 حرف.",
      "bad winner": "اختار الفايز.",
      "bad game": "اختار اللعبة.",
      "too old": "عدّى عليها يومين، مينفعش تتمسح.",
      "no game": "اللعبة دي مش موجودة.",
      "match without score": "فيه ماتش من غير نتيجة.",
    };
    alert(known[err?.message] ?? "التغيير ما اتحفظش. جرّب تاني.");
  } finally {
    pending = false;
  }
}
async function saveName(ev) {
  ev.preventDefault();
  const name = ev.target.nick.value.trim();
  if (name) await syncAction(() => window.cloud.saveName(name));
}
// Crop to a centred square and shrink to a 256 px JPEG (about 20 KB) before upload.
async function shrinkPhoto(file) {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height),
    c = document.createElement("canvas");
  c.width = c.height = 256;
  c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(Error("photo"))), "image/jpeg", 0.82));
}
async function pickPhoto(input) {
  const file = input.files?.[0];
  if (!file) return;
  let blob;
  try {
    blob = await shrinkPhoto(file);
  } catch {
    return alert("الصورة دي مش نافعة. جرّب غيرها.");
  }
  await syncAction(() => window.cloud.savePhoto(blob, myProfile()?.avatar_path));
}
function dropPhoto() {
  if (confirm("تشيل صورتك؟"))
    return syncAction(() => window.cloud.removePhoto(myProfile()?.avatar_path));
}
function enterCup() {
  if (!identity) return signInFor("cup");
  if (joined.includes(e)) return go("entry");
  if(!paidReady())return go("cup");
  go("checkout");
}
function updateVisit(code, state) {
  if (live())
    return syncAction(() =>
      window.cloud.visit(
        cloudData.bookings.find((a) => a.code === code).id,
        state === 1 ? "playing" : "done",
      ),
    );
  desk.visits[code] = state;
  updateDesk();
}
function changeRegistration() {
  if (live())
    return syncAction(() =>
      window.cloud.registration(!desk.cupOpen, managedCup()),
    );
  desk.cupOpen = !desk.cupOpen;
  updateDesk();
}
function paidReady(){
 return !live()||cloudData.feesInstalled!==false
}
function fee(i) {
  return live() ? (cloudData.cups[i]?.fee_egp ?? "؟") : events[i]?.[4];
}
function cupHours(i) {
  return live() ? (cloudData.cups[i]?.hours ?? 1) : (events[i]?.[8] ?? 1);
}
function cupRate(i) {
  const f = fee(i);
  return Number.isFinite(Number(f)) ? Math.round(Number(f) / cupHours(i)) : "؟";
}
function hoursText(n) {
  return n === 1 ? "ساعة" : n === 2 ? "ساعتين" : n + (n <= 10 ? " ساعات" : " ساعة");
}
function countPlayers(i) {
  return live() ? (cloudData.cups[i]?.enrolled ?? 0) : 24 + Number(joined.includes(i));
}
function paymentScreen() {
  const [name, gameName, dayName, hour, , cafe] = events[e] ?? seedEvents[0];
  return (
    head("مراجعة الاشتراك", "cup") +
    '<div class="label">بطولة فردية</div><h1 class="space compact">' +
    name +
    '</h1><div class="panel">' +
    row("السايبر", cafeName(cafe)) +
    row("المعاد", dayName + (live() ? "" : " يناير") + " · " + hour) +
    row("اللعبة", gameName) +
    row("سعر الساعة", cupRate(e) + " جنيه") +
    row("المدة", hoursText(cupHours(e))) +
    '</div><div class="row"><h2>الإجمالي</h2><h2 class="on">' +
    fee(e) +
    " جنيه</h2></div>" +
    (demo()
      ? '<p class="note">حساب تجريبي · مفيش خصم</p>' +
        btn("جرّب الدفع " + I("credit-card"), "simulatePayment()")
      : '<form onsubmit="startPayment(event)"><div class="row billing"><label>الاسم الأول<input id="first" required maxlength="60"></label><label>اسم العيلة<input id="last" required maxlength="60"></label></div><label for="phone">رقم الموبايل</label><input dir="ltr" type="tel" id="phone" required pattern="01[0125][0-9]{8}" placeholder="01XXXXXXXXX"><button class="cta">ادفع ' +
        fee(e) +
        " جنيه " +
        I("lock") +
        "</button></form>") +
    '<p class="note">الدفع عن طريق Paymob</p>'
  );
}
function simulatePayment() {
  if (demo()) go("waiting");
}
// The cup being paid, so Paymob's return link can reopen its status after a cold start.
const payingKey = "dorak.paying";
// Refusals from dorak-checkout (backend/013_retry.sql). Anything else shows the failed screen.
const checkoutRefusals = {
  "checkout pending": "فيه دفع بيتجهّز. جرّب كمان دقيقة.",
  "payment review": "دفعتك بتتراجع. متدفعش تاني.",
  "already entered": "إنت مشترك خلاص. التذكرة في تذاكري.",
  "cup closed": "التسجيل اتقفل.",
  "cup full": "البطولة كملت.",
};
async function startPayment(ev) {
  ev.preventDefault();
  if (!live() || pending) return;
  pending = true;
  const { first, last, phone } = ev.target.elements;
  try {
    try {
      localStorage.setItem(payingKey, String(e));
    } catch {}
    // Closing Paymob without paying and trying again reopens the same checkout (DK-08).
    await window.cloud.checkout({
      cup: e,
      first: first.value,
      last: last.value,
      phone: phone.value,
    });
    go("waiting");
  } catch (err) {
    const note = checkoutRefusals[err?.message];
    if (!note) return go("failed");
    try {
      applyCloud(await window.cloud.load());
    } catch {}
    alert(note);
    go(joined.includes(e) ? "entry" : err.message === "checkout pending" ? "checkout" : "cup");
  } finally {
    pending = false;
  }
}
// Paymob's return link (DK-09) only refreshes this screen. The signed callback on the server
// is the only proof of payment. who() reads the session when the link started the app.
async function paymentReturned(who) {
  let cup = NaN;
  try {
    cup = Number(localStorage.getItem(payingKey) ?? NaN);
  } catch {}
  if (Number.isInteger(cup) && events[cup]) e = cup;
  if (!identity) {
    const user = await who?.().catch(() => null);
    if (!user) return;
    returnTo = "waiting";
    await signedIn(user);
  }
  if (!live()) return;
  mode = "player";
  go("waiting");
  render();
  await checkPayment();
}
function waitingNote(text) {
  const note = document.querySelector("#waitingNote");
  if (note) note.textContent = text;
}
async function checkPayment() {
  if (demo()) {
    if (!joined.includes(e)) joined.push(e);
    return go("entry");
  }
  try {
    applyCloud(await window.cloud.load());
    if (joined.includes(e)) {
      try {
        localStorage.removeItem(payingKey);
      } catch {}
      return go("entry");
    }
  if(!paidReady())return go("cup");
    waitingNote("لسه مستنيين التأكيد. لو دفعت، متدفعش تاني.");
  } catch {
    waitingNote("راجع النت وجرّب تاني.");
  }
}
function paymentStatus(failed = false) {
  return (
    head("حالة الدفع", "cups") +
    '<div class="payState ' +
    (failed ? "orange" : "on") +
    '">' +
    I(failed ? "circle-alert" : "clock-3") +
    '</div><h1 class="compact mid">' +
    (failed ? "الدفع ما اتأكدش" : "مستنيين تأكيد الدفع") +
    '</h1><p class="space" id="waitingNote">' +
    (failed
      ? "لو اتخصم منك، حدّث الحالة قبل ما تدفع تاني."
      : "التذكرة هتظهر في تذاكري.") +
    '</p><div class="panel">' +
    row("البطولة", events[e]?.[0] ?? "") +
    row("الإجمالي", fee(e) + " جنيه") +
    "</div>" +
    btn(
      (demo() ? "أكّد الدفع التجريبي " : "حدّث حالة الدفع ") + I("refresh-cw"),
      "checkPayment()",
    ) +
    to("رجوع للبطولات", "cups", "link wide mid space")
  );
}
// Cairo civil dates stay independent of the device timezone and DST.
const cairoDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const cairoHour = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo",
  hour: "2-digit",
  hourCycle: "h23",
});
const cairoLabel = new Intl.DateTimeFormat("ar-EG", {
  timeZone: "Africa/Cairo",
  day: "numeric",
  month: "short",
});
const demoDays = [...daysFallback()];
function daysFallback() {
  return ["الخميس 14", "الجمعة 15", "السبت 16"];
}
let schedule = [];
function loadSchedule() {
  const local = Date.parse(cairoDate.format(new Date()) + "T12:00:00Z");
  schedule = Array.from(
    { length: 3 },
    (_, i) =>
      local +
      // Today and the next 2 days. Each café's hours decide which start hours are left (hours.js).
      i * 86400000,
  );
  days.splice(0, 3, ...schedule.map((t) => cairoLabel.format(t)));
}
// t is the start hour on day i; 24 and later are after midnight (hours.js).
function slotDate(i, t) {
  const noon = schedule[i];
  return new Date(
    noon + (t - Number(cairoHour.format(noon))) * 3600000,
  ).toISOString();
}
function assignedCafe() {
  return live() ? (identity?.cafe ?? 0) : 0;
}
function currentCafe() {
  return adminRoutes.includes(page) || (page === "account" && mode === "owner")
    ? assignedCafe()
    : ["book", "venue", "receipt"].includes(page)
      ? v
      : 0;
}
function managedCup() {
  return live() ? cloudData.cups.find((c) => c?.cafe === assignedCafe() && c.scope !== "egypt")?.id : 0;
}
function availableNow(b) {
  return (
    !["done", "cancelled"].includes(b.state) &&
    Date.parse(b.starts) + 3600000 * b.hours > Date.now()
  );
}
function labelDay(b) {
  return b.starts ? cairoLabel.format(new Date(b.starts)) : days[b.day];
}
function cancelBooking() {
  if (
    live() &&
    book?.state === "reserved" &&
    confirm("تلغي الحجز؟")
  )
    return syncAction(
      () => window.cloud.visit(book.uid, "cancelled"),
      "passes",
    );
}
