"use strict";
const SOURCES = () => make("p", { class: "hint" }, "Developers, publishers and series: ", ...[["Wikidata", "https://www.wikidata.org/"], ["RAWG", "https://rawg.io/"], ["IGDB", "https://www.igdb.com/"]].flatMap(([name, href], n) => [n ? ", " : "", make("a", { href, target: "_blank", rel: "noreferrer" }, name)]), ".");
{
  const KINDS = { series: ["series", "series"], franchises: ["franchise", "franchises"], developers: ["developer", "developers"], publishers: ["publisher", "publishers"] };
  const isCompany = (kind) => kind === "developers" || kind === "publishers";
  const filters = $("#set-filters"), one = $("#set-one"), company = $("#company-one");
  let all = [], kind = "series", group = "", fresh = false, shown = STEP;
  const byName = (a, b) => compare(a.name, b.name);
  const SHOWN = {
    "": ["Everything", () => true], two: ["2 or more of my games", (f) => f.have > 1], missing: ["Something missing", (f) => f.missing > 0], whole: ["Every game here", (f) => f.missing === 0],
    done: ["Something completed", (f) => f.done > 0], left: ["Begun, not all completed", (f) => (f.done > 0 || f.played > 0) && f.left > 0], untouched: ["Nothing completed yet", (f) => f.done === 0], new: ["Nothing of mine yet", () => true],
  };
  const SORTS = {
    most: ["Most of my games", (a, b) => b.have - a.have || byName(a, b)], name: ["Name", byName], done: ["Most completed", (a, b) => b.done - a.done || byName(a, b)],
    few: ["Fewest missing", (a, b) => !a.missing - !b.missing || a.missing - b.missing || b.have - a.have], hours: ["Most hours", (a, b) => b.hours - a.hours], critics: ["Critic score", (a, b) => (b.critics ?? 0) - (a.critics ?? 0) || byName(a, b)],
  };
  const NEW = { best: ["Best rated", () => 0], name: SORTS.name, many: ["Most games", (a, b) => b.games - a.games || byName(a, b)] };
  const place = () => filters.elements.platform.value;
  const linkTo = (what, key, more) => address(isCompany(what) ? "company" : what, { one: key, ...more });
  const links = (name, what, some, more) => (some.length ? make("p", {}, `${name}: `, ...some.flatMap(([key, text], n) => [n ? ", " : "", make("a", { href: linkTo(what, key, more) }, text)])) : null);
  Menu.links = links;
  const tile = (f, href, group, isNew = false) => make("li", {}, make("a", { href }, cover({ ...f.face, title: f.name }, group), make("span", { class: "title" }, f.name),
    make("span", { class: "facts" }, isNew ? [plural(f.games, "game"), f.critics && `★ ${f.critics}`].filter(Boolean).join(" · ") : [`You have ${count(f.have)} of ${plural(f.games, "game")}`, f.hours ? `${count(f.hours)} h` : ""].filter(Boolean).join(" · ")),
    !isNew && f.missing ? make("span", { class: "gap" }, `${count(f.missing)} missing`) : null,
    f.done ? make("span", { class: "read" }, `✓ ${count(f.done)} completed`) : f.played ? make("span", { class: "tried" }, `${count(f.played)} played`) : null));
  function draw() {
    const words = plain(filters.elements.q.value).split(/\s+/).filter(Boolean), sorts = fresh ? NEW : SORTS;
    const found = all.filter((f) => words.every((word) => f.text.includes(word)) && SHOWN[filters.elements.show.value][1](f)).sort(sorts[filters.elements.sort.value][1]);
    $("#set-count").textContent = found.length ? `${count(found.length)} ${KINDS[kind][found.length === 1 ? 0 : 1]}${fresh ? " of which you have nothing. They have at least three games, and two with a score." : ""}` : "Nothing found. Try fewer words or another choice.";
    $("#set-cards").replaceChildren(...found.slice(0, shown).map((f) => tile(f, linkTo(kind, f.key, { in: group, platform: place(), part: kind === "publishers" ? kind : "" }), group, fresh)));
    $("#set-more").hidden = found.length <= shown;
  }
  const here = () => {
    const { q, show, sort } = filters.elements;
    return address(kind, { in: group, platform: place(), q: q.value.trim(), show: show.value, sort: sort.selectedIndex ? sort.value : "" });
  };
  const open = (which) => async (query) => {
    const at = query.get("one"), late = asking();
    kind = which;
    $("#set-all").hidden = Boolean(at);
    one.hidden = !at;
    if (at) return page(at, late, query);
    group = query.get("in") in GROUPS ? query.get("in") : "";
    fresh = query.get("show") === "new";
    const sorts = fresh ? NEW : SORTS;
    fill(filters.elements.show, Object.entries(SHOWN).map(([key, [name]]) => [key, name]), query.get("show") in SHOWN ? query.get("show") : "");
    fill(filters.elements.sort, Object.entries(sorts).map(([key, [name]]) => [key, name]), query.get("sort") in sorts ? query.get("sort") : Object.keys(sorts)[0]);
    Menu.platforms(filters.elements.platform, group, query.get("platform") ?? "");
    filters.elements.q.value = query.get("q") ?? "";
    filters.elements.q.placeholder = `${KINDS[kind][0][0].toUpperCase()}${KINDS[kind][0].slice(1)} or game`;
    filters.elements.q.setAttribute("aria-label", `Find a ${KINDS[kind][0]}`);
    $("#set-count").textContent = "Looking…";
    $("#set-cards").replaceChildren();
    $("#set-more").hidden = true;
    $("#set-sources").replaceChildren(SOURCES());
    const answer = await read("cards.json", { kind, in: group, platform: place(), show: fresh ? "new" : "" });
    if (late()) return;
    if (answer.problem) return void ($("#set-count").textContent = answer.problem);
    all = answer.cards;
    shown = STEP;
    draw();
  };
  for (const which of Object.keys(KINDS)) PAGES[which] = open(which);
  filters.addEventListener("submit", (event) => event.preventDefault());
  filters.addEventListener("input", (event) => {
    const again = event.target.name === "platform" || (filters.elements.show.value === "new") !== fresh;
    if (again) filters.elements.sort.selectedIndex = event.target.name === "platform" ? filters.elements.sort.selectedIndex : 0;
    history.replaceState(null, "", here());
    Menu.show(location.hash);
    if (again) return void PAGES[kind](new URLSearchParams(location.hash.split("?")[1]));
    shown = STEP;
    draw();
  });
  $("#set-more").addEventListener("click", () => { shown += STEP; draw(); });
  const WHICH = { "": ["Everything", () => true], missing: ["Missing", (game) => game.missing], have: ["What I have", (game) => game.owned], left: ["Mine, not completed", (game) => game.owned && !isDone(game)], done: ["Completed", isDone] };
  let which = "", apart = true, looked = "", family = "", platform = "";
  function fromStart(at, query) {
    family = query.get("in") in GROUPS ? query.get("in") : "";
    platform = query.get("platform") ?? "";
    if (looked !== at) which = "";
    looked = at;
  }
  const isThere = (name) => (platform ? name === platform : !family || Menu.groupOf(name) === family);
  const hereToo = (game) => !(family || platform) || game.platforms.some(isThere);
  const ownedHere = (game) => (family || platform ? game.have.some(([name]) => isThere(name)) || game.inside.some((text) => isThere(text.split(" on ").at(-1))) : game.owned);
  function extrasOf(game, extras, more) {
    const mine = extras.filter((one) => one.owned).length;
    const box = make("details", { class: "dlc", ...(which && !WHICH[which][1](game) ? { open: "" } : {}) }, make("summary", {}, `DLC: ${mine === extras.length ? (mine === 1 ? "you have it" : `you have all ${mine}`) : `you have ${mine} of ${extras.length}`}`),
      make("ul", {}, ...extras.filter((one) => WHICH[which][1](one) || WHICH[which][1](game)).map((one) => make("li", {}, make("a", { href: gameLink(one.key) }, shortly(one.title, game.title)), one.owned ? make("span", { class: "read" }, " ✓") : make("span", { class: "gap" }, " missing"), more(one)))));
    box.firstChild.title = "✓ means that you have it";
    return box;
  }
  const shortly = (title, whole) => (title.toLowerCase().startsWith(whole.toLowerCase()) ? title.slice(whole.length).replace(/^[\s:–-]+/, "") || title : title);
  const PARTS = { main: "Main", "spin-offs": "Spin-offs", collections: "Collections", large: "Large expansions", small: "DLC and expansions" };
  function games(f, more = () => null, again = () => {}, all = false) {
    const show = make("select"), families = make("select"), at = make("select"), body = make("div");
    const main = [...f.titles, ...f.collections], inside = new Map(main.map((game) => [game.key, game]));
    const under = Map.groupBy(f.extras, (one) => (inside.has(one.parent) ? one.parent : ""));
    const present = new Set([...main, ...f.extras].flatMap((game) => game.platforms)), groups = Object.keys(GROUPS).filter((name) => Menu.platformsOf(name).some((one) => present.has(one)));
    const parts = Object.entries(Object.groupBy(main, (game) => (game.type === "collection" ? "collections" : game.part ?? "main"))).sort(([a], [b]) => Object.keys(PARTS).indexOf(a) - Object.keys(PARTS).indexOf(b));
    const series = (f.series ?? []).map((one) => ({ ...one, games: one.games.map((key) => inside.get(key)).filter(Boolean) })).filter((one) => one.games.length > 1 && (f.series.length > 1 || one.games.length < main.length));
    const inSeries = new Set(series.flatMap((one) => one.games.map((game) => game.key))), box = make("input", { type: "checkbox" });
    const leaveOut = make("label", { class: "tick" }, box, "Exclude titles in series");
    box.addEventListener("change", () => { apart = box.checked; fillIn(); });
    const cards = (some) => make("ul", { class: "cards" }, ...some.map((one) => tile(counted(one), linkTo("series", one.key, { in: family, platform }), family)));
    const choose = () => {
      fill(show, Object.entries(WHICH).map(([key, [name]]) => [key, name]), which);
      fill(families, [["", "All"], ...groups.map((name) => [name, GROUPS[name]])], family);
      const known = Menu.platformsOf(family).filter((name) => present.has(name));
      fill(at, [["", "All"], ...known.map((name) => [name, PLATFORMS[name]])], platform);
      families.parentElement.hidden = groups.length < 2 && !family;
      at.parentElement.hidden = known.length < 2 && !platform;
    };
    const fits = (game) => all || (WHICH[which][1](game) && hereToo(game));
    const extrasIn = (game) => (under.get(game.key) ?? []).filter(hereToo);
    const isShown = (game) => fits(game) || (hereToo(game) && extrasIn(game).some(fits));
    const below = (game) => { const its = extrasIn(game), tags = [its.length ? extrasOf(game, its, more) : null, more(game)].filter(Boolean); return tags.length ? make("div", { class: "under" }, ...tags) : null; };
    const numbers = (every) => make("span", { class: "facts" }, ` You have ${count(every.filter(all ? (game) => game.owned : ownedHere).length)} of ${count(every.length)}`);
    const section = (level, name, some, every) => {
      const list = make("ul", { class: "cards" }), next = button("Show more", () => add());
      const add = () => { list.append(...some.slice(list.children.length, list.children.length + STEP).map((game) => card(game, { group: all ? "" : family, missing: game.missing, more: below(game) }))); next.hidden = list.children.length >= some.length; };
      add();
      return [make(level, {}, name, numbers(every)), list, next];
    };
    const fillIn = () => {
      const editing = one.classList.contains("editing"), those = series.filter((one) => one.games.some(isShown)), listed = (game) => editing || !apart || !those.length || !inSeries.has(game.key);
      box.checked = apart;
      const found = parts.map(([part, some]) => [part, some.filter(listed)]).map(([part, some]) => [part === "main" && !f.perhaps ? "Games" : PARTS[part], some.filter(isShown), all ? some : some.filter(hereToo)]).filter(([, some]) => some.length);
      const lone = (under.get("") ?? []).filter(fits), beside = those.filter((one) => one.part === "spin-offs"), first = those.filter((one) => one.part !== "spin-offs");
      if (lone.length) found.push(["DLC for other games", lone, lone]);
      const alone = found.length === 1 && found[0][0] === PARTS.main;
      const titles = alone ? section("h3", "Titles", ...found[0].slice(1)) : [f.series && (found.length || those.length) ? make("h3", {}, "Titles") : null, ...found.flatMap(([name, some, every]) => section(f.series ? "h4" : "h3", name, some, every))].filter(Boolean);
      if (those.length && !editing) titles.splice(1, 0, leaveOut, ...(found.length ? [] : [make("p", { class: "facts" }, "All titles are in the series above.")]));
      body.replaceChildren(...(those.length ? [make("h3", {}, "Series"), ...(beside.length ? [["Main", first], ["Spin-offs", beside]].filter(([, some]) => some.length).flatMap(([name, some]) => [make("h4", {}, name), cards(some)]) : [cards(first)])] : []), ...titles);
      if (!found.length && !those.length) body.replaceChildren(make("p", {}, "Nothing here with these choices."));
      again(sum(main.filter(hereToo), f.extras.filter(hereToo)));
    };
    const filters = make("div", { class: "row" }, make("label", {}, "Show ", show), make("label", {}, "Family ", families), make("label", {}, "Platform ", at));
    filters.addEventListener("change", (event) => {
      which = show.value;
      platform = event.target === families ? "" : at.value;
      family = families.value;
      const [name, text] = location.hash.slice(1).split("?"), query = new URLSearchParams(text);
      history.replaceState(null, "", address(name, { ...Object.fromEntries(query), in: family, platform }));
      Menu.show(location.hash);
      choose();
      fillIn();
    });
    f.again = fillIn;
    if (!all) choose();
    fillIn();
    return all ? [body] : [filters, body];
  }
  Menu.games = games;
  function counted({ key, name, games: every }) {
    const some = every.filter(hereToo), have = some.filter(ownedHere), best = (have.length ? have : some).reduce((best, game) => ((game.critics ?? 0) > (best.critics ?? 0) ? game : best));
    return { key, name, face: best, games: some.length, have: have.length, missing: some.filter((game) => game.missing).length, played: some.filter((game) => game.status === "played").length, done: some.filter(isDone).length, hours: Math.round(have.reduce((all, game) => all + (game.hours ?? 0), 0)) };
  }
  function sum(main, extras) {
    const have = main.filter(ownedHere), missing = main.filter((game) => game.missing).length, left = have.reduce((all, game) => all + (isDone(game) ? 0 : game.hours ?? 0), 0), done = main.filter(isDone).length;
    return [`You have ${count(have.length)} of ${plural(main.length, "game")}`, missing ? `${count(missing)} missing` : "", extras.length ? `${count(extras.filter((one) => one.owned).length)} of ${count(extras.length)} DLC` : "", done ? `✓ ${count(done)} completed` : "", left >= 1 ? `${count(Math.round(left))} hours of main story left in what you have` : ""].filter(Boolean).join(" · ");
  }
  const back = (where, text) => make("a", { href: address(where, { in: family, platform }) }, text);
  async function page(at, late, query, editing = false) {
    const now = kind, word = KINDS[now][0], f = await read("one.json", { kind: now, key: at });
    if (late()) return;
    if (f.problem) return void one.replaceChildren(make("p", { class: "problem" }, f.problem));
    if (query) fromStart(`${now} ${at}`, query);
    const facts = make("p", { class: "facts" });
    const wrong = make("p", { class: "problem", role: "status" });
    const change = async (game, said) => { const answer = await send("franchise", { franchise: now === "series" ? `series:${at}` : at, key: game.key, said }); if (answer.problem) wrong.textContent = answer.problem; else await page(at, asking(), null, true); };
    const tools = (game, text, said) => make("span", { class: "change" }, button(text, () => change(game, said)));
    const out = f.perhaps.filter((game) => game.corrected === "out"), perhaps = f.perhaps.filter((game) => game.corrected !== "out");
    const box = make("input", { type: "checkbox" });
    box.checked = editing;
    const show = () => { one.classList.toggle("editing", box.checked); f.again(); };
    box.addEventListener("change", show);
    const line = (game, text, said, more = "") => make("li", {}, `${game.title}${game.year ? ` (${game.year})` : ""}${more}`, button(text, () => change(game, said)));
    one.replaceChildren(...[make("p", {}, back(now, `← All ${KINDS[now][1]}`)), make("h2", {}, f.name), facts,
      links("Franchise", "franchises", f.franchises ?? [], { in: family }),
      wrong, ...games(f, (game) => (game.corrected === "in" ? tools(game, "Take back", "") : tools(game, "Take out", "out")), (text) => { facts.textContent = text; }),
      make("details", { class: "add", ...(editing ? { open: "" } : {}) }, make("summary", {}, `Correct this ${word}`), make("div", { class: "inside" },
        make("p", { class: "hint" }, now === "series" ? "Series come from Wikidata and from titles that begin the same way. What you change here comes first, and can be taken back." : "Franchises come from your sheet and the catalogues. What you change here comes first, and can be taken back."), make("label", { class: "tick" }, box, "Show a button to take out a game"),
        ...(out.length ? [make("h3", {}, "Taken out by you"), make("ul", {}, ...out.map((game) => line(game, "Put back", "")))] : []),
        ...(perhaps.length ? [make("h3", {}, now === "series" ? "The rest of the franchise" : "Perhaps this too"), now === "series" ? null : make("p", { class: "hint" }, "Their names begin the same, which can be a coincidence."), make("ul", {}, ...perhaps.map((game) => line(game, "Put in", "in", `, ${game.platforms.join(", ")}`)))] : []))), SOURCES()].filter(Boolean));
    show();
  }
  PAGES.company = async (query) => {
    const at = query.get("one"), late = asking(), f = await read("company.json", { key: at });
    if (late()) return;
    if (f.problem) return void company.replaceChildren(make("p", { class: "problem" }, f.problem));
    fromStart(`company ${at}`, query);
    const parts = [["developers", "Developed"], ["publishers", "Published"]].filter(([name]) => f[name]);
    const body = make("div"), tabs = make("div", { class: "views" });
    const draw = (part) => {
      const its = f[part];
      tabs.replaceChildren(...parts.map(([name, text]) => { const link = make("a", { href: address("company", { one: at, part: name, in: family, platform }), ...(name === part ? { "aria-current": "page" } : {}) }, `${text} (${count(f[name].games ?? 0)})`); link.addEventListener("click", (event) => { event.preventDefault(); history.replaceState(null, "", link.hash); draw(name); }); return link; }));
      const facts = make("p", { class: "facts" });
      body.replaceChildren(facts, ...games(its, undefined, (text) => { facts.textContent = text; }));
    };
    company.replaceChildren(make("p", {}, back("developers", "← All developers"), " · ", back("publishers", "All publishers")), make("h2", {}, f.name), tabs, body, SOURCES());
    draw(f[query.get("part")] ? query.get("part") : parts[0][0]);
  };
}
