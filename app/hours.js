// Each café's weekly opening hours and its on/off switch for bookings (DK-49, backend/015_hours.sql).
// A week has 7 entries by weekday (0 Sunday .. 6 Saturday): null = closed, or [open, close] in whole
// hours. A close past 24 is after midnight: 26 = 2 AM the next day. Booking times are start hours
// (16 = 4 PM, 25 = 1 AM after a day that closes late); a session must end by closing time.
const defaultWeek = () => Array.from({ length: 7 }, () => [12, 26]),
  weekdayNames = ["الحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"],
  // The week in Egypt starts on Saturday.
  weekOrder = [6, 0, 1, 2, 3, 4, 5];
function weekOf(i) {
  return venues[i]?.[8] ?? defaultWeek();
}
function takingBookings(i) {
  return venues[i]?.[9] ?? true;
}
function hourLabel(h) {
  const x = ((h % 24) + 24) % 24;
  if (x === 0) return "12 بالليل";
  if (x < 6) return x + " الصبح";
  if (x < 12) return x + " ص";
  if (x === 12) return "12 الضهر";
  return x - 12 + " م";
}
// Weekday of booking day d: live days come from the Cairo calendar, sample days are Thu 14 to Sat 16.
function weekdayOf(d) {
  return live() && schedule[d] ? new Date(schedule[d]).getUTCDay() : (4 + d) % 7;
}
function dayHours(i, d) {
  return weekOf(i)[weekdayOf(d)] ?? null;
}
// Start hours a player can pick on day d: every whole hour the café is open, still ahead of now.
function startHours(i, d) {
  const w = dayHours(i, d),
    list = [];
  if (w) for (let h = w[0]; h < w[1]; h++) list.push(h);
  return live() ? list.filter((h) => Date.parse(slotDate(d, h)) > Date.now()) : list;
}
function fitsHours(i, d, h, n) {
  const w = dayHours(i, d);
  return !!w && h >= w[0] && h + n <= w[1];
}
function hoursLine(i) {
  if (!takingBookings(i)) return "مش بياخد حجوزات دلوقتي";
  const w = dayHours(i, 0);
  return w ? "فاتح النهارده من " + hourLabel(w[0]) + " لـ " + hourLabel(w[1]) : "مقفول النهارده";
}
// Booking screen: the start hours for the chosen day. Moves `time` onto the list when it is off it.
function timeChoices() {
  const list = startHours(v, day);
  if (!list.length)
    return '<p class="orange">' + (dayHours(v, day) ? "مواعيد اليوم ده خلصت." : "السايبر مقفول اليوم ده.") + "</p>";
  if (!list.includes(time)) time = list[0];
  return (
    '<div class="choices hours">' +
    list.map((h) => btn(hourLabel(h), "time=" + h + ";render(false)", "choice " + (time === h ? "chosen" : ""))).join("") +
    "</div>"
  );
}
// Why the chosen booking can't be confirmed, or "" when it can.
function bookingBlocked() {
  if (!takingBookings(v)) return "السايبر مش بياخد حجوزات دلوقتي.";
  if (!startHours(v, day).includes(time)) return "اختار يوم فيه مواعيد.";
  if (!fitsHours(v, day, time, hours))
    return "السايبر بيقفل " + hourLabel(dayHours(v, day)[1]) + ". قلّل المدة.";
  return "";
}
// Owner dashboard card: today's hours and the switch.
function openCard() {
  const c = assignedCafe(),
    on = takingBookings(c),
    w = dayHours(c, 0);
  return (
    '<div class="panel open">' +
    row(on ? "بتاخد حجوزات" : "الحجوزات واقفة", w ? hourLabel(w[0]) + " لـ " + hourLabel(w[1]) : "مقفول النهارده") +
    '<div class="row">' +
    btn(on ? "وقّف الحجوزات " + I("pause") : "شغّل الحجوزات " + I("play"), "toggleTaking()", "link") +
    to("مواعيد الشغل " + I("clock"), "hours", "link") +
    "</div></div>"
  );
}
function toggleTaking() {
  const c = assignedCafe(),
    on = !takingBookings(c);
  if (!on && !confirm("توقّف الحجوزات؟")) return;
  if (live()) return syncAction(() => window.cloud.setTaking(c, on));
  venues[c][9] = on;
  render(false);
}
const hourOptions = (from, to, chosen) =>
  Array.from({ length: to - from + 1 }, (_, n) => from + n)
    .map((h) => '<option value="' + h + '"' + (h === chosen ? " selected" : "") + ">" + hourLabel(h) + "</option>")
    .join("");
function hoursScreen() {
  const c = assignedCafe(),
    week = weekOf(c);
  return (
    head("مواعيد الشغل", "owner") +
    '<h1>مواعيد الشغل</h1>' +
    '<form class="panel week" onsubmit="saveHours(event)">' +
    weekOrder
      .map((d) => {
        const x = week[d];
        return (
          '<div class="day"><label><input type="checkbox" name="on' + d + '"' + (x ? " checked" : "") + "> " + weekdayNames[d] + "</label>" +
          '<select name="open' + d + '" aria-label="' + weekdayNames[d] + ' من">' + hourOptions(6, 23, x?.[0] ?? 12) + "</select><span>لـ</span>" +
          '<select name="close' + d + '" aria-label="' + weekdayNames[d] + ' لحد">' + hourOptions(13, 30, x?.[1] ?? 26) + "</select></div>"
        );
      })
      .join("") +
    '<button type="button" class="link" onclick="sameHours()">نفس مواعيد السبت لكل الأيام ' + I("copy") + "</button>" +
    '<button class="cta">احفظ المواعيد</button></form>'
  );
}
function sameHours() {
  const f = document.querySelector("form.week");
  for (const d of weekOrder) {
    f["on" + d].checked = f.on6.checked;
    f["open" + d].value = f.open6.value;
    f["close" + d].value = f.close6.value;
  }
}
function saveHours(ev) {
  ev.preventDefault();
  const f = ev.target,
    c = assignedCafe(),
    week = [];
  for (let d = 0; d < 7; d++) {
    if (!f["on" + d].checked) {
      week[d] = null;
      continue;
    }
    const a = Number(f["open" + d].value),
      b = Number(f["close" + d].value);
    if (b <= a) return alert("يوم " + weekdayNames[d] + ": القفل لازم بعد الفتح.");
    week[d] = [a, b];
  }
  if (live()) return syncAction(() => window.cloud.saveHours(c, week), "owner");
  venues[c][8] = week;
  go("owner");
}
function hoursScreens() {
  return { hours: hoursScreen };
}
