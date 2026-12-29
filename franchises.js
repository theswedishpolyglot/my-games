"use strict";
{
  const filters = $("#franchise-filters"), one = $("#franchise-one");
  let all = [], group = "", fresh = false, shown = STEP;
  const byName = (a, b) => compare(a.name, b.name);
  const SHOWN = {
    "": ["Everything", () => true], two: ["2 or more of my games", (f) => f.have > 1], missing: ["Something missing", (f) => f.missing > 0], whole: ["Every game here", (f) => f.missing === 0],
    done: ["Something completed", (f) => f.done > 0], left: ["Begun, not all completed", (f) => (f.done > 0 || f.played > 0) && f.left > 0], untouched: ["Nothing completed yet", (f) => f.done === 0],
  };
  const SORTS = {
    most: ["Most of my games", (a, b) => b.have - a.have || byName(a, b)], name: ["Name", byName], done: ["Most completed", (a, b) => b.done - a.done || byName(a, b)],
    few: ["Fewest missing", (a, b) => !a.missing - !b.missing || a.missing - b.missing || b.have - a.have], hours: ["Most hours", (a, b) => b.hours - a.hours], critics: ["Critic score", (a, b) => (b.critics ?? 0) - (a.critics ?? 0) || byName(a, b)],
  };
  const NEW = { best: ["Best rated", () => 0], name: SORTS.name, many: ["Most games", (a, b) => b.games - a.games || byName(a, b)] };
  const tile = (f) => make("li", {}, make("a", { href: address("franchises", { franchise: f.key }) }, cover({ ...f.face, title: f.name }, group), make("span", { class: "title" }, f.name),
    make("span", { class: "facts" }, fresh ? [plural(f.games, "game"), f.critics && `★ ${f.critics}`].filter(Boolean).join(" · ") : [`You have ${count(f.have)} of ${plural(f.games, "game")}`, f.hours ? `${count(f.hours)} h` : ""].filter(Boolean).join(" · ")),
    !fresh && f.missing ? make("span", { class: "gap" }, `${count(f.missing)} missing`) : null,
    f.done ? make("span", { class: "read" }, `✓ ${count(f.done)} completed`) : f.played ? make("span", { class: "tried" }, `${count(f.played)} played`) : null));
  function draw() {
    const words = plain(filters.elements.q.value).split(/\s+/).filter(Boolean), sorts = fresh ? NEW : SORTS;
    const found = all.filter((f) => words.every((word) => f.text.includes(word)) && (fresh || SHOWN[filters.elements.show.value][1](f))).sort(sorts[filters.elements.sort.value][1]);
    $("#franchise-count").textContent = found.length ? `${plural(found.length, "franchise")}${fresh ? " of which you have nothing. They have at least three games, and two with a score." : ""}` : "Nothing found. Try fewer words or another choice.";
    $("#franchise-cards").replaceChildren(...found.slice(0, shown).map(tile));
    $("#franchise-more").hidden = found.length <= shown;
  }
  PAGES.franchises = async (query) => {
    const at = query.get("franchise"), late = asking();
    $("#franchise-all").hidden = Boolean(at);
    one.hidden = !at;
    if (at) return page(at, late);
    group = query.get("in") ?? "";
    fresh = query.get("show") === "new";
    const sorts = fresh ? NEW : SORTS;
    filters.elements.show.parentElement.hidden = fresh;
    fill(filters.elements.show, Object.entries(SHOWN).map(([key, [name]]) => [key, name]), fresh ? "" : query.get("show") in SHOWN ? query.get("show") : "");
    fill(filters.elements.sort, Object.entries(sorts).map(([key, [name]]) => [key, name]), query.get("sort") in sorts ? query.get("sort") : Object.keys(sorts)[0]);
    filters.elements.q.value = query.get("q") ?? "";
    $("#franchise-count").textContent = "Looking…";
    const answer = await read("franchises.json", { in: group, show: fresh ? "new" : "" });
    if (late()) return;
    if (answer.problem) return void ($("#franchise-count").textContent = answer.problem);
    all = answer.franchises;
    shown = STEP;
    draw();
  };
  filters.addEventListener("submit", (event) => event.preventDefault());
  filters.addEventListener("input", () => {
    shown = STEP;
    draw();
    const { q, show, sort } = filters.elements;
    history.replaceState(null, "", address("franchises", { in: group, q: q.value.trim(), show: fresh ? "new" : show.value, sort: sort.selectedIndex ? sort.value : "" }));
    Menu.keep(location.hash);
  });
  $("#franchise-more").addEventListener("click", () => { shown += STEP; draw(); });
  async function page(at, late, editing = false) {
    const f = await read("franchise.json", { key: at });
    if (late()) return;
    if (f.problem) return void one.replaceChildren(make("p", { class: "problem" }, f.problem));
    const wrong = make("p", { class: "problem", role: "status" });
    const change = async (game, said) => { const answer = await send("franchise", { franchise: at, key: game.key, said }); if (answer.problem) wrong.textContent = answer.problem; else await page(at, asking(), true); };
    const tools = (game, text, said) => make("span", { class: "change" }, button(text, () => change(game, said)));
    const cards = (some) => make("ul", { class: "cards" }, ...some.map((game) => card(game, { missing: game.missing, more: game.corrected === "in" ? tools(game, "Take back", "") : tools(game, "Take out", "out") })));
    const part = (name, some) => (some.length ? [make("h3", {}, name), cards(some)] : []);
    const extras = f.expansions + f.lacking;
    const out = f.perhaps.filter((game) => game.corrected === "out"), perhaps = f.perhaps.filter((game) => game.corrected !== "out");
    const box = make("input", { type: "checkbox" });
    box.checked = editing;
    const show = () => one.classList.toggle("editing", box.checked);
    box.addEventListener("change", show);
    one.replaceChildren(make("p", {}, make("a", { href: "#franchises" }, "← All franchises")), make("h2", {}, f.name),
      make("p", { class: "facts" }, [`You have ${count(f.have ?? 0)} of ${plural(f.games ?? 0, "game")}`, extras ? `${count(f.expansions)} of ${plural(extras, "expansion")}` : "", f.done ? `✓ ${count(f.done)} completed` : "", f.left ? `${count(f.left)} hours of main story left in what you have` : ""].filter(Boolean).join(" · ")),
      wrong, ...part("Games", f.titles), ...part("Expansions", f.extras), ...part("Collections", f.collections),
      make("details", { class: "add", ...(editing ? { open: "" } : {}) }, make("summary", {}, "Correct this franchise"), make("div", { class: "inside" },
        make("p", { class: "hint" }, "The series come from your sheet and the catalogues. What you change here comes first, and can be taken back."), make("label", { class: "tick" }, box, "Show a button to take out a game"),
        ...(out.length ? [make("h3", {}, "Taken out by you"), make("ul", {}, ...out.map((game) => make("li", {}, `${game.title}${game.year ? ` (${game.year})` : ""}`, button("Put back", () => change(game, "")))))] : []),
        ...(perhaps.length ? [make("h3", {}, "Perhaps this too"), make("p", { class: "hint" }, "Their names begin the same, which can be a coincidence."), make("ul", {}, ...perhaps.map((game) => make("li", {}, `${game.title}${game.year ? ` (${game.year})` : ""}, ${game.platforms.join(", ")}`, button("Put in", () => change(game, "in")))))] : []))));
    show();
  }
}
