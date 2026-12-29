"use strict";
{
  const filters = $("#shelf-filters"), CHOICES = ["platform", "status", "owned", "genre", "subgenre", "view", "type", "copy", "region", "chinese"], PLAIN = ["q", "show", "critics", "hours", "from", "until", "sort"];
  const REGION = { japan: "Japan", pal: "Europe and PAL", america: "North America", chinese: "Hong Kong, Taiwan, China" };
  const NAMES = { region: REGION, chinese: { text: "Chinese text", audio: "Chinese voices" }, status: { new: "Not played", played: "Played, not completed", done: "Completed", completed: "Completed, main story", extra: "Completed, with extras", all: "Completed, 100 %" }, type: { main: "Games and collections", game: "Games", expansion: "Expansions", collection: "Collections", software: "Software" }, owned: { yes: "Yes", no: "No" } };
  const START = { mine: "title", played: "last", discover: "suggested" };
  const HINTS = {
    mine: "", played: "What you completed last comes first. Those without a day come after that.",
    discover: "Suggested for you starts from the critics' score and adds what you like: series, genres and subgenres to which you gave a high eagerness or rating.",
  };
  let group = "", scope = "mine", shown = 0, soon = 0;
  const wanted = () => Object.fromEntries([...new FormData(filters)].map(([name, value]) => [name, value.trim()]).filter(([name, value]) => value && !(name === "sort" && value === START[scope])));
  const said = (field, value) => NAMES[field]?.[value] ?? (field === "platform" ? PLATFORMS[value] ?? value : value === NONE ? "Not filled in" : value);
  async function look(more = false) {
    const late = asking(), values = wanted(), base = { in: group, scope: scope === "mine" ? "" : scope };
    const now = await read("find.json", { ...values, in: group, scope, start: more ? shown : "" });
    if (late()) return;
    if (now.problem) return void ($("#shelf-count").textContent = now.problem);
    for (const field of CHOICES) {
      const select = filters.elements[field], order = Object.keys(NAMES[field] ?? {});
      const options = now.choices[field].filter(([value, n]) => n).sort((a, b) => (a[0] === NONE) - (b[0] === NONE) || (order.length ? order.indexOf(a[0]) - order.indexOf(b[0]) : b[1] - a[1]));
      if (values[field] && !options.some(([value]) => value === values[field])) options.push([values[field], 0]);
      fill(select, [["", "Any"], ...options.map(([value, n]) => [value, `${said(field, value)} (${count(n)})`])], values[field] ?? "");
    }
    $("#shelf-chinese").hidden = now.choices.chinese.length === 0;
    if (!more) {
      shown = 0;
      $("#shelf-cards").replaceChildren();
      $("#shelf-finds").replaceChildren();
    }
    const list = $(scope === "discover" ? "#shelf-finds" : "#shelf-cards");
    list.append(...now.games.map((game) => (scope === "discover" ? findRow(game, group) : card(game, { group }))));
    shown += now.games.length;
    $("#shelf-count").textContent = !now.total ? "Nothing found. Try fewer words or filters." : scope === "discover" ? plural(now.total, "game") : `${plural(now.total, "title")}, ${count(now.done)} completed${now.hours ? `, ${count(now.hours)} hours of main story` : ""}`;
    $("#shelf-more").hidden = shown >= now.total;
    history.replaceState(null, "", address("shelf", { ...base, ...values }));
    Menu.keep(location.hash);
  }
  PAGES.shelf = (query) => {
    group = query.get("in") in GROUPS ? query.get("in") : "playstation";
    scope = query.get("scope") in START ? query.get("scope") : "mine";
    for (const label of filters.querySelectorAll("[data-for]")) {
      label.hidden = !label.dataset.for.split(" ").includes(scope);
      label.firstElementChild.disabled = label.hidden;
    }
    for (const field of CHOICES) fill(filters.elements[field], [["", "Any"]], query.get(field) ?? "");
    for (const name of PLAIN) filters.elements[name].value = query.get(name) ?? (name === "sort" ? START[scope] : "");
    $("#shelf-hint").textContent = scope === "discover" && group === "pc" ? `${HINTS.discover} Only games that never came to a PlayStation are here.` : HINTS[scope];
    $("#shelf-count").textContent = "Looking…";
    return look();
  };
  filters.addEventListener("submit", (event) => event.preventDefault());
  filters.addEventListener("input", (event) => {
    if (event.target.name === "genre") filters.elements.subgenre.value = "";
    clearTimeout(soon);
    soon = setTimeout(look, ["search", "number"].includes(event.target.type) ? 250 : 0);
  });
  filters.addEventListener("reset", (event) => { event.preventDefault(); PAGES.shelf(new URLSearchParams({ in: group, scope })); });
  $("#shelf-more").addEventListener("click", () => look(true));
  PAGES.platforms = async (query) => {
    const late = asking(), at = query.get("in"), { platforms, problem } = await read("platforms.json", { in: at });
    if (late()) return;
    if (problem) return void $("#platform-list").replaceChildren(make("li", { class: "problem" }, problem));
    $("#platform-list").replaceChildren(...platforms.map((one) => make("li", {}, make("h2", {}, one.name),
      make("p", {}, make("a", { href: address("shelf", { in: at, platform: one.platform }) }, `${count(one.have)} of ${plural(one.games, "game")}`), one.have ? `, ${count(one.done)} completed` : ""),
      make("progress", { max: one.games, value: one.have, "aria-label": `Owned on ${one.name}` }),
      make("p", {}, make("a", { href: address("shelf", { in: at, scope: "discover", platform: one.platform }) }, "Discover"), " · ", make("a", { href: address("catalogue", { platform: one.platform }) }, "Everything released")))));
  };
}
