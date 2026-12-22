// Ratings after a visit (DK-47, backend/016_ratings.sql). Venue rows: [10] average, [11] count.
// A player rates a finished visit 1 to 5 from Tickets; cafés show the average and can be sorted by it.
const demoRated = {};
let cafeSort = "";
function ratingOf(i) {
  const n = venues[i]?.[11] ?? 0;
  return n ? { avg: venues[i][10], n } : null;
}
function ratingLabel(i) {
  const r = ratingOf(i);
  return r ? r.avg.toFixed(1) + " ★" : "";
}
// Own finished visits not rated yet. Live: cloudData.visited (last 14 days) minus cloudData.ratings.
function toRate() {
  if (live())
    return (cloudData.visited ?? []).filter((b) => !(cloudData.ratings ?? []).some((r) => r.booking === b.id));
  return book?.v !== undefined && desk.visits["DK 7421"] === 2 && !demoRated["DK 7421"] ? [{ id: "DK 7421", cafe: book.v }] : [];
}
function rateCard() {
  const b = toRate()[0];
  if (!b) return "";
  return (
    '<div class="panel rate"><h3>قيّم ' + cafeName(b.cafe) + '</h3><div class="stars">' +
    [1, 2, 3, 4, 5]
      .map((n) => '<button class="star" aria-label="' + n + ' من 5" onclick="rateVisit(\'' + b.id + "'," + n + "," + b.cafe + ')">★</button>')
      .join("") +
    "</div></div>"
  );
}
function rateVisit(id, n, c) {
  if (live()) return syncAction(() => window.cloud.rateVisit(id, n));
  demoRated[id] = n;
  const r = venues[c],
    count = r[11] ?? 0;
  r[10] = ((r[10] ?? 0) * count + n) / (count + 1);
  r[11] = count + 1;
  render(false);
}
// Cafés list: nearest (needs the phone's location once) or best rated.
function sortBar() {
  return (
    '<div class="choices sort">' +
    btn("الأقرب " + I("locate-fixed"), here ? "cafeSort='near';render(false)" : "cafeSort='near';findNearby()", "choice " + (cafeSort === "near" && here ? "chosen" : "")) +
    btn("الأعلى تقييمًا ★", "cafeSort='top';render(false)", "choice " + (cafeSort === "top" ? "chosen" : "")) +
    "</div>"
  );
}
function sortedVenues(ids) {
  if (cafeSort === "top") return ids.slice().sort((a, b) => (venues[b]?.[10] ?? 0) - (venues[a]?.[10] ?? 0));
  return venueOrder(ids);
}
