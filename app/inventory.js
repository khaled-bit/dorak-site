// One inventory feeds the owner floor, venue cards and booking checks.
// PS state: -1 maintenance, 0 ready, positive values are walk-in seats.
function room(name, chairs, ps, exclusive = false) {
  return {
    name,
    chairs,
    exclusive,
    closed: false,
    stations: Array(ps).fill(0),
  };
}
const initialRooms = () => [
  room("الصالة", 8, 4),
  room("غرفة خاصة 1", 4, 1, true),
  room("غرفة خاصة 2", 2, 1, true),
];
let editing = 0,
  selectedRoom = 0,
  party = 2;
const samples = [
  {
    id: "DK 1930",
    name: "نور",
    room: 0,
    ps: 0,
    seats: 2,
    day: 0,
    time: 16,
    hours: 1,
  },
  {
    id: "DK 3826",
    name: "علي",
    room: 0,
    ps: 1,
    seats: 2,
    day: 0,
    time: 20,
    hours: 2,
  },
];
function visits() {
  if (live())
    return cloudData.bookings
      .filter((a) => a.cafe === assignedCafe() && availableNow(a))
      .map(bookingRow);
  return [
    ...samples,
    ...(book?.v === 0 ? [{ ...book, name: playerName(), id: "DK 7421" }] : []),
  ];
}
function assignments(i, slot) {
  const list = live()
    ? cloudData.slots
        .filter((a) => a.cafe === currentCafe() && availableNow(a))
        .map(bookingRow)
    : visits();
  return list.filter(
    (b) =>
      b.room === i &&
      ((live() ? !slot && b.state === "playing" : desk.visits[b.id] === 1) ||
        (slot &&
          (live() || !desk.visits[b.id]) &&
          // Hours from the start of day 0, so a 1 AM session (time 25) overlaps correctly.
          slot.day * 24 + slot.time < b.day * 24 + b.time + b.hours &&
          b.day * 24 + b.time < slot.day * 24 + slot.time + slot.hours)),
  );
}
// A walk-in (station value > 0) holds its PS only for the next 3 hours (backend/014_walkins.sql).
function slotSoon(slot) {
  if (!slot) return true;
  if (live()) return Date.parse(slotDate(slot.day, slot.time)) < Date.now() + 3 * 3600000;
  // Sample "now" is Thursday 4 PM.
  return slot.day === 0 && slot.time < 18;
}
function roomState(i, slot) {
  const r = desk.rooms[i],
    allocated = assignments(i, slot),
    soon = slotSoon(slot);
  const used =
    (soon ? r.stations.reduce((n, x) => n + Math.max(0, x), 0) : 0) +
    allocated.reduce((n, b) => n + b.seats, 0);
  const blocked = r.closed || (r.exclusive && used > 0);
  const seats = blocked ? 0 : Math.max(0, r.chairs - used);
  const ready = r.stations
    .map((s, n) => ((s === 0 || (s > 0 && !soon)) && !allocated.some((b) => b.ps === n) ? n : -1))
    .filter((n) => n >= 0);
  const ps = ready.slice(0, Math.min(seats, r.exclusive ? 1 : ready.length));
  return { r, ps, seats, used, allocated, empty: used === 0 && ps.length > 0 };
}
function stats(slot) {
  const list = desk.rooms.map((_, i) => roomState(i, slot));
  return {
    rooms: list.filter((x) => x.empty).length,
    ps: list.reduce((n, x) => n + x.ps.length, 0),
    total: list.reduce((n, x) => n + x.r.stations.length, 0),
    chairs: list.reduce((n, x) => n + (x.ps.length ? x.seats : 0), 0),
  };
}
function statusText() {
  return stats().ps + " أجهزة فاضية";
}
function capacity(i, owner = false) {
  const { r, ps, seats, used } = roomState(i);
  // Players see what they can book: a private room is booked whole, the hall per device.
  if (!owner)
    return (
      '<div class="grow"><h3>' +
      escapeText(r.name) +
      ' <small class="on">' +
      (r.closed ? "مقفولة" : !ps.length ? (r.exclusive ? "محجوزة" : "مليانة") : "فاضية") +
      "</small></h3><small>" +
      (r.exclusive
        ? "أوضة خاصة · لحد " + r.chairs + " لاعيبة"
        : ps.length + " أجهزة فاضية") +
      "</small></div>"
    );
  const status = r.closed
    ? "مقفولة"
    : !ps.length
      ? "مش متاحة"
      : used
        ? "مشتركة"
        : "فاضية";
  return (
    '<div class="grow"><h3>' +
    escapeText(r.name) +
    ' <small class="on">' +
    status +
    "</small></h3><small>" +
    ps.length +
    " / " +
    r.stations.length +
    " أجهزة فاضية · " +
    seats +
    " / " +
    r.chairs +
    " كراسي فاضية</small></div>" +
    (owner ? I("chevron-right") : "")
  );
}
function escapeText(t) {
  const node = document.createElement("span");
  node.textContent = t;
  return node.innerHTML;
}
function floorScreen() {
  const a = stats();
  return (
    head(cafeName(assignedCafe()), "owner") +
    '<h1>الأوض والأجهزة</h1><div class="panel">' +
    row("أوض فاضية", a.rooms + " / " + desk.rooms.length) +
    row("أجهزة متاحة", a.ps + " / " + a.total) +
    row("كراسي متاحة", a.chairs) +
    "</div>" +
    pricePanel() +
    locationPanel() +
    desk.rooms
      .map((r, i) =>
        btn(capacity(i, true), "editing=" + i + ";go('room')", "item"),
      )
      .join("") +
    btn("زوّد أوضة " + I("plus"), "editing=desk.rooms.length;go('room')")
  );
}
function editRoom() {
  const r = desk.rooms[editing] || room("أوضة " + (editing + 1), 4, 1);
  const active = assignments(editing),
    existing = !!desk.rooms[editing];
  const stations = r.stations
    .map((s, n) => {
      const booked = active.find((x) => x.ps === n);
      return (
        '<div class="row"><label for="ps' +
        n +
        '">جهاز ' +
        (n + 1) +
        '</label><select class="psEdit" id="ps' +
        n +
        '" ' +
        (booked ? "disabled" : "") +
        ">" +
        (booked
          ? '<option value="0">' +
            booked.name +
            " · " +
            booked.seats +
            " كرسي</option>"
          : [-1, 0, 1, 2, 3, 4]
              .map(
                (k) =>
                  '<option value="' +
                  k +
                  '" ' +
                  (s === k ? "selected" : "") +
                  ">" +
                  (k === -1
                    ? "صيانة"
                    : k === 0
                      ? "فاضي"
                      : "من غير حجز · " + k + " كرسي") +
                  "</option>",
              )
              .join("")) +
        "</select></div>"
      );
    })
    .join("");
  return (
    head("إعدادات الأوضة", "stations") +
    '<h1 class="compact">' +
    (existing ? "عدّل الأوضة" : "زوّد أوضة") +
    '</h1><form id="roomForm" onsubmit="saveRoom(event)"><label for="roomName">اسم الأوضة</label><input id="roomName" maxlength="24" required><div class="row"><div><label for="chairs">عدد الكراسي</label><input id="chairs" type="number" min="1" max="200" required value="' +
    r.chairs +
    '"></div><div><label for="consoles">عدد الأجهزة</label><input id="consoles" type="number" min="1" max="40" required value="' +
    r.stations.length +
    '"></div></div><label for="mode">نوع الحجز</label><select id="mode"><option>مشتركة</option><option ' +
    (r.exclusive ? "selected" : "") +
    '>خاصة · جهاز واحد</option></select><label><input type="checkbox" id="closed" ' +
    (r.closed ? "checked" : "") +
    "> اقفل الأوضة</label>" +
    stations +
    '<p class="orange" id="roomError" role="alert"></p>' +
    btn("احفظ التغييرات", "") +
    "</form>"
  );
}
async function saveRoom(ev) {
  ev.preventDefault();
  const form = ev.target,
    field = (id) => form.querySelector("#" + id);
  const fail = (msg) => (field("roomError").textContent = msg);
  const n = Number(field("consoles").value),
    chairs = Number(field("chairs").value),
    name = field("roomName").value.trim();
  const states = Array.from(form.querySelectorAll(".psEdit"), (x) =>
    Number(x.value),
  );
  const exclusive = field("mode").selectedIndex === 1,
    closed = field("closed").checked;
  const linked = visits().filter(
    (b) => b.room === editing && desk.visits[b.id] !== 2,
  );
  if (
    !name ||
    desk.rooms.some(
      (r, i) => i !== editing && r.name.toLowerCase() === name.toLowerCase(),
    )
  )
    return fail("الاسم ده مستخدم.");
  if (exclusive && n !== 1)
    return fail("الأوضة الخاصة فيها جهاز واحد بس.");
  if (states.slice(n).some((s) => s > 0))
    return fail("خلّص اللعب الأول قبل ما تشيل الجهاز.");
  if (closed && (linked.length || states.some((s) => s > 0)))
    return fail("الأوضة فيها حجوزات أو لاعبين.");
  if (linked.some((b) => b.ps >= n || states[b.ps] === -1))
    return fail("الجهاز ده محجوز.");
  const next = room(name, chairs, n, exclusive);
  next.closed = closed;
  next.stations = next.stations.map((_, i) => states[i] || 0);
  const occupied = next.stations.reduce((a, x) => a + Math.max(0, x), 0);
  if (occupied + assignments(editing).reduce((a, b) => a + b.seats, 0) > chairs)
    return fail("اللاعبين أكتر من الكراسي.");
  if (linked.some((b) => b.seats > chairs))
    return fail("فيه حجز محتاج كراسي أكتر.");
  const before = desk.rooms[editing];
  desk.rooms[editing] = next;
  if (
    linked.some(
      (b) =>
        (live() || !desk.visits[b.id]) &&
        (roomState(editing, b).used > chairs || next.stations[b.ps] !== 0),
    )
  ) {
    if (before) desk.rooms[editing] = before;
    else desk.rooms.pop();
    return fail("التغيير ده بيتعارض مع حجز.");
  }
  if (live()) {
    const rooms = desk.rooms.slice();
    if (before) desk.rooms[editing] = before;
    else desk.rooms.pop();
    return syncAction(
      () =>
        window.cloud.saveFloor(
          rooms,
          cloudData.cafes[assignedCafe()].version,
          assignedCafe(),
        ),
      "stations",
    );
  }
  go("stations");
}
function bookingOptions() {
  if (!live() && v !== 0) return "";
  const slot = { day, time, hours };
  const available = desk.rooms.map((r, i) => roomState(i, slot));
  const fits = (x) => x.ps.length && x.seats >= party;
  if (!available[selectedRoom] || !fits(available[selectedRoom]))
    selectedRoom = available.findIndex(fits);
  return (
    '<div class="roomPick"><label for="roomPick">الأوضة</label><select id="roomPick" onchange="selectedRoom=Number(this.value);render(false)">' +
    (selectedRoom < 0 ? "<option>مفيش أوض متاحة</option>" : "") +
    available
      .map(
        (x, i) =>
          '<option value="' +
          i +
          '" ' +
          (i === selectedRoom ? "selected " : "") +
          (fits(x) ? "" : "disabled") +
          ">" +
          escapeText(x.r.name) +
          " · " +
          (x.r.exclusive
            ? "الأوضة كلها · لحد " + x.r.chairs + " لاعيبة"
            : x.ps.length + " أجهزة فاضية") +
          "</option>",
      )
      .join("") +
    "</select></div>"
  );
}
function reserve() {
  if (!identity) return signInFor("book");
  if (book?.v === 0 && desk.visits["DK 7421"] !== 2) return go("receipt");
  if (bookingBlocked()) return render(false);
  const slot = { day, time, hours, v };
  if (live() || v === 0) {
    const x = selectedRoom >= 0 && roomState(selectedRoom, slot);
    if (!x || !x.ps.length || x.seats < party) return render(false);
    Object.assign(slot, {
      room: selectedRoom,
      roomName: x.r.name,
      ps: x.ps[0],
      seats: party,
    });
  }
  if (live())
    return syncAction(
      () =>
        window.cloud.book({
          cafe: v,
          room: slot.room ?? 0,
          ps: slot.ps ?? 0,
          seats: slot.seats ?? 2,
          starts: slotDate(day, time),
          hours,
        }),
      "receipt",
    );
  delete desk.visits["DK 7421"];
  book = slot;
  go("receipt");
}
function visitPanel(b) {
  const state = desk.visits[b.id] || 0;
  const x = roomState(b.room);
  const canStart =
    !x.r.closed &&
    x.r.stations[b.ps] === 0 &&
    !x.allocated.some((a) => a.ps === b.ps) &&
    x.seats >= b.seats;
  const action =
    state === 2
      ? '<b class="on">خلص</b>'
      : !state && !canStart
        ? "<p>الجهاز مش فاضي</p>"
        : btn(
            state ? "إنهاء اللعب" : "سجّل الحضور",
            "updateVisit('" + b.id + "'," + (state + 1) + ")",
            "link",
          );
  return (
    '<div class="panel"><div class="row"><h3>' +
    (live() ? avatarHtml(profileOf(b.customer), b.name) + " " : "") +
    b.name +
    " · " +
    rate(assignedCafe(), b.seats) * b.hours +
    ' جنيه</h3><b class="on">' +
    b.id +
    "</b></div><p>" +
    labelDay(b) +
    " · " +
    hourLabel(b.time) +
    "</p><small>" +
    escapeText(x.r.name) +
    " · جهاز " +
    (b.ps + 1) +
    " · " +
    b.seats +
    " كرسي</small><br>" +
    action +
    "</div>"
  );
}
