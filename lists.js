"use strict";
{
  const wrong = $("#list-all .problem");
  const tile = (list) => make("li", {}, make("a", { href: address("lists", { list: list.key }) }, list.face ? cover({ ...list.face, title: list.name }) : make("span", { class: "cover" }, list.name), make("span", { class: "title" }, list.name),
    make("span", { class: "facts" }, list.of ? `You have games of ${count(list.have)} of ${count(list.total)}` : `You have ${count(list.have)} of ${count(list.total)}${list.rough === "all" ? ", rough ranking" : ""}`), list.done ? make("span", { class: "read" }, `✓ ${count(list.done)} completed`) : null));
  const has = (game) => game.owned || game.collected?.length > 0;
  const SHOWN = { "": ["Everything", () => true], missing: ["What I don't have", (game) => !has(game)], have: ["What I have", has], left: ["Mine, not completed", (game) => has(game) && !isDone(game)], done: ["Completed", isDone] };
  const MINE = { "": ["Everything", () => true], none: ["Nothing of mine yet", (f) => !f.have], have: ["What I have something of", (f) => f.have > 0], missing: ["Mine, something missing", (f) => f.have > 0 && f.missing > 0] };
  function franchises(list, page) {
    const cards = make("ul", { class: "cards" }), select = make("select");
    fill(select, Object.entries(MINE).map(([key, [name]]) => [key, name]), "");
    const draw = () => cards.replaceChildren(...list.sets.map((f, n) => [f, n + 1]).filter(([f]) => MINE[select.value][1](f)).map(([f, n]) => make("li", {}, make(f.parts.length ? "div" : "a", f.parts.length ? {} : { href: address("franchises", { one: f.key }) }, cover({ ...f.face, title: f.name }), make("span", { class: "title" }, f.name)),
      make("span", { class: "facts" }, `${n}. ${f.sold ? `${count(f.sold)} million sold` : `★ ${f.critics}`}`), f.parts.length ? make("span", { class: "facts" }, ...f.parts.flatMap(([key, name], n) => [n ? ", " : "", make("a", { href: address("franchises", { one: key }) }, name)])) : null, make("span", { class: f.have ? "facts" : "gap" }, f.have ? `You have ${count(f.have)} of ${plural(f.games, "game")}` : `${plural(f.games, "game")}, none yours`), f.done ? make("span", { class: "read" }, `✓ ${count(f.done)} completed`) : null)));
    select.addEventListener("change", draw);
    page.replaceChildren(make("p", {}, make("a", { href: "#lists" }, "← All lists")), make("h2", {}, list.name), make("p", { class: "hint" }, list.about), make("p", {}, `You have games of ${count(list.have)} of the ${count(list.total)}.`), make("div", { class: "row" }, make("label", {}, "Show", select)), cards);
    draw();
  }
  const APART = { sports: "Exclude sports games", rhythm: "Exclude rhythm games that need extra equipment" }, KEPT = "lists.without";
  const MANY = 1000;
  let without = Object.keys(APART);
  try { without = (localStorage.getItem(KEPT) ?? without.join(",")).split(",").filter((kind) => APART[kind]); } catch { /* then for this visit only */ }
  async function one(at, late, show = "") {
    const list = await read("list.json", { key: at }), page = $("#list-one");
    if (late()) return;
    if (list.problem) return void page.replaceChildren(make("p", { class: "problem" }, list.problem));
    if (list.sets) return franchises(list, page);
    const own = at.startsWith("my-"), problem = make("p", { class: "problem", role: "status" }), cards = make("ul", { class: "cards" }), select = make("select");
    fill(select, Object.entries(SHOWN).map(([key, [name]]) => [key, name]), show);
    const change = async (path, values) => { const answer = await send(path, values); if (answer.problem) problem.textContent = answer.problem; return !answer.problem; };
    let left = list.whole ? [] : without;
    const now = () => { const some = list.games.filter((game) => !left.includes(game.apart)); return list.most ? some.slice(0, list.most) : some; };
    let shown = MANY;
    const further = button("Show more", () => { shown += MANY; draw(); });
    const sums = make("p"), bar = make("progress", { max: 1, value: 0, "aria-label": "Completed" });
    const draw = () => { const some = now(), done = some.filter(isDone).length;
      sums.textContent = `You have ${count(some.filter(has).length)} of ${count(some.length)}, and completed ${count(done)}.`;
      bar.max = some.length || 1; bar.value = done;
      const chosen = some.map((game, n) => [game, n + 1]).filter(([game]) => SHOWN[select.value][1](game));
      further.hidden = chosen.length <= shown;
      cards.replaceChildren(...chosen.slice(0, shown).map(([game, n]) => card(game, { missing: true,
      more: own ? make("span", { class: "change" }, button("Take out", async () => { if (await change("in-list", { list: at, key: game.key, inside: false })) one(at, asking(), select.value); })) : make("span", { class: "facts" }, `${n}. ${game.beside ? `${game.beside}` : game.rough ? (list.rough === "all" ? "" : "rough place") : game.critics == null ? "" : `★ ${game.critics}`}`, game.shares?.length ? ` with ${game.shares.join(", ")}` : "") }))); };
    select.addEventListener("change", () => { shown = MANY; draw(); });
    const boxes = Object.entries(APART).filter(([kind]) => list.games.some((game) => game.apart === kind)).map(([kind, name]) => {
      const box = make("input", { type: "checkbox" });
      box.checked = left.includes(kind);
      box.addEventListener("change", () => {
        left = Object.keys(APART).filter((other) => (other === kind ? box.checked : left.includes(other)));
        if (list.whole) return draw();
        without = left;
        try { localStorage.setItem(KEPT, without.join(",")); } catch { /* then for this visit only */ }
        draw();
      });
      return make("label", { class: "tick" }, box, name);
    });
    const results = make("ul", { class: "lines" }), words = make("input", { type: "search", placeholder: "Title of a game", "aria-label": "Put a game in this list" });
    let soon = 0;
    words.addEventListener("input", () => { clearTimeout(soon); soon = setTimeout(async () => {
      const asked = words.value, found = asked.trim() ? await read("find.json", { scope: "discover", show: "all", sort: "critics", q: asked }) : { games: [] };
      if (asked !== words.value) return;
      results.replaceChildren(...(found.games ?? []).slice(0, 12).map((game) => make("li", {}, `${game.title}${game.year ? ` (${game.year})` : ""}, ${game.platforms.join(", ")}`, list.games.some((other) => other.key === game.key) ? make("span", { class: "facts" }, "In the list")
        : button("Put in", async () => { if (await change("in-list", { list: at, key: game.key, inside: true })) one(at, asking(), select.value); }))));
    }, 250); });
    const drop = button("Delete this list", (press) => press.replaceWith(make("span", {}, "The games stay. Delete the list? ", button("Yes, delete it", async () => { if (await change("drop-list", { list: at })) location.hash = "#lists"; }))));
    page.replaceChildren(make("p", {}, make("a", { href: "#lists" }, "← All lists")), make("h2", {}, list.name), list.about ? make("p", { class: "hint" }, list.about) : "",
      sums, bar, make("div", { class: "row" }, make("label", {}, "Show", select), ...boxes), problem, cards, further, ...(own ? [make("div", { class: "add" }, make("h3", {}, "Put games in"), words, results, make("p", {}, drop))] : []));
    draw();
  }
  const OPEN = "lists.open";
  let opened = ["Lists of your own", "Best by critics"];
  try { opened = JSON.parse(localStorage.getItem(OPEN)) ?? opened; } catch { /* then these two */ }
  function section(kind, some) {
    const part = make("details", { class: "kind" }, make("summary", {}, make("h2", {}, kind), make("span", { class: "facts" }, plural(some.length, "list")))), fillIn = () => { if (part.open && part.children.length === 1) part.append(make("ul", { class: "cards" }, ...some.map(tile))); };
    part.open = opened.includes(kind);
    fillIn();
    part.addEventListener("toggle", () => {
      fillIn();
      opened = opened.filter((one) => one !== kind).concat(part.open ? [kind] : []);
      try { localStorage.setItem(OPEN, JSON.stringify(opened)); } catch { /* then for this visit only */ }
    });
    return part;
  }
  PAGES.lists = async (query) => {
    const late = asking(), at = query.get("list");
    $("#list-all").hidden = Boolean(at);
    $("#list-one").hidden = !at;
    if (at) return one(at, late);
    const { lists, problem } = await read("lists.json");
    if (late()) return;
    wrong.textContent = "";
    if (problem) return void $("#list-cards").replaceChildren(make("p", { class: "problem" }, problem));
    const kinds = Map.groupBy(lists, (list) => list.kind);
    $("#list-cards").replaceChildren(...[...kinds].map(([kind, some]) => section(kind, some)), make("p", { class: "hint" }, "The scores are those of Metacritic, as far as your sheet and the catalogues have them. Older and smaller games often have none, so they are not in these lists."));
  };
  $("#list-new").addEventListener("submit", async (event) => {
    event.preventDefault();
    const answer = await send("make-list", { name: event.target.elements.name.value });
    if (answer.problem) return void (wrong.textContent = answer.problem);
    event.target.reset();
    location.hash = address("lists", { list: answer.list });
  });
  PAGES.wishes = async () => {
    const late = asking(), { games: some, problem } = await read("wishes.json");
    if (late()) return;
    if (problem) return void ($("#wish-count").textContent = problem);
    $("#wish-count").textContent = some.length ? `${plural(some.length, "game")} on your wishlist` : "Your wishlist is empty.";
    $("#wish-list").replaceChildren(...some.map((game) => {
      const row = findRow(game);
      if (game.from === "sheet") row.querySelector(".tools").replaceChildren(make("span", { class: "facts" }, "From your sheet"));
      return row;
    }));
  };
}
