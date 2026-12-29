"use strict";
PAGES.next = async (query) => {
  const late = asking(), group = query.get("in") ?? "", body = $("#next-body"), now = await read("next.json", { in: group });
  if (late()) return;
  if (now.problem) return void body.replaceChildren(make("p", { class: "problem" }, now.problem));
  const intent = (game) => make("span", { class: "facts", title: "Eagerness to play" }, [stars(game.intent ?? 0), game.hours == null ? "" : `${game.hours} h`].filter(Boolean).join(" · "));
  const part = (name, hint, some, more) => (some.length ? [make("h3", {}, name), make("p", { class: "hint" }, hint), make("ul", { class: "cards" }, ...some.map((game) => card(game, { group, more: more(game) })))] : []);
  body.replaceChildren(...part("Go on with a series", "The next game you have after one that you completed. What you want to play most comes first.", now.series, (game) => make("span", { class: "facts" }, `After ${game.last}`)),
    ...part("Begun, not completed", "", now.begun, intent), ...part("What you most want to play", "By how eager you are, and then by the critics. Not played yet.", now.wanted, intent));
  if (!body.children.length) body.replaceChildren(make("p", {}, "Nothing here yet. It fills when you own games with a play intent rating in your sheet."));
};
{
  const filters = $("#gap-filters");
  let all = [], group = "", shown = 20;
  function draw() {
    const words = plain(filters.elements.q.value).split(/\s+/).filter(Boolean), most = Number(filters.elements.most.value) || Infinity;
    const found = all.filter((one) => one.games.length <= most && words.every((word) => one.text.includes(word)));
    $("#gap-count").textContent = found.length ? `${plural(found.reduce((sum, one) => sum + one.games.length, 0), "game")} missing from ${count(found.length)} series` : "Nothing is missing here.";
    $("#gap-list").replaceChildren(...found.slice(0, shown).map((one) => make("details", { class: "gap-one", ...(one.games.length < 5 ? { open: "" } : {}) },
      make("summary", {}, make("span", { class: "title" }, one.name), make("span", { class: "facts" }, `You have ${count(one.have)}${one.done ? `, ${count(one.done)} completed` : ""}`), make("span", { class: "gap" }, `${count(one.games.length)} missing`)),
      make("ul", { class: "finds" }, ...one.games.map((game) => findRow(game, group))))));
    $("#gap-more").hidden = found.length <= shown;
  }
  PAGES.gaps = async (query) => {
    const late = asking();
    group = query.get("in") ?? "";
    filters.reset();
    const answer = await read("gaps.json", { in: group });
    if (late()) return;
    if (answer.problem) return void ($("#gap-count").textContent = answer.problem);
    all = answer.franchises.map((one) => ({ ...one, text: plain([one.name, ...one.games.map((game) => game.title)].join(" ")) }));
    shown = 20;
    draw();
  };
  filters.addEventListener("submit", (event) => event.preventDefault());
  filters.addEventListener("input", () => { shown = 20; draw(); });
  $("#gap-more").addEventListener("click", () => { shown += 20; draw(); });
}
