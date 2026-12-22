// Rankings from normal games played at a café (027). The café owner logs each game; the boards add up
// wins and games played. Tournament points are separate and stay hidden while TOURNAMENTS is off.
const demoStatRows = [],
  demoGames = [];
const monthNames = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
// Today's month in Cairo, as [year, month 1 to 12].
function cairoMonth(offset = 0) {
  const t = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit" }).formatToParts(new Date()).map((x) => [x.type, x.value]),
  );
  const d = new Date(Date.UTC(Number(t.year), Number(t.month) - 1 + offset, 1));
  return [d.getUTCFullYear(), d.getUTCMonth() + 1];
}
const periodKey = ([y, m]) => y + "-" + String(m).padStart(2, "0") + "-01";
// Board period: a month of a year, a whole year (month 0), or all time (year 0). Defaults to this month.
let rankYear = null,
  rankMonth = null;
const rankPeriod = () => [rankYear ?? cairoMonth()[0], rankYear === 0 ? 0 : (rankMonth ?? cairoMonth()[1])];
function periodLabel() {
  const [y, m] = rankPeriod();
  return y === 0 ? "كل الوقت" : m === 0 ? "سنة " + y : monthNames[m - 1] + " " + y;
}
function periodFilter() {
  const [y, m] = rankPeriod(),
    years = [...new Set([cairoMonth()[0], ...statRows().map((x) => Number(String(x.period).slice(0, 4)))])].sort((a, b) => b - a);
  return (
    '<div class="period"><select id="rankYear" aria-label="السنة" onchange="rankYear=Number(this.value);render(false)">' +
    years.map((v) => '<option value="' + v + '"' + (v === y ? " selected" : "") + ">" + v + "</option>").join("") +
    '<option value="0"' + (y === 0 ? " selected" : "") + ">كل الوقت</option></select>" +
    (y === 0
      ? ""
      : '<select id="rankMonth" aria-label="الشهر" onchange="rankMonth=Number(this.value);render(false)"><option value="0"' +
        (m === 0 ? " selected" : "") + ">كل الشهور</option>" +
        monthNames.map((n, i) => '<option value="' + (i + 1) + '"' + (i + 1 === m ? " selected" : "") + ">" + n + "</option>").join("") +
        "</select>") +
    "</div>"
  );
}
[
  ["زياد", "نور", "يوسف", "مريم", "عمر", "سلمى", "علي"],
  ["ملك", "حازم", "تقى", "مروان", "هنا", "أحمد", "منة"],
  ["مالك", "أدهم", "ندى", "كريم", "آية", "ريم", "ياسين"],
].forEach((names, cafe) =>
  names.forEach((handle, i) =>
    [0, 1, 2].forEach((game) =>
      // This month, the last two months, and the same month a year ago, so the filter has something to filter.
      [[0, 1], [-1, 0.8], [-2, 0.6], [-12, 0.9]].forEach(([back, k]) =>
        demoStatRows.push({
          handle, cafe, game, period: periodKey(cairoMonth(back)),
          played: Math.round((40 - i * 3 - game * 2) * k),
          wins: Math.round((28 - i * 4 - game) * k * (back === -12 ? 0.6 + i / 10 : 1)),
          draws: Math.round((3 + (i % 3)) * k),
        }),
      ),
    ),
  ),
);
// Dorak's one global points rule, the same for every café, city and Egypt board.
const POINTS = { win: 10, draw: 3, loss: 0 };
const statRows = () => (live() ? (cloudData.gameStats ?? []) : demoStatRows),
  cityOfCafe = (c) => (live() ? (cloudData.cafes.find((x) => x?.id === c)?.city ?? 0) : 0);
// One line per player for the chosen board: wins first, then win rate, then games played.
function statScores(cf, cafeTab, c) {
  const by = new Map();
  for (const x of statRows()) {
    if (x.game !== game || !(x.played > 0)) continue;
    if (cafeTab ? x.cafe !== cf : national !== 2 && cityOfCafe(x.cafe) !== c) continue;
    const [y, m] = rankPeriod(),
      per = String(x.period ?? "");
    if (y && per.slice(0, 4) !== String(y)) continue;
    if (y && m && Number(per.slice(5, 7)) !== m) continue;
    const o = by.get(x.handle) ?? { name: escapeText(x.handle), city: cityOfCafe(x.cafe), points: 0, wins: 0, draws: 0, played: 0 };
    o.wins += x.wins;
    o.draws += x.draws ?? 0;
    o.points += x.wins * POINTS.win + (x.draws ?? 0) * POINTS.draw;
    o.played += x.played;
    by.set(x.handle, o);
  }
  return [...by.values()].map((o) => ({ ...o, mine: !live() && !!identity && !identity.owner && o.name === "عمر" }));
}
function matchCount(n) {
  if (n === 1) return "ماتش واحد";
  if (n === 2) return "ماتشين";
  return n + (n % 100 >= 3 && n % 100 <= 10 ? " ماتشات" : " ماتش");
}
function playedScreen() {
  const mineAt = assignedCafe(),
    list = live() ? (cloudData.cafeGames ?? []).filter((g) => g.cafe === mineAt) : demoGames;
  return (
    head("الماتشات", "owner") +
    '<div class="label">' + cafeName(mineAt) + '</div><h1 class="space">سجّل ماتش</h1>' +
    '<form onsubmit="logGame(event)"><label for="pGame">بتلعبوا إيه؟</label><select id="pGame">' +
    games.map((g, i) => '<option value="' + i + '">' + g + "</option>").join("") +
    '</select><label for="pA">اللاعب الأول</label><input id="pA" required minlength="2" maxlength="20">' +
    '<label for="pB">اللاعب التاني</label><input id="pB" required minlength="2" maxlength="20">' +
    '<label for="pW">الفايز</label><select id="pW"><option value="a">اللاعب الأول</option><option value="b">اللاعب التاني</option><option value="draw">تعادل</option></select>' +
    '<button class="cta">سجّل ' + I("check") + "</button></form>" +
    sec("آخر الماتشات") +
    (list.length
      ? list
          .slice(0, 8)
          .map(
            (g) =>
              '<div class="item"><div class="grow"><b>' + escapeText(g.a_name) + " ضد " + escapeText(g.b_name) + "</b><small>" +
              games[g.game] + " · " + (g.winner === "draw" ? "تعادل" : "الفايز " + escapeText(g.winner === "a" ? g.a_name : g.b_name)) + "</small></div>" +
              btn("امسح", "undoGame(" + g.id + ")", "link orange") +
              "</div>",
          )
          .join("")
      : '<p class="sub">لسه مفيش ماتشات.</p>')
  );
}
function bumpDemo(handle, cafe, g, result, step) {
  const period = periodKey(cairoMonth());
  let r = demoStatRows.find((x) => x.handle === handle && x.cafe === cafe && x.game === g && x.period === period);
  if (!r) demoStatRows.push((r = { handle, cafe, game: g, period, played: 0, wins: 0, draws: 0 }));
  r.played += step;
  r.wins += result === "win" ? step : 0;
  r.draws += result === "draw" ? step : 0;
}
function logGame(ev) {
  ev.preventDefault();
  const f = ev.target,
    g = Number(f.pGame.value),
    a = f.pA.value.trim(),
    b = f.pB.value.trim(),
    w = f.pW.value;
  if (live()) return syncAction(() => window.cloud.logGame(assignedCafe(), g, a, b, w));
  if (a.toLowerCase() === b.toLowerCase()) return alert("اختار لاعبين مختلفين.");
  const id = Math.max(0, ...demoGames.map((x) => x.id)) + 1;
  demoGames.unshift({ id, cafe: assignedCafe(), game: g, a_name: a, b_name: b, winner: w });
  bumpDemo(a, assignedCafe(), g, w === "draw" ? "draw" : w === "a" ? "win" : "loss", 1);
  bumpDemo(b, assignedCafe(), g, w === "draw" ? "draw" : w === "b" ? "win" : "loss", 1);
  render(false);
}
function undoGame(id) {
  if (live()) return syncAction(() => window.cloud.undoGame(id));
  const i = demoGames.findIndex((x) => x.id === id);
  if (i < 0) return;
  const [x] = demoGames.splice(i, 1);
  bumpDemo(x.a_name, x.cafe, x.game, x.winner === "draw" ? "draw" : x.winner === "a" ? "win" : "loss", -1);
  bumpDemo(x.b_name, x.cafe, x.game, x.winner === "draw" ? "draw" : x.winner === "b" ? "win" : "loss", -1);
  render(false);
}
