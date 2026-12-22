// Profile (account screen), cafés near me with the phone's maps app, and the legal pages.
const appVersion = "1.0.0";
// Public support mailbox on Zoho (DK-12). The only contact shown to users.
const supportEmail = "support@dorak.games";

// ---------- Map: each café's saved location opens in the phone's own maps app (no map bill).
// The phone's position lives in memory for this session only; it is never stored or sent.
let here = null;
const coordsOf = (i) => (venues[i]?.[6] != null && venues[i]?.[7] != null ? [venues[i][6], venues[i][7]] : null);
function kmTo(i) {
  const c = coordsOf(i);
  if (!c || !here) return null;
  const [lat, lng] = c;
  return 111 * Math.hypot(lat - here.lat, (lng - here.lng) * Math.cos((lat * Math.PI) / 180));
}
// Distance label: real distance when the phone's location is known, else the sample label.
function distanceLabel(i) {
  const k = kmTo(i);
  return k == null ? venues[i]?.[2] ?? "" : k < 10 ? k.toFixed(1) : String(Math.round(k));
}
function mapsUrl(i) {
  const c = coordsOf(i);
  return c
    ? "https://www.google.com/maps/search/?api=1&query=" + c[0].toFixed(6) + "," + c[1].toFixed(6)
    : "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(cafeName(i) + " " + (venues[i]?.[1] ?? ""));
}
// A link, not script: the native shell hands it to the phone's maps app or browser.
function mapLink(i, label = "افتح على الخريطة", cls = "link mapLink") {
  return '<a class="' + cls + '" href="' + mapsUrl(i) + '" target="_blank" rel="noopener">' + label + " " + I("map") + "</a>";
}
function venueOrder(ids) {
  return here ? ids.slice().sort((a, b) => (kmTo(a) ?? 1e9) - (kmTo(b) ?? 1e9)) : ids;
}
let findingNearby = false;
async function findNearby() {
  if (findingNearby) return;
  findingNearby = true;
  try {
    const { coords } = await (window.locateDevice
      ? window.locateDevice(true)
      : new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 9000, maximumAge: 300000 }),
        ));
    here = { lat: coords.latitude, lng: coords.longitude };
  } catch {
    alert("شغّل الموقع وجرّب تاني.");
  } finally {
    findingNearby = false;
  }
  render(false);
}
function nearbyBar() {
  return here
    ? '<p class="sub nearby">مترتّبين من الأقرب ليك ' + I("navigation") + "</p>"
    : btn("رتّب من الأقرب ليا " + I("locate-fixed"), "findNearby()", "link nearby");
}
// Owner: save the café's location from where they stand, or from a pasted maps link.
function locationPanel() {
  const c = assignedCafe(),
    saved = coordsOf(c);
  return (
    '<form class="panel" onsubmit="saveLocationText(event)"><h3>موقع السايبر</h3>' +
    (saved ? mapLink(c, "شوف الموقع") : '<p class="sub">مفيش موقع محفوظ.</p>') +
    btn("احفظ مكاني الحالي " + I("locate-fixed"), "saveHere()", "link") +
    '<label for="mapText">أو الصق لينك الخريطة</label><input id="mapText" dir="ltr" placeholder="30.0561, 31.3301"><button class="cta">احفظ الموقع</button></form>'
  );
}
// Accepts "30.05, 31.33", ".../@30.05,31.33,17z", "?q=30.05,31.33" and similar.
function parseCoords(text) {
  const m = String(text).match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (!m) return null;
  const lat = Number(m[1]),
    lng = Number(m[2]);
  return lat > 21.5 && lat < 32 && lng > 24.5 && lng < 37 ? [lat, lng] : null;
}
function storeLocation(lat, lng) {
  const c = assignedCafe();
  if (live()) return syncAction(() => window.cloud.saveLocation(c, lat, lng));
  venues[c][6] = lat;
  venues[c][7] = lng;
  render(false);
}
function saveLocationText(ev) {
  ev.preventDefault();
  const c = parseCoords(ev.target.mapText.value);
  if (!c) return alert("اللينك ده مش نافع. انسخه من جوجل ماب.");
  storeLocation(c[0], c[1]);
}
async function saveHere() {
  try {
    const { coords } = await (window.locateDevice
      ? window.locateDevice(true)
      : new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 9000, enableHighAccuracy: true })));
    // A coarse fix can be kilometres off, and this one becomes the café's public map pin.
    if (coords.accuracy > 100) return alert("الموقع مش دقيق. شغّل الموقع الدقيق وجرّب تاني.");
    const c = parseCoords(coords.latitude + "," + coords.longitude);
    if (!c) return alert("الموقع ده برّه مصر.");
    storeLocation(c[0], c[1]);
  } catch {
    alert("شغّل الموقع أو الصق اللينك.");
  }
}

// ---------- Profile.
function myBookings() {
  if (live()) return cloudData.bookings.filter((b) => b.customer === identity?.id && ["reserved", "playing"].includes(b.state));
  return book ? [book] : [];
}
function myPoints() {
  const totals = {};
  for (const m of P().points ?? []) if (m.player === identity?.id) totals[m.cafe] = (totals[m.cafe] ?? 0) + m.delta;
  return Object.entries(totals)
    .map(([c, n]) => [Number(c), n])
    .filter(([c, n]) => n > 0 && venues[c]);
}
const listRow = (icon, label, action, extra = "", cls = "") =>
  btn(I(icon) + '<span class="grow">' + label + "</span>" + extra + I("chevron-left"), action, "row-item " + cls);
const group = (title, rows) => (rows ? '<section class="group">' + (title ? "<h3>" + title + "</h3>" : "") + rows + "</section>" : "");
function accountScreen() {
  const signedIn = !!identity,
    role = identity?.admin ? "مدير المنصة" : identity?.owner ? "مدير " + cafeName(assignedCafe()) : signedIn ? "لاعب" : "ضيف",
    points = signedIn ? myPoints() : [],
    pointTotal = points.reduce((n, [, x]) => n + x, 0);
  // Name and photo editing only for a signed-in account; a guest sees sign-in, city and the legal pages.
  const card = live() && signedIn
    ? '<div class="profile">' +
      avatarHtml(myProfile(), myProfile()?.display_name, "avatar big") +
      '<label class="link" for="photo">' +
      (myProfile()?.avatar_path ? "غيّر الصورة " : "حط صورة ") +
      I("camera") +
      '</label><input id="photo" type="file" accept="image/*" hidden onchange="pickPhoto(this)">' +
      (myProfile()?.avatar_path ? btn("شيل الصورة " + I("trash-2"), "dropPhoto()", "link orange") : "") +
      '<form onsubmit="saveName(event)"><label for="nick">اسمك</label><input id="nick" required maxlength="30" value="' +
      playerName().replace(/"/g, "&quot;") + '"><button class="link">احفظ الاسم ' + I("check") + "</button></form></div>"
    : '<div class="profile">' + avatarHtml(null, signedIn ? playerName() : "؟", "avatar big") + "</div>";
  return (
    head("حسابي", rolePage()) +
    card +
    '<h1 class="space center">' + (signedIn ? playerName() : role) + "</h1>" +
    (signedIn
      ? '<p class="center sub">' + role +
        (identity?.email ? ' · <span dir="ltr">' + escapeText(identity.email) + "</span>" : "") +
        (demo() ? " · حساب تجريبي" : "") + "</p>"
      : "") +
    // Account only: no rows that repeat a bottom tab (tickets) or another screen (nearby is on the cafés tab).
    (signedIn && mode === "player"
      ? '<div class="stats">' +
        [
          [myBookings().length, "حجز جاي", "passes"],
          [joined.length, "بطولة", "passes"],
          [pointTotal, "نقطة", "account"],
        ]
          .map(([n, label, to]) => btn("<b>" + n + "</b><small>" + label + "</small>", "go('" + to + "')", "panel stat"))
          .join("") +
        "</div>"
      : signedIn
        ? ""
        : to("تسجيل الدخول", "login")) +
    (points.length && mode === "player"
      ? group(
          "نقاطي",
          points.map(([c, n]) => listRow("gift", cafeName(c), "v=" + c + ";origin='account';go('venue')", '<b class="on">' + n + "</b>")).join(""),
        )
      : "") +
    (mode === "player"
      ? group("", listRow("map-pin", "المدينة", "go('city')", "<small>" + (cities[city]?.[0] ?? "") + "</small>"))
      : "") +
    // The café's share and earnings (025, share.js), owner view only.
    (TOURNAMENTS && identity?.owner && mode === "owner" ? earningsPanel() : "") +
    (identity?.admin || identity?.owner
      ? group(
          "الإدارة",
          (identity?.admin
            ? btn((mode === "admin" ? "روح لوضع اللاعب " : "افتح لوحة المنصة ") + I("shield-check"), "switchView('admin')")
            : "") +
            (identity?.owner
              ? btn(
                  (mode === "owner" ? "روح لوضع اللاعب " : "افتح لوحة الإدارة ") + I("repeat"),
                  "switchView()",
                  identity?.admin ? "link wide mid" : "cta",
                )
              : ""),
        )
      : "") +
    (signedIn && !identity.admin && !identity.owner
      ? group("", listRow("store", "عندك سايبر؟", "go('join')"))
      : "") +
    group(
      "عن دورك",
      listRow("shield", "سياسة الخصوصية", "go('privacy')") +
        listRow("file-text", "الشروط والأحكام", "go('terms')") +
        (supportEmail ? '<a class="row-item" href="mailto:' + supportEmail + '">' + I("mail") + '<span class="grow">كلّمنا</span>' + I("chevron-left") + "</a>" : ""),
    ) +
    (signedIn
      ? group(
          "",
          btn("تسجيل الخروج", "logout()", "link space orange") +
            btn("امسح حسابي نهائيًا " + I("trash-2"), "deleteAccount()", "link muted"),
        )
      : "") +
    '<p class="note center">دورك · نسخة ' + appVersion + "</p>"
  );
}

// ---------- Legal pages (drafts; a lawyer reviews them before launch, TICKETS.md DK-27).
const legalHead = (title) => head(title, "account") + "<h1 class=\"space\">" + title + '</h1><p class="note">مسودة · آخر تحديث 22 ديسمبر 2026</p>';
function privacyScreen() {
  return (
    legalHead("سياسة الخصوصية") +
    '<div class="legal">' +
    "<h3>بنجمع إيه؟</h3><p>الإيميل وطريقة الدخول (إيميل أو جوجل أو آبل)، الاسم اللي بتختاره، وصورتك لو حبيت تضيفها. المدينة اللي بتختارها. حجوزاتك، البطولات اللي اشتركت فيها، ونقاطك في كل سايبر.</p>" +
    "<h3>موقعك</h3><p>بنستخدم موقع الموبايل بإذنك عشان نعرف مدينتك ونرتّب السايبرات من الأقرب. الإحداثيات بتفضل على الموبايل ومبنحفظهاش ومبنبعتهاش لحد.</p>" +
    "<h3>الدفع</h3><p>رسوم البطولات بتتدفع على صفحة Paymob. إحنا مبنشوفش ولا بنحفظ بيانات الكارت. بنحتفظ برقم العملية والمبلغ وحالتها.</p>" +
    "<h3>مين بيشوف بياناتك؟</h3><p>صاحب السايبر بيشوف اسمك وصورتك وكود الحجز للحجوزات والبطولات اللي عندُه بس. إدارة دورك بتشوف طلبات تسجيل السايبرات. مبنبيعش بياناتك.</p>" +
    "<h3>مسح الحساب</h3><p>من حسابي، امسح حسابي نهائيًا. بيتمسح الحساب والصورة والحجوزات والاشتراكات والنقاط. سجلات الدفع بتفضل من غير اسمك عشان الحسابات والمرتجعات.</p>" +
    "<h3>الخدمات اللي بنستخدمها</h3><p>Supabase لقاعدة البيانات وتسجيل الدخول، Paymob للدفع، وجوجل أو آبل لو دخلت بحسابهم.</p>" +
    "</div>"
  );
}
function termsScreen() {
  return (
    legalHead("الشروط والأحكام") +
    '<div class="legal">' +
    "<h3>الحجز</h3><p>الحجز لجهاز بلايستيشن سنجل أو مالتي بالسعر المكتوب في السايبر. الدفع في السايبر. تقدر تلغي قبل المعاد. لو مجتش، الحجز بيسقط بعد ما الوقت يخلص.</p>" +
    "<h3>البطولات</h3><p>رسوم الاشتراك بتتدفع أونلاين قبل البطولة. التذكرة بتظهر بعد تأكيد الدفع من Paymob بس. المرتجعات بتتراجع حالة بحالة مع إدارة دورك.</p>" +
    "<h3>النقاط</h3><p>كل سايبر بيحدد نظام نقاطه ومكافآته. النقاط بتاعة السايبر ده بس ومالهاش قيمة فلوس، وصاحب السايبر ممكن يغيّر المكافآت.</p>" +
    "<h3>السايبرات</h3><p>كل سايبر مسؤول عن أسعاره وأجهزته ومكانه. دورك بتربطك بيه وبتنظّم الحجز والبطولات.</p>" +
    "<h3>الحساب</h3><p>حسابك ليك إنت بس. ممنوع الحجز الوهمي أو التلاعب في البطولات، وإدارة دورك ممكن توقف أي حساب بيعمل كده.</p>" +
    "</div>"
  );
}
function profileScreens() {
  return { privacy: privacyScreen, terms: termsScreen };
}
