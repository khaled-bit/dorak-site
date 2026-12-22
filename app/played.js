// Rankings from normal games played at a café (027). The café owner logs each game; the boards add up
// wins and games played. Tournament points are separate and stay hidden while TOURNAMENTS is off.
const demoStatRows = [],
  demoGames = [];
[
  ["زياد", "نور", "يوسف", "مريم", "عمر", "سلمى", "علي"],
  ["ملك", "حازم", "تقى", "مروان", "هنا", "أحمد", "منة"],
  ["مالك", "أدهم", "ندى", "كريم", "آية", "ريم", "ياسين"],
].forEach((names, cafe) =>
  names.forEach((handle, i) =>
    [0, 1, 2].forEach((game) =>
      demoStatRows.push({ handle, cafe, game, played: 40 - i * 3 - game * 2, wins: 28 - i * 4 - game }),
    ),
  ),
);
const statRows = () => (live() ? (cloudData.gameStats ?? []) : demoStatRows),
  cityOfCafe = (c) => (live() ? (cloudData.cafes.find((x) => x?.id === c)?.city ?? 0) : 0);
// One line per player for the chosen board: wins first, then win rate, then games played.
function statScores(cf, cafeTab, c) {
  const by = new Map();
  for (const x of statRows()) {
    if (x.game !== game || !(x.played > 0)) continue;
    if (cafeTab ? x.cafe !== cf : national !== 2 && cityOfCafe(x.cafe) !== c) continue;
    const o = by.get(x.handle) ?? { name: escapeText(x.handle), city: cityOfCafe(x.cafe), points: 0, played: 0 };
    o.points += x.wins;
    o.played += x.played;
    by.set(x.handle, o);
  }
  return [...by.values()].map((o) => ({ ...o, mine: !live() && !!identity && !identity.owner && o.name === "عمر" }));
}
function playedScreen() {
  const mineAt = assignedCafe(),
    list = live() ? (cloudData.cafeGames ?? []).filter((g) => g.cafe === mineAt) : demoGames;
  return (
    head("الألعاب", "owner") +
    '<div class="label">' + cafeName(mineAt) + '</div><h1 class="space">سجّل لعبة</h1>' +
    '<form onsubmit="logGame(event)"><label for="pGame">اللعبة</label><select id="pGame">' +
    games.map((g, i) => '<option value="' + i + '">' + g + "</option>").join("") +
    '</select><label for="pA">اللاعب الأول</label><input id="pA" required minlength="2" maxlength="20">' +
    '<label for="pB">اللاعب التاني</label><input id="pB" required minlength="2" maxlength="20">' +
    '<label for="pW">الفايز</label><select id="pW"><option value="a">اللاعب الأول</option><option value="b">اللاعب التاني</option></select>' +
    '<button class="cta">سجّل ' + I("check") + "</button></form>" +
    sec("آخر الألعاب") +
    (list.length
      ? list
          .slice(0, 8)
          .map(
            (g) =>
              '<div class="item"><div class="grow"><b>' + escapeText(g.a_name) + " ضد " + escapeText(g.b_name) + "</b><small>" +
              games[g.game] + " · الفايز " + escapeText(g.winner === "a" ? g.a_name : g.b_name) + "</small></div>" +
              btn("امسح", "undoGame(" + g.id + ")", "link orange") +
              "</div>",
          )
          .join("")
      : '<p class="sub">مفيش ألعاب لسه.</p>')
  );
}
function bumpDemo(handle, cafe, g, won, step) {
  let r = demoStatRows.find((x) => x.handle === handle && x.cafe === cafe && x.game === g);
  if (!r) demoStatRows.push((r = { handle, cafe, game: g, played: 0, wins: 0 }));
  r.played += step;
  r.wins += won ? step : 0;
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
  bumpDemo(a, assignedCafe(), g, w === "a", 1);
  bumpDemo(b, assignedCafe(), g, w === "b", 1);
  render(false);
}
function undoGame(id) {
  if (live()) return syncAction(() => window.cloud.undoGame(id));
  const i = demoGames.findIndex((x) => x.id === id);
  if (i < 0) return;
  const [x] = demoGames.splice(i, 1);
  bumpDemo(x.a_name, x.cafe, x.game, x.winner === "a", -1);
  bumpDemo(x.b_name, x.cafe, x.game, x.winner === "b", -1);
  render(false);
}
