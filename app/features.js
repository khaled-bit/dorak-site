// Approximate centres for offline city selection. Never persist coordinates.
const cities = [
  ["القاهرة", 30.044, 31.236],
  ["الجيزة", 30.013, 31.208],
  ["إسكندرية", 31.2, 29.92],
  ["المنصورة", 31.04, 31.38],
  ["طنطا", 30.79, 31.0],
  ["الزقازيق", 30.59, 31.5],
  ["بورسعيد", 31.26, 32.3],
  ["السويس", 29.97, 32.55],
  ["الإسماعيلية", 30.6, 32.27],
  ["الفيوم", 29.31, 30.84],
  ["بني سويف", 29.07, 31.1],
  ["المنيا", 28.09, 30.75],
  ["أسيوط", 27.18, 31.18],
  ["سوهاج", 26.56, 31.69],
  ["الأقصر", 25.69, 32.64],
  ["أسوان", 24.09, 32.9],
  ["الغردقة", 27.26, 33.81],
  ["دمياط", 31.42, 31.81],
  ["دمنهور", 31.03, 30.47],
  ["شرم الشيخ", 27.92, 34.33],
  ["قنا", 26.16, 32.72],
  ["مرسى مطروح", 31.35, 27.24],
  ["العريش", 31.13, 33.8],
  ["بنها", 30.46, 31.18],
];
let city = null,
  locationNote = "",
  locating = false;
function chooseCity(i) {
  city = i;
  area = 0;
  rankCity = i;
  locationNote = "";
  go("home");
}
async function locate() {
  if (locating) return;
  locating = true;
  const from = page;
  const trigger = document.querySelector("[data-locate]");
  if (trigger) {
    trigger.disabled = true;
    trigger.textContent = "بندور على مدينتك…";
  }
  try {
    const { coords } = await (window.locateDevice
      ? window.locateDevice()
      : new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 9000,
            maximumAge: 300000,
          }),
        ));
    if (from !== page) return;
    const distances = cities.map(
      ([, lat, lon]) =>
        111 *
        Math.hypot(
          lat - coords.latitude,
          (lon - coords.longitude) * Math.cos((lat * Math.PI) / 180),
        ),
    );
    const nearest = Math.min(...distances);
    if (nearest <= 36) return chooseCity(distances.indexOf(nearest));
    locationNote = "مفيش مدينة قريبة. اختار من القائمة.";
  } catch {
    if (from !== page) return;
    locationNote =
      "مش قادرين نحدد مكانك. اختار مدينة.";
  } finally {
    locating = false;
  }
  if (page === "city") render();
  else go("city");
}
const locateButton = (text, action) =>
  btn(text, action).replace("<button", "<button data-locate");
function cityScreen() {
  return (
    head("الموقع", city === null ? "welcome" : "home") +
    '<div class="label">سايبرات حواليك</div><h1 class="space">اختار مدينة</h1><p role="status">' +
    locationNote +
    "</p>" +
    locateButton("حدّد موقعي " + I("locate-fixed"), "locate()") +
    '<label for="cityChoice">أو اختار من القائمة</label><select id="cityChoice" onchange="chooseCity(Number(this.value))"><option value="" disabled selected>اختار مدينة…</option>' +
    cities
      .map(([n], i) => '<option value="' + i + '">' + n + "</option>")
      .join("") +
    "</select>" +
    sec("مدن مشهورة") +
    cities
      .slice(0, 4)
      .map(([n], i) =>
        btn(
          I("map-pin") +
            '<b class="grow">' +
            n +
            "</b>" +
            I(i === city ? "check" : "arrow-up-right"),
          "chooseCity(" + i + ")",
          "item",
        ),
      )
      .join("")
  );
}
function localFeed() {
  const place = cities[city][0];
  return (
    head(place, page === "home" ? "welcome" : "home") +
    '<div class="empty panel"><div class="on">' +
    I("map-pin") +
    '</div><h1 class="compact space">' +
    place +
    "</h1><p>لسه مفيش سايبرات هنا.</p>" +
    to("غيّر المدينة", "city") +
    btn("جرّب القاهرة", "chooseCity(0)", "link space") +
    "</div>" +
    to("حسابي", "account", "link")
  );
}
let desk = { rooms: initialRooms(), visits: {}, cupOpen: true };
const ownerTabs = () => [
  ["owner", "layout-dashboard", "الرئيسية"],
  ["reservations", "calendar-check", "الحجوزات"],
  ["stations", "gamepad-2", "الأوض"],
  ...(window.TOURNAMENTS ? [["manage", "trophy", "البطولات"]] : [["played", "swords", "الماتشات"]]),
  ["loyalty", "gift", "النقاط"],
];
function ownerNav() {
  return (
    "<nav>" +
    ownerTabs()
      .map(([p, icon, name]) =>
        to(
          I(icon) + name,
          p,
          p === page ||
            (page === "room" && p === "stations") ||
            (p === "manage" && ["host", "draft", "results", "matches"].includes(page))
            ? "on"
            : "",
        ),
      )
      .join("") +
    "</nav>"
  );
}
function updateDesk() {
  persist();
  render(false);
}
function ownerScreens() {
  const visitors = visits(),
    active = visitors.filter((b) => desk.visits[b.id] === 1).length;
  const visitRows = visitors.map(visitPanel).join("");
  const mine = identity?.cafes ?? [];
  const intro = live()
    ? mine.length > 1
      ? '<select class="label" aria-label="السايبر" onchange="switchCafe(Number(this.value))">' +
        mine.map((c) => '<option value="' + c + '"' + (c === assignedCafe() ? " selected" : "") + ">" + cafeName(c) + "</option>").join("") +
        "</select>"
      : '<div class="label">' + cafeName(assignedCafe()) + "</div>"
    : '<div class="label">' + cafeName(assignedCafe()) + " · حساب تجريبي</div>";
  const cupId = managedCup();
  const counts = countPlayers(cupId ?? 0) + " من 32 لاعب";
  const tournament =
    cupId === undefined
      ? "<p>مفيش بطولة حالية</p>"
      : '<div class="panel"><div class="row"><h2>' +
        events[cupId][0] +
        '</h2><span class="tag">' +
        (desk.cupOpen ? "مفتوح" : "مقفول") +
        '</span></div><p class="sub">' +
        events[cupId][1] +
        " · " +
        events[cupId][2] +
        (live() ? " · " : " يناير · ") +
        events[cupId][3] +
        " · " +
        fee(cupId) +
        ' جنيه</p><div class="bar"><div style="width:' +
        (countPlayers(cupId) * 100) / 32 +
        '%"></div></div><p class="sub">' +
        counts +
        "</p></div>";
  return {
    owner: () =>
      "<header>" +
      logo +
      to("حسابي " + I("user-round"), "account", "pill") +
      "</header>" +
      intro +
      '<h1 class="space">لوحة الإدارة</h1>' +
      openCard() +
      to(
        '<span class="tag">دلوقتي ' +
          I("gamepad-2") +
          "</span><h1>" +
          stats().ps +
          " من " +
          stats().total +
          "</h1><b>أجهزة متاحة · " +
          stats().rooms +
          ' أوض فاضية</b><span class="pill">إدارة الأوض ' +
          I("arrow-up-right") +
          "</span>",
        "stations",
        "hero floor",
      ) +
      sec("الاستقبال", "الحجوزات", "reservations") +
      to(
        '<span class="avatar">' +
          I("calendar-days") +
          '</span><div class="grow"><h3>' +
          visitors.length +
          " حجوزات</h3><small>" +
          active +
          " بيلعبوا · " +
          visitors.filter((b) => !desk.visits[b.id]).length +
          " في الانتظار</small></div>" +
          I("chevron-right"),
        "reservations",
        "item",
      ) +
      (TOURNAMENTS ? sec("البطولات", "إدارة", "manage") + tournament + to("نظّم بطولة " + I("plus"), "host") : sec("الماتشات") + to("سجّل ماتش " + I("plus"), "played")),
    reservations: () =>
      head("الاستقبال", "owner") +
      intro +
      '<h1 class="space">الحجوزات</h1>' +
      visitRows,
    stations: floorScreen,
    manage: () =>
      head("إدارة البطولات", "owner") +
      intro +
      '<h1 class="space">بطولاتي</h1>' +
      tournament +
      (cupId === undefined
        ? ""
        : btn(
            desk.cupOpen ? "اقفل التسجيل" : "افتح التسجيل",
            "changeRegistration()",
            "choice wide",
          )) +
      (live() && cloudData.review?.length
        ? sec("مدفوعات محتاجة مراجعة") +
          cloudData.review
            .filter((o) => o.cup === cupId)
            .map(
              (o) =>
                '<div class="panel">' +
                row("رقم العملية", Number(o.transaction_id)) +
                row("المبلغ", o.amount_cents / 100 + " جنيه") +
                '<p class="note">راجعها على Paymob. لو مفيش تذكرة، رجّع المبلغ.</p></div>',
            )
            .join("")
        : "") +
      (TOURNAMENTS
        ? (live() ? to("النتايج " + I("trophy"), "results", "choice wide") : "") +
          sec("مسودة خاصة") +
          (draft
            ? to("راجع المسودة " + I("arrow-right"), "draft", "item")
            : "<p>مفيش مسودة.</p>") +
          to((draft ? "عدّل البطولة " : "نظّم بطولة ") + I("plus"), "host")
        : ""),
  };
}

// national: 0 city, 1 café, 2 all of Egypt. rankCafe is the café shown on the café tab.
let national = 0,
  rankCity = null,
  rankCafe = null;
const games = ["EA FC", "Call of Duty", "Tekken"];
const roster = [
  ["زياد", "نور", "يوسف", "مريم", "عمر", "سلمى", "علي"],
  ["ملك", "حازم", "تقى", "مروان", "هنا", "أحمد", "منة"],
  ["مالك", "أدهم", "ندى", "كريم", "آية", "ريم", "ياسين"],
  ["محمد", "عمر طه", "سارة", "ليلى", "محمود", "رامي", "مي"],
];
function leaderboard() {
  const c = rankCity ?? city ?? 0,
    cafeIds = Object.keys(venues).map(Number),
    cf = cafeIds.includes(rankCafe) ? rankCafe : (cafeIds[0] ?? 0),
    cafeTab = national === 1;
  const stat = !window.TOURNAMENTS;
  const scores = (
    stat
      ? statScores(cf, cafeTab, c)
      : live()
      ? (cafeTab ? (cloudData.cafeScores ?? []).filter((x) => x.cafe === cf) : cloudData.scores)
          .filter((x) => x.game === game)
          .map((x) => ({
            city: x.city ?? 0,
            name: escapeText(x.handle),
            points: x.points,
          }))
      : cafeTab
        ? roster[(cf + 1) % roster.length].map((n, i) => ({
            name: n,
            city: 0,
            mine: identity && !identity.owner && cf === 0 && i === 4,
            points: 1500 - ((i + cf * 2 + game) % 7) * 90,
          }))
        : roster.flatMap((names, id) =>
          names.map((n, i) => ({
            name: n,
            city: id,
            mine: identity && !identity.owner && id === 0 && i === 4,
            points:
              1740 - ((i + (id + 2) * game) % 7) * 100 + id * 17 - game * 35,
          })),
        )
  )
    .filter((x) => cafeTab || (national === 2 || x.city === c))
    .sort((a, b) => b.points - a.points || (stat ? b.points / b.played - a.points / a.played || b.played - a.played : 0));
  const mine = scores.findIndex((a) => a.mine);
  const podium = [1, 0, 2]
    .map((i) => {
      const a = scores[i];
      return a
        ? '<div class="place p' +
            i +
            '">' +
            (i === 0 ? I("crown") : "") +
            '<div class="medal">' +
            (i + 1) +
            "</div><b>" +
            a.name +
            "</b><small>" +
            (cafeTab ? cafeName(cf) : cities[a.city][0]) +
            "</small><strong>" +
            a.points +
            "</strong>" +
            (stat ? "<small>" + a.wins + " فوز من " + matchCount(a.played) + "</small>" : "") +
            "</div>"
        : "";
    })
    .join("");
  return (
    head(stat ? periodLabel() : "موسم يناير", "home") +
    '<div class="row"><h1 class="compact">ترتيب اللعيبة</h1><span class="on">' +
    I("trophy") +
    "</span></div>" +
    choices(["المدينة", "السايبر", "مصر كلها"], national, "national") +
    (cafeTab
      ? '<select id="rankCafe" aria-label="السايبر" onchange="rankCafe=Number(this.value);render(false)">' +
        cafeIds.map((i) => '<option value="' + i + '"' + (i === cf ? " selected" : "") + ">" + cafeName(i) + "</option>").join("") +
        "</select>"
      : national
        ? ""
        : '<select id="rankCity" aria-label="مدينة الترتيب" onchange="rankCity=Number(this.value);render(false)">' +
        cities
          .map(
            ([n], i) =>
              '<option value="' +
              i +
              '" ' +
              (i === c ? "selected" : "") +
              ">" +
              n +
              "</option>",
          )
          .join("") +
        "</select>") +
    choices(games, game, "game") +
    (stat ? periodFilter() : "") +
    (!scores.length
      ? '<div class="panel"><h2>لسه مفيش نتائج</h2></div>'
      : '<div class="podium">' +
        podium +
        "</div>" +
        (mine >= 0
          ? '<div class="myRank">ترتيبك · عمر <strong>' +
            (mine + 1) +
            " من " +
            scores.length +
            "</strong> · " +
            scores[mine].points +
            " نقطة " +
            I("star") +
            "</div>"
          : "") +
        scores
          .slice(3)
          .map(
            (a, i) =>
              '<div class="rankLine ' +
              (a.mine ? "on" : "") +
              '"><b>' +
              (i + 4) +
              '</b><b class="grow">' +
              a.name +
              (a.mine ? " · إنت" : "") +
              "</b><small>" +
              (cafeTab ? cafeName(cf) : cities[a.city][0]) +
              "</small><b>" +
              a.points +
              (stat ? " نقطة · " + a.wins + " فوز من " + matchCount(a.played) : "") +
              "</b></div>",
          )
          .join(""))
  );
}
