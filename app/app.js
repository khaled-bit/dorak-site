const main = document.querySelector("main"),
  I = (n) => '<i data-lucide="' + n + '"></i>',
  logo = '<img class="brand" src="brand-kit/logo-dark.svg" alt="Dorak دورك">',
  // [name, area, km, single price/hour, photo, multi price/hour]
  venues = [
    // [..., latitude, longitude]: sample locations in each area.
    // [..., weekly hours (hours.js; null = 12 PM to 2 AM every day), taking bookings]
    ["بيكسل هاوس", "مدينة نصر", "1.2", 80, "1593305841991-05c297ba4575", 120, 30.0561, 31.3301, null, true, 4.6, 38],
    ["ريبلاي لاونج", "مصر الجديدة", "2.8", 100, "1511512578047-dfb367046420", 150, 30.0911, 31.3225, [[14, 26], [14, 26], [14, 26], [14, 26], [14, 26], [14, 28], [14, 28]], true, 4.2, 21],
    ["ليفل أب", "القاهرة الجديدة", "6.4", 90, "1598550476439-6847785fcea6", 140, 30.0074, 31.4913, null, true, 4.8, 12],
  ],
  events = [
    // [title, format, day, time, fee, host café, scope ("cafe" or "egypt"), start in ms]
    ["كأس القاهرة", "EA FC • فردي", "الجمعة 15", "7 م", 100, 0, "cafe", Date.UTC(2027, 0, 15, 17)],
    ["مواجهة الليل", "COD • فردي", "السبت 16", "9 م", 75, 1, "cafe", Date.UTC(2027, 0, 16, 19)],
    ["دوري دورك مصر", "EA FC • فردي", "الجمعة 29", "8 م", 150, 2, "egypt", Date.UTC(2027, 0, 29, 18)],
  ],
  days = ["الخميس 14", "الجمعة 15", "السبت 16"];
// Sample rows for demo mode. Live mode rebuilds venues and events by database ID (syncCatalog).
const seedVenues = venues.map((x) => [...x]),
  seedEvents = events.map((x) => [...x]),
  cupPhoto = "1542751371-adc38448a05e",
  eventIds = () => Object.keys(events).map(Number),
  firstEvent = () => eventIds()[0] ?? 0,
  cafeName = (i) => venues[i]?.[0] ?? "",
  gameOf = (format) => format.split(" •")[0],
  // A booking is one PlayStation: single = 2 players and 2 controllers, multi = 4 and 4.
  modes = [
    [2, "سنجل", "2 لاعيبة · دراعين"],
    [4, "مالتي", "4 لاعيبة · 4 دراعات"],
  ],
  modeName = (n) => (n > 2 ? "مالتي" : "سنجل"),
  rate = (i, n) => (n > 2 ? venues[i]?.[5] : venues[i]?.[3]) ?? 0,
  twoLines = (title) => title.replace(" ", "<br>"),
  // National cups are open to players from every café; the host café only stages the final.
  egyptCup = (i) => events[i]?.[6] === "egypt",
  byStart = (ids) => ids.sort((a, b) => (events[a][7] ?? 0) - (events[b][7] ?? 0)),
  cupsAt = (c) => byStart(eventIds().filter((i) => events[i][5] === c));
let v = 0,
  e = 0,
  day = 0,
  // Start hour of the booking (18 = 6 PM); the choices follow the café's hours (hours.js).
  time = 18,
  hours = 2,
  book = null,
  joined = [],
  area = 0,
  origin = "home",
  cupTab = 0,
  cupBack = "cups",
  game = 0;
const go = (p) => {
    persist();
    location.hash = p;
  },
  btn = (label, action, cls = "cta") =>
    `<button class="${cls}" onclick="${action}">${label}</button>`,
  to = (label, p, cls) => btn(label, `go('${p}')`, cls),
  head = (title, p) =>
    `<header>${to(I("arrow-left"), p, "circle")}<b>${title}</b><span style="width:42px"></span></header>`,
  sec = (x, y = "", p) =>
    `<div class="row section"><h2>${x}</h2>${y ? to(y + " " + I("arrow-up-right"), p, "link") : ""}</div>`,
  row = (a, b) => `<div class="row"><p>${a}</p><b>${b}</b></div>`,
  choices = (values, x, key) =>
    '<div class="choices">' +
    values
      .map((a, i) =>
        btn(
          a,
          key + "=" + (key === "hours" ? i + 1 : i) + ";render(false)",
          "choice " + (x === i ? "chosen" : ""),
        ),
      )
      .join("") +
    "</div>",
  photo = (i) => `<img alt="" src="assets/${venues[i]?.[4] ?? seedVenues[0][4]}.jpg">`,
  cafe = (i) => {
    let [name, place, , cost] = venues[i],
      dist = distanceLabel(i);
    return btn(
      photo(i) +
        `<div class="grow"><h3>${name}</h3><small>${[place, dist && dist + " كم", ratingLabel(i)].filter(Boolean).join(" · ")}</small><div class="price">سنجل ${cost} · مالتي ${rate(i, 4)} جنيه / ساعة${i === 0 ? " · " + stats().ps + " أجهزة فاضية" : ""}</div></div>` +
        I("chevron-right"),
      `v=${i};origin=page;go('venue')`,
      "item",
    );
  },
  hero = (i = firstEvent()) => {
    const [title, format, date, start] = events[i] ?? seedEvents[0];
    return btn(
      `<span class="tag">${egyptCup(i) ? "مصر كلها · " : ""}سعر الساعة ${cupRate(i)} جنيه ${I(egyptCup(i) ? "flag" : "trophy")}</span><h1>${twoLines(title)}</h1><b>${gameOf(format)} · ${date} · ${start}${egyptCup(i) ? "<br>النهائي في " + cafeName(events[i][5]) : ""}</b><div class="pill">شوف البطولة ${I("arrow-up-right")}</div>`,
      `e=${i};cupBack=page;go('cup')`,
      "hero",
    );
  },
  cupCard = (i, where = true) => {
    const [title, format, date, start, , host] = events[i];
    return btn(
      `<img src="assets/${cupPhoto}.jpg" alt=""><div class="grow"><h2>${title}</h2><small>${gameOf(format)} · ${date} · ${start}</small>` +
        (egyptCup(i)
          ? `<small class="where">مصر كلها · النهائي في ${cafeName(host)} ${I("flag")}</small>`
          : where
            ? `<small class="where">${cafeName(host)} ${I("map-pin")}</small>`
            : "") +
        `<b>سعر الساعة ${cupRate(i)} جنيه · ${hoursText(cupHours(i))}</b></div>` +
        I("chevron-right"),
      `e=${i};cupBack=page;go('cup')`,
      "item event" + (egyptCup(i) ? " egypt" : ""),
    );
  },
  summary = () =>
    row("السايبر", cafeName(v)) +
    (book?.roomName
      ? row(
          "الأوضة",
          escapeText(book.roomName) +
            " · جهاز " +
            (book.ps + 1) +
            " · " +
            book.seats +
            " كرسي",
        )
      : "") +
    row("المعاد", labelDay(book) + " · " + hourLabel(time)) +
    row("بلايستيشن " + modeName(book?.seats ?? party) + " · " + hours + " س", rate(v, book?.seats ?? party) * hours + " جنيه"),
  ticket = (title, sub, details, code) =>
    `<div class="ticket">${I("circle-check")}<div class="label space" style="color:#333">${sub}</div><h1 class="compact">${title}</h1><div class="space">${details}</div><div class="code"><small>ورّي الكود للاستقبال</small><div class="big">${code}</div></div></div>`,
  players = ["Ziad", "Nour", "Youssef", "Mariam", "عمر", "Salma", "Ali"];
let page, timer;
function render(reset = true) {
  clearTimeout(timer);
  page = location.hash.slice(1) || "launch";
  if (adminRoutes.includes(page) && !identity?.owner)
    page = identity ? "home" : "login";
  if (adminPages.includes(page) && !identity?.admin) page = identity ? "home" : "login";
  if (page === "join" && !identity) {
    returnTo = "join";
    page = "login";
  }
  if (
    !identity &&
    ["passes", "entry", "receipt", "checkout", "waiting", "failed"].includes(
      page,
    )
  ) {
    returnTo = "home";
    page = "login";
  }
  if (!TOURNAMENTS) {
    if (["cups", "cup", "entry", "checkout", "waiting", "failed"].includes(page)) page = "home";
    if (["manage", "host", "draft", "results", "matches"].includes(page)) page = "owner";
  }
  if(page==="checkout"&&!paidReady())page="cup";
  if (page === "receipt" && !book) page = "passes";
  if (page === "entry" && !joined.includes(e)) page = "passes";
  if (page === "receipt" && book) {
    v = book.v;
    day = Math.max(0, book.day);
    time = book.time;
    hours = book.hours;
  }
  if (!events[e]) e = firstEvent();
  if (!venues[v]) v = Number(Object.keys(venues)[0] ?? 0);
  if (live()) desk.rooms = cloudData.cafes[currentCafe()]?.rooms ?? desk.rooms;
  let [name, place, dist, cost] = venues[v] ?? seedVenues[0],
    [title, format, date, start, prize, host] = events[e] ?? ["", "", "", "", 0, v],
    has = joined.includes(e);
  const screens = {
    ...ownerScreens(),
    ...accountScreens(),
    ...platformScreens(),
    ...profileScreens(),
    ...hoursScreens(),
    ...resultsScreens(),
    checkout: paymentScreen,
    waiting: () => paymentStatus(),
    failed: () => paymentStatus(true),
    city: cityScreen,
    launch: () =>
      `<button class="launch wide" aria-label="دورك. دوس عشان تكمّل" onclick="openApp()"><span class="label arabic" lang="ar" dir="rtl">يلا نلعب</span><img src="brand-kit/logo-dark.svg" alt="Dorak دورك"><span class="label">الدور عليك</span></button>`,
    welcome: () =>
      logo +
      '<div class="welcome"><img src="assets/strike.svg" alt=""></div><h1>احجز<br><span class="on">دورك.</span></h1><p>جهازك في أقرب سايبر، وترتيبك بين اللعيبة.</p>' +
      to("تسجيل الدخول " + I("arrow-right"), "login") +
      locateButton(
        "شوف السايبرات كضيف",
        "city===null?locate():go('home')",
      ).replace('class="cta"', 'class="link wide mid space"'),
    home: () =>
      `<header>${logo}${to(I("map-pin") + " القاهرة " + I("chevron-down"), "city", "pill")}${to(I("user-round"), "account", "avatar")}</header>` +
      (TOURNAMENTS ? hero() : "") +
      sec("سايبرات قريبة", "شوف الكل", "cafes") +
      // The first two listed cafés; live IDs can have gaps (a suspended café is skipped).
      Object.keys(venues).slice(0, 2).map((i) => cafe(Number(i))).join("") +
      sec("الموسم ده", "الترتيب", "ranks") +
      to(
        !identity || live() || identity.owner
          ? "شوف ترتيب اللعيبة " + I("trophy")
          : '<span class="avatar">ع</span><div class="grow"><h3>عمر · الخامس في القاهرة</h3><small>EA FC · 1,340 نقطة</small></div>' +
              I("chevron-right"),
        "ranks",
        "item",
      ),
    cafes: () =>
      head("القاهرة", "home") +
      "<h1>اختار سايبر</h1>" +
      choices(
        ["الكل", "مدينة نصر", "مصر الجديدة", "القاهرة الجديدة"],
        area,
        "area",
      ) +
      sec("سايبرات بلايستيشن") +
      sortBar() +
      (area ? cafe(area - 1) : sortedVenues(Object.keys(venues).map(Number)).map((i) => cafe(i)).join("")),
    venue: () =>
      head("تفاصيل السايبر", origin) +
      photo(v).replace("<img", '<img class="photo"') +
      `<div class="label">${hoursLine(v)}${distanceLabel(v) ? " · " + distanceLabel(v) + " كم" : ""}</div><h1 class="space compact">${name}</h1><p>${place}، القاهرة ${I("map-pin")}</p>${mapLink(v)}<div class="panel">${modes.map(([n, label, sub]) => row(label + " · " + sub, rate(v, n) + " جنيه / ساعة")).join("")}</div><h2>الألعاب المتاحة</h2><p class="sub">EA FC · Call of Duty · Tekken</p>` +
      (v === 0 || live()
        ? sec("الأوض دلوقتي · " + statusText()) +
          desk.rooms
            .map((r, i) => '<div class="item">' + capacity(i) + "</div>")
            .join("")
        : "") +
      pointsPanel(v) +
      (TOURNAMENTS
        ? sec("بطولات في " + name) +
          (cupsAt(v).length
            ? cupsAt(v).map((i) => cupCard(i, false)).join("")
            : '<p class="sub">مفيش بطولات دلوقتي.</p>')
        : "") +
      to("اختار المعاد " + I("arrow-right"), "book"),
    book: () =>
      head("احجز بلايستيشن", "venue") +
      `<h1 class="compact">${name}</h1><p class="sub">الدفع في السايبر</p>` +
      sec("سنجل ولا مالتي؟") +
      '<div class="choices modes">' +
      modes
        .map(([n, label, sub]) =>
          btn(
            `<b>${label}</b><small>${sub}</small><small>${rate(v, n)} جنيه / ساعة</small>`,
            `party=${n};render(false)`,
            "choice " + (party === n ? "chosen" : ""),
          ),
        )
        .join("") +
      "</div>" +
      sec(live() ? "اليوم" : "اليوم · يناير") +
      choices(days, day, "day") +
      sec("الساعة") +
      timeChoices() +
      sec("المدة") +
      choices(["ساعة", "ساعتين", "٣ ساعات"], hours - 1, "hours") +
      '<div class="panel">' +
      bookingOptions() +
      row("الإجمالي · " + modeName(party), rate(v, party) * hours + " جنيه") +
      "</div>" +
      (book && (live() || desk.visits["DK 7421"] !== 2)
        ? to("حجزك الحالي", "receipt")
        : bookingBlocked()
          ? '<p class="orange">' + bookingBlocked() + "</p>"
          : (v === 0 || live()) && selectedRoom < 0
          ? '<p class="orange">مفيش مكان في الميعاد ده</p>'
          : btn("أكّد الحجز " + I("arrow-right"), "reserve()")),
    receipt: () =>
      head("تذكرة الحجز", "passes") +
      ticket(name, "حجزك اتأكد", summary(), book.code || "DK 7421") +
      '<p class="note">الدفع في السايبر · تعالى قبلها بـ 10 دقايق</p>' +
      to("تذاكري", "passes") +
      (live() && paidReady() && book.state === "reserved"
        ? btn("إلغاء الحجز", "cancelBooking()", "link orange space")
        : ""),
    cups: () => {
      const all = byStart(eventIds()),
        egypt = all.filter(egyptCup),
        hosts = [...new Set(all.filter((i) => !egyptCup(i)).map((i) => events[i][5]))];
      return (
        head("البطولات", "home") +
        "<h1>بطولات قريبة</h1>" +
        choices(["الكل", "مصر كلها", "السايبرات"], cupTab, "cupTab") +
        (cupTab !== 2
          ? sec("بطولات مصر") +
            (egypt.length
              ? hero(egypt[0]) + egypt.slice(1).map((i) => cupCard(i)).join("")
              : '<p class="sub">مفيش بطولات مصر دلوقتي.</p>')
          : "") +
        (cupTab !== 1
          ? hosts.length
            ? hosts
                .map(
                  (c) =>
                    sec(cafeName(c), "السايبر", "venue").replace(
                      "go('venue')",
                      `v=${c};origin='cups';go('venue')`,
                    ) +
                    cupsAt(c)
                      .filter((i) => !egyptCup(i))
                      .map((i) => cupCard(i, false))
                      .join(""),
                )
                .join("")
            : sec("بطولات السايبرات") + '<p class="sub">مفيش بطولات دلوقتي.</p>'
          : "") +
        to("حسابي " + I("arrow-right"), "account", "link space")
      );
    },
    cup: () =>
      head("تفاصيل البطولة", cupBack) +
      (e !== firstEvent()
        ? `<img class="photo" alt="" src="assets/${cupPhoto}.jpg">`
        : `<div class="hero"><span class="tag">${format}</span><h1>${twoLines(title)}</h1></div>`) +
      (e !== firstEvent() ? `<h1>${title}</h1>` : "") +
      '<div class="panel">' +
      row("النوع", egyptCup(e) ? "بطولة مصر كلها" : "بطولة السايبر") +
      row(egyptCup(e) ? "النهائي في" : "السايبر", cafeName(host)) +
      row("البداية", date + " · " + start) +
      row("النظام", format) +
      row("سعر الساعة", cupRate(e) + " جنيه") +
      row("المدة", hoursText(cupHours(e))) +
      "</div>" +
      row("اللاعبين", countPlayers(e) + " / 32") +
      '<div class="bar"><div style="width:' +
      (countPlayers(e) * 100) / 32 +
      '%"></div></div>' +
      sec("هنلعب إزاي؟") +
      "<p>خروج المغلوب. تعالى قبلها بـ 20 دقيقة.</p>" +
      resultsList(e) +
      (!has && !paidReady() ? '<p class="orange space">الاشتراك مش متاح دلوقتي.</p>' : !has &&
      (countPlayers(e) >= 32 ||
        (live() ? !cloudData.cups[e]?.open : e === managedCup() && !desk.cupOpen))
        ? '<p class="orange space">التسجيل اتقفل</p>'
        : btn(
            has
              ? "شوف تذكرتك"
              : "اشترك بـ " + fee(e) + " جنيه " + I("arrow-right"),
            "enterCup()",
          )),
    entry: () =>
      head("تذكرة البطولة", "passes") +
      ticket(
        title,
        "اتسجّلت في البطولة",
        row("السايبر", cafeName(host)) +
          row("الماتش", date + " · " + start) +
          row("المدفوع", fee(e) + " جنيه") +
          row("اللاعب", playerName() + " · " + format),
        live()
          ? cloudData.entries
              .find((a) => a.player === identity?.id && a.cup === e)
              .code.slice(0, 8)
          : e
            ? "NO 025"
            : "CK 025",
      ) +
      '<p class="note">تعالى قبل الماتش بـ 20 دقيقة.</p>' +
      to("تفاصيل البطولة", "cup"),
    passes: () =>
      head(playerName(), "home") +
      "<h1>تذاكري</h1>" +
      rateCard() +
      sec("الحجوزات") +
      (book
        ? btn(
            I("ticket") +
              '<div class="grow"><h3>' +
              cafeName(book.v) +
              "</h3><small>" +
              labelDay(book) +
              " · " +
              hourLabel(book.time) +
              "</small></div>" +
              I("chevron-right"),
            "({v,day,time,hours}=book);go('receipt')",
            "item",
          )
        : to("احجز جهاز " + I("plus"), "cafes", "item")) +
      (!TOURNAMENTS ? "" : sec("البطولات") +
      (joined.length
        ? joined
            .map((i) =>
              btn(
                I("trophy") +
                  '<b class="grow">' +
                  (events[i]?.[0] ?? "") +
                  "</b>" +
                  I("chevron-right"),
                "e=" + i + ";go('entry')",
                "item",
              ),
            )
            .join("")
        : to("دوّر على بطولة " + I("plus"), "cups", "item"))),
    ranks: leaderboard,
    played: playedScreen,
    room: editRoom,
    host: () =>
      head("إدارة السايبر", "manage") +
      '<div class="label">' + cafeName(assignedCafe()) + ' · المنظّم</div><h1 class="space">نظّم بطولة</h1><form onsubmit="saveDraft(event)"><label for="name">اسم البطولة</label><input id="name" required maxlength="30" value="تحدي الجمعة"><label for="game">اللعبة</label><select id="game"><option>EA FC</option><option>Call of Duty</option><option>Tekken</option></select><label for="start">المعاد</label><input id="start" required type="datetime-local" value="2027-01-22T19:00"><label for="reward">سعر الساعة بالجنيه</label><input id="reward" type="number" required min="1" max="4000" value="40"><label for="hrs">عدد الساعات</label><select id="hrs"><option>1</option><option>2</option><option selected>3</option><option>4</option><option>5</option><option>6</option></select><p class="note">32 لاعب · خروج المغلوب · دفع أونلاين</p><button class="cta">عاين البطولة ' +
      I("arrow-right") +
      "</button></form>",
    draft: () =>
      head("معاينة البطولة", "host") +
      '<div class="label">مسودة خاصة · ' + cafeName(assignedCafe()) + '</div><h1 class="space compact" id="draftTitle"></h1><div class="panel" id="draftInfo"></div>' +
      btn("انشر البطولة " + I("send"), "publishDraft()") +
      to("عدّل المسودة", "host", "link wide mid"),
  };
  main.className =
    page === "launch" ? "intro launchWrap" : page === "welcome" ? "intro" : "";
  main.style.padding = page === "launch" ? "0" : "";
  const ownerMode = [
    "owner",
    "room",
    "stations",
    "reservations",
    "manage",
    "played",
    "host",
    "draft",
    "loyalty",
    "hours",
    "results",
    "matches",
  ].includes(page);
  if (["city", "login", "signup", "demo", "account"].includes(page))
    main.className = "intro";
  main.innerHTML =
    city > 0 && ["home", "cafes", "cups"].includes(page)
      ? localFeed()
      : (screens[page] || screens.home)();
  if (page === "launch" && !location.search) timer = setTimeout(openApp, 2200);
  if (ownerMode) main.innerHTML += ownerNav();
  else if (!main.className && !adminPages.includes(page))
    main.innerHTML +=
      "<nav>" +
      [
        ["home", "house", "الرئيسية"],
        ["cafes", "gamepad-2", "سايبرات"],
        ...(TOURNAMENTS ? [["cups", "trophy", "بطولات"]] : []),
        ["ranks", "chart-no-axes-column", "الترتيب"],
        ["passes", "ticket", "تذاكري"],
      ]
        .map(([p, icon, label]) =>
          to(
            I(icon) + label,
            p,
            ({
              venue: "cafes",
              book: "cafes",
              receipt: "passes",
              entry: "passes",
              cup: "cups",
              host: "cups",
              draft: "cups",
            }[page] || page) === p
              ? "on"
              : "",
          ),
        )
        .join("") +
      "</nav>";
  if (live() && ownerMode) {
    const label = main.querySelector(".label");
    if (label) label.textContent = cafeName(assignedCafe());
  }
  if (page === "room")
    document.getElementById("roomName").value =
      desk.rooms[editing]?.name || "أوضة " + (editing + 1);
  if (page === "host" && draft)
    document
      .querySelectorAll("input,select")
      .forEach((a, i) => (a.value = draft[i]));
  if (page === "draft") {
    let [n, g, t, r, h] = draft || [
      "تحدي الجمعة",
      "EA FC",
      "2027-01-22T19:00",
      "40",
      "3",
    ];
    document.querySelector("#draftTitle").textContent = n;
    document.querySelector("#draftInfo").innerHTML =
      row("اللعبة", g) +
      row("البداية", t.replace("T", " · ")) +
      row("سعر الساعة", Number(r) + " جنيه") +
      row("المدة", hoursText(Number(h))) +
      row("الإجمالي", Number(r) * Number(h) + " جنيه") +
      row("الاشتراك", "أونلاين · 32 مكان");
  }
  document.querySelector("header .avatar")?.setAttribute("aria-label", "حسابي");
  document.querySelector("header .circle")?.setAttribute("aria-label", "رجوع");
  lucide.createIcons();
  if (reset) scrollTo(0, 0);
}
let draft;
// Only packaged builds retain demo data. The design preview always opens fresh.
const storageKey = "dorak.ar.v2";
const mobile = document.documentElement.hasAttribute("data-mobile");
if (mobile) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved) {
      city = saved.city ?? null;
      if (saved.identity?.id?.startsWith("demo-"))
        ({ book, joined, draft, desk, identity, mode } = saved);
      // Saved before DK-49, time was slot 0, 1 or 2 (4, 6, 8 PM).
      if (book && book.time < 3) book.time = 16 + 2 * book.time;
    }
  } catch {
    /* Use the default empty wallet if storage is unavailable. */
  }
}
function persist() {
  if (!mobile) return;
  try {
    if (live() && identity) localStorage.setItem("view." + identity.id, mode);
    localStorage.setItem(
      storageKey,
      JSON.stringify(
        demo() ? { book, joined, draft, city, desk, identity, mode } : { city },
      ),
    );
  } catch {
    console.warn("Passes will only be available during this session.");
  }
}
function saveDraft(event) {
  event.preventDefault();
  draft = Array.from(event.target.elements)
    .slice(0, 5)
    .map((x) => x.value);
  go("draft");
}
window.onhashchange = () => render();
render();

if (window.cloud && !demo())
  window.cloud
    .resume()
    .then((id) => {
      if (id && !identity) return signedIn(id);
      if (!identity) return loadGuest();
    })
    .catch(() => {});
