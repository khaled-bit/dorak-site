// Tournament results. The café owner is the organizer: adds matches and enters the score of
// each game (backend/019_results.sql). Everyone else only reads them.
let rc = null;
const roundNames = ["", "دور الـ 32", "دور الـ 16", "ربع النهائي", "نصف النهائي", "النهائي"];
const matchesOf = (cup) =>
  (cloudData?.matches ?? []).filter((m) => m.cup === cup).sort((a, b) => a.round - b.round || a.id - b.id);
const gamesOf = (m) =>
  (cloudData?.games ?? []).filter((g) => g.match === m).sort((a, b) => a.game_no - b.game_no);
const wonGames = (m) => {
  const g = gamesOf(m);
  if (cloudData?.cups[rcOf(m)]?.score_mode === "points") return [g.reduce((s, x) => s + x.score_a, 0), g.reduce((s, x) => s + x.score_b, 0)];
  return [g.filter((x) => x.score_a > x.score_b).length, g.filter((x) => x.score_b > x.score_a).length];
};
const rcOf = (m) => (cloudData?.matches ?? []).find((x) => x.id === m)?.cup;
const cupDone = (c) => !!cloudData?.cups[c]?.finished_at;
// Level on games and on total points: the organizer picks the winner (penalties, extra time, replay).
const levelMatch = (m) => {
  const g = gamesOf(m.id);
  if (!g.length) return false;
  const sum = (k) => g.reduce((t, x) => t + x[k], 0);
  if (cloudData?.cups[m.cup]?.score_mode === "points") return sum("score_a") === sum("score_b");
  const [a, b] = wonGames(m.id);
  return a === b && sum("score_a") === sum("score_b");
};
function matchCard(m, edit) {
  const [wa, wb] = wonGames(m.id),
    games = gamesOf(m.id);
  return (
    '<div class="panel match"><div class="row"><h3>' + escapeText(m.a_name) + "</h3><b>" + wa + " - " + wb +
    "</b><h3>" + escapeText(m.b_name) + "</h3></div>" +
    games
      .map(
        (g) =>
          '<div class="row"><p>لعبة ' + g.game_no + "</p><b>" + g.score_a + " - " + g.score_b + "</b>" +
          (edit ? btn(I("x"), "removeGame(" + m.id + "," + g.game_no + ")", "link") : "") + "</div>",
      )
      .join("") +
    (edit
      ? '<form class="row" onsubmit="saveGame(event,' + m.id + "," + (games.length + 1) +
        ')"><input name="a" type="number" min="0" max="999" required aria-label="' + escapeText(m.a_name) +
        '"><input name="b" type="number" min="0" max="999" required aria-label="' + escapeText(m.b_name) +
        '"><button class="link">سجّل اللعبة ' + I("check") + "</button></form>" +
        (levelMatch(m)
          ? '<label for="w' + m.id + '">الفايز</label><select id="w' + m.id + '" onchange="pickWinner(' + m.id + ',this.value)">' +
            [["", "اختار"], ["a", m.a_name], ["b", m.b_name]]
              .map(([k, t]) => '<option value="' + k + '"' + ((m.winner ?? "") === k ? " selected" : "") + ">" + escapeText(t) + "</option>")
              .join("") +
            "</select>"
          : "") +
        btn("امسح الماتش " + I("trash-2"), "removeMatch(" + m.id + ")", "link orange")
      : m.winner && levelMatch(m)
        ? '<p class="sub">الفايز: ' + escapeText(m.winner === "a" ? m.a_name : m.b_name) + "</p>"
        : "") +
    "</div>"
  );
}
// Read-only list for players, grouped by round.
function resultsList(cup) {
  const list = matchesOf(cup);
  if (!live() || !list.length) return "";
  let last = 0;
  return (
    sec("النتائج") +
    list
      .map((m) => {
        const title = m.round !== last ? '<h3 class="space">' + roundNames[m.round] + "</h3>" : "";
        last = m.round;
        return title + matchCard(m, false);
      })
      .join("")
  );
}
function resultsScreen() {
  const c = assignedCafe(),
    cups = live() ? cloudData.cups.filter((x) => x && x.cafe === c) : [];
  return (
    head("النتائج", "owner") +
    '<div class="label">' + cafeName(c) + "</div>" +
    '<h1 class="space">نتايج البطولات</h1>' +
    (cups.length
      ? cups
          .map(
            (x) =>
              btn(
                '<span class="avatar">' + I("trophy") + '</span><div class="grow"><h3>' + escapeText(x.title) +
                  "</h3><small>" + matchesOf(x.id).length + " ماتش</small></div>" +
                  '<span class="tag">' + (x.finished_at ? "خلصت" : "شغّالة") + "</span>",
                "openResults(" + x.id + ")",
                "item",
              ),
          )
          .join("")
      : "<p>مفيش بطولات.</p>")
  );
}
function openResults(cup) {
  rc = cup;
  go("matches");
}
function matchesScreen() {
  const cup = cloudData?.cups[rc];
  if (!cup) return head("النتائج", "results") + "<p>مفيش بطولة.</p>";
  const done = !!cup.finished_at,
    players = cloudData.entries.filter((x) => x.cup === rc).map((x) => x.player),
    name = (id) => escapeText(profileOf(id)?.display_name ?? "لاعب"),
    options = players.map((id) => '<option value="' + escapeText(id) + '">' + name(id) + "</option>").join("");
  return (
    head("نتايج " + escapeText(cup.title), "results") +
    '<div class="row"><h1>' + escapeText(cup.title) + '</h1><span class="tag">' + (done ? "خلصت" : "شغّالة") + "</span></div>" +
    (done
      ? '<p class="sub">' + (cup.score_mode === "points" ? "الفوز بمجموع النقاط" : "الفوز بعدد الألعاب") + "</p>"
      : '<label for="mode">طريقة النتيجة</label><select id="mode" onchange="setMode(this.value)">' +
        [["games", "عدد الألعاب"], ["points", "مجموع النقاط"]]
          .map(([k, t]) => '<option value="' + k + '"' + ((cup.score_mode ?? "games") === k ? " selected" : "") + ">" + t + "</option>")
          .join("") +
        "</select>") +
    (matchesOf(rc).length ? "" : "<p>مفيش ماتشات لسه.</p>") +
    matchesOf(rc).map((m) => matchCard(m, !done)).join("") +
    (done
      ? ""
      : '<form class="panel" onsubmit="newMatch(event)"><label for="mA">اللاعب الأول</label><select id="mA" required>' + options +
        '</select><label for="mB">اللاعب التاني</label><select id="mB" required>' + options +
        '</select><label for="mR">الدور</label><select id="mR">' +
        [1, 2, 3, 4, 5].map((r) => '<option value="' + r + '">' + roundNames[r] + "</option>").join("") +
        '</select><button class="cta">ضيف ماتش</button></form>' +
        btn("خلّص البطولة " + I("flag"), "endCup()", "choice wide"))
  );
}
function pickWinner(match, w) {
  return syncAction(() => window.cloud.setMatchWinner(match, w || null));
}
function setMode(mode) {
  return syncAction(() => window.cloud.setScoreMode(rc, mode));
}
function newMatch(ev) {
  ev.preventDefault();
  const f = ev.target;
  if (f.mA.value === f.mB.value) return alert("اختار لاعبين مختلفين.");
  return syncAction(() => window.cloud.addMatch(rc, f.mA.value, f.mB.value, Number(f.mR.value)));
}
function saveGame(ev, match, no) {
  ev.preventDefault();
  const f = ev.target;
  return syncAction(() => window.cloud.recordGame(match, no, Number(f.a.value), Number(f.b.value)));
}
function removeGame(match, no) {
  if (confirm("تمسح اللعبة دي؟")) return syncAction(() => window.cloud.deleteGame(match, no));
}
function removeMatch(match) {
  if (confirm("تمسح الماتش ده؟")) return syncAction(() => window.cloud.deleteMatch(match));
}
function endCup() {
  if (confirm("تخلّص البطولة؟ النتايج هتتقفل وتتحسب في الترتيب.")) return syncAction(() => window.cloud.finishCup(rc));
}
function resultsScreens() {
  return { results: resultsScreen, matches: matchesScreen };
}
