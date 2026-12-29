"use strict";
{
  const form = $("#table-filters"), wrong = $("#table-wrong"), list = $("#table-list"), PAGE = 60;
  const SETS = { series: "series", franchises: "franchise", designers: "designers", publishers: "publishers" };
  const HINTS = {
    "": "Your board games, card games and other games for the table. They stand apart from your video games and are not counted with them.",
    series: "A line of games that go together: the base game, its expansions and what is related to it, such as War of the Ring.",
    franchises: "All games of one world or name, whoever made them, such as The Lord of the Rings. A series stands inside a franchise.", designers: "Who made the games. The list does not know this of every game yet; you can fill it in on the page of a game.",
    publishers: "Who brought the games out, often one per country. The list does not know this of every game yet.", wishes: "What you would like to have. A game leaves this list when you say that you have it.",
    find: "Games that exist. Search for one and say that you have it. What is not in the list can be added below.",
  };
  const EAGER = [[5, "Very positive"], [4, "Positive"], [3, "Neutral"], [2, "Negative"], [1, "Very negative"], [0, "Unsure"]];
  let games = [], byKey = new Map(), types = [], shown = PAGE, view = "";
  const LISTS = ["designers", "publishers"];
  function joined(raw) {
    const game = { type: "Board game", ...raw, ...(raw.mine?.facts ?? {}), listed: Boolean(raw.title), raw };
    for (const field of LISTS) game[field] ??= [];
    game.title ??= raw.mine?.title ?? "No title";
    game.have = raw.mine?.have ?? "";
    game.played = Boolean(raw.mine?.played);
    game.eager = raw.mine?.eager ?? null;
    return game;
  }
  async function load() {
    const answer = await read("tabletop.json");
    if (answer.problem) return answer.problem;
    types = answer.types;
    take(answer.games);
    return "";
  }
  function take(raws) {
    games = raws.map(joined).sort((a, b) => compare(a.title, b.title) || (a.year ?? 9999) - (b.year ?? 9999));
    byKey = new Map(games.map((game) => [game.key, game]));
    for (const game of games) game.text = plain([game.title, ...(game.other ?? []), game.franchise, game.series, ...game.designers, ...game.publishers].join(" "));
  }
  async function keep(game, change) {
    const now = { have: game.have, played: game.played, eager: game.eager, facts: game.raw.mine?.facts ?? null, ...change };
    const answer = await send("tabletop", { key: game.key, ...now });
    wrong.textContent = answer.problem ?? "";
    if (answer.problem) return false;
    const mine = { ...(now.have ? { have: now.have } : {}), ...(now.played ? { played: true } : {}), ...(now.eager != null ? { eager: now.eager } : {}), ...(now.facts ? { facts: now.facts } : {}) };
    const { mine: before, ...raw } = game.raw, some = games.filter((one) => one.key !== game.key).map((one) => one.raw);
    if (Object.keys(mine).length) some.push({ ...raw, mine });
    else if (game.listed) some.push(raw);
    take(some);
    return true;
  }
  const link = (key) => address("tabletop", { game: key }), setLink = (kind, name) => address("tabletop", { view: kind, one: name });
  const playersText = (game) => (!game.least && !game.most ? "" : game.least && game.most && game.least !== game.most ? `${game.least}–${game.most} players` : `${game.least ?? game.most} players`);
  const minutesText = (game) => (game.minutes ? `${game.minutes} min` : "");
  const playable = (game) => (game.digital ?? []).filter((one) => !one.note.startsWith("announced")), byScreen = (game) => playable(game).some((one) => one.alone === "Yes");
  const digitalText = (game) => [playable(game).length ? `Digital: ${[...new Set(playable(game).map((one) => one.where))].join(", ")}` : "", byScreen(game) ? "can be played alone on a screen" : "", game.least === 1 ? "can be played alone at the table" : ""].filter(Boolean).join(" · ");
  const signs = (game) => [game.have === "have" ? make("span", { class: "have" }, "You have it") : null, game.played ? make("span", { class: "tried" }, "Played") : null];
  function buttons(game, after) {
    const press = (text, on, change) => button(on ? `✓ ${text}` : text, async (element) => { element.disabled = true; if (await keep(game, change)) after(byKey.get(game.key)); else element.disabled = false; }, { "aria-pressed": on });
    return make("div", { class: "press" }, press("I have it", game.have === "have", { have: game.have === "have" ? "" : "have" }), game.have === "have" ? null : press("Wishlist", game.have === "want", { have: game.have === "want" ? "" : "want" }));
  }
  function line(game, missing = false, changed = () => {}) {
    const base = byKey.get(game.of), item = make("li", {}, make("div", {}, make("a", { class: "title", href: link(game.key) }, game.title),
      make("small", {}, [game.year, base ? `${game.type === "Card game" ? "Set or expansion" : "Expansion"} for ${base.title}` : game.type, playersText(game), minutesText(game), game.franchise !== game.title && !missing ? game.franchise : "", game.designers.slice(0, 2).join(", ")].filter(Boolean).join(" · ")),
      digitalText(game) ? make("small", {}, digitalText(game)) : "",
      make("small", {}, ...signs(game).filter(Boolean).flatMap((sign, n) => (n ? [" · ", sign] : [sign])), missing && game.have !== "have" ? make("span", { class: "gap" }, "Missing") : "", game.eager ? make("span", { title: "Eagerness to play" }, ` ${stars(game.eager)}`) : "")));
    item.append(buttons(game, (now) => { if (now) item.replaceWith(line(now, missing, changed)); else item.remove(); changed(); }));
    return item;
  }
  const ORDER = { "": () => 0, eager: (a, b) => (b.eager ?? 0) - (a.eager ?? 0), known: (a, b) => (b.known ?? 0) - (a.known ?? 0), year: by("year", -1), old: by("year", 1), short: by("minutes", 1) };
  const WITHIN = { "": (game) => game.have === "have" || (!game.have && (game.played || game.eager != null || !game.listed)), wishes: (game) => game.have === "want", find: () => true };
  function found() {
    const { q, type, players, minutes, played, digital, alone, sort } = Object.fromEntries(new FormData(form)), words = plain(q).split(/\s+/).filter(Boolean), n = Number(players);
    const some = games.filter((game) => WITHIN[view](game) && words.every((word) => game.text.includes(word)) && (!type || game.type === type) && (!minutes || (game.minutes && game.minutes <= Number(minutes)))
      && (!n || ((game.least || game.most) && (game.least ?? 1) <= n && (game.most ?? n) >= n)) && (!played || (played === "yes") === game.played) && (!digital || (digital === "mine" ? game.digital?.some((one) => one.work) : playable(game).length)) && (!alone || (alone !== "table" && byScreen(game)) || (alone !== "screen" && game.least === 1)));
    const first = plain(q).trim(), starts = (game) => (plain(game.title) === first ? 2 : plain(game.title).startsWith(first) ? 1 : 0);
    return some.sort((a, b) => (view === "find" && first && !sort ? starts(b) - starts(a) || ORDER.known(a, b) : ORDER[sort](a, b)));
  }
  function draw() {
    if (view in SETS) return drawSets();
    const some = found(), own = games.filter((game) => game.have === "have").length;
    list.replaceChildren(...some.slice(0, shown).map((game) => line(game)));
    $("#table-more").hidden = some.length <= shown;
    $("#table-count").replaceChildren(...(some.length ? [`${plural(some.length, "game")}${view === "" && some.length !== own ? `, you have ${count(some.filter((game) => game.have === "have").length)}` : ""}`]
      : games.some(WITHIN[view]) ? ["Nothing found. Try fewer words or filters."] : [view === "wishes" ? "Nothing on your wishlist yet. " : "Nothing here yet. ", make("a", { href: address("tabletop", { view: "find" }) }, "Find the games you have")]));
  }
  function sets(kind) {
    const all = new Map();
    for (const game of games) for (const name of [game[SETS[kind]]].flat()) if (name) all.set(name, [...(all.get(name) ?? []), game]);
    return all;
  }
  const having = (some) => some.filter((game) => game.have === "have").length;
  function drawSets() {
    const { q, type, show } = Object.fromEntries(new FormData(form)), words = plain(q).split(/\s+/).filter(Boolean);
    const some = [...sets(view)].filter(([name, games]) => words.every((word) => plain(name).includes(word)) && (!type || games.some((game) => game.type === type)) && (show === "all" || words.length || games.some((game) => game.have)))
      .map(([name, games]) => ({ name, total: games.length, have: having(games), wanted: games.filter((game) => game.have === "want").length })).sort((a, b) => b.have - a.have || b.wanted - a.wanted || b.total - a.total || compare(a.name, b.name));
    list.replaceChildren(...some.slice(0, shown).map((one) => make("li", {}, make("div", {}, make("a", { class: "title", href: setLink(view, one.name) }, one.name), make("small", {}, `You have ${count(one.have)} of ${count(one.total)}${one.wanted ? `, ${count(one.wanted)} on your wishlist` : ""}`)))));
    $("#table-more").hidden = some.length <= shown;
    $("#table-count").textContent = some.length ? `${count(some.length)} ${some.length === 1 && view !== "series" ? view.slice(0, -1) : view}` : show === "all" || words.length ? "Nothing found." : "None that you have something of yet. Choose \"All\" to see every one.";
  }
  function seriesOf(some) {
    const inside = Map.groupBy(some.filter((game) => game.series), (game) => game.series);
    return [...inside].map(([series, games]) => ({ series, total: games.length, have: having(games) })).sort((a, b) => b.have - a.have || b.total - a.total || compare(a.series, b.series));
  }
  let apart = true;
  function oneSet(name) {
    const some = sets(view).get(name) ?? [], keys = new Set(some.map((game) => game.key)), page = $("#table-one"), inside = (game) => some.filter((one) => one.of === game.key).sort(by("year", 1));
    const top = make("p", { role: "status" }), titles = make("div"), series = make("div"), about = view === "series" ? [...new Set(some.map((game) => game.franchise).filter(Boolean))] : [], kind = view;
    const total = () => {
      const now = sets(kind).get(name) ?? [];
      top.textContent = `You have ${count(having(now))} of ${count(now.length)}. Expansions stand under their game.`;
      if (kind === "franchises") series.replaceChildren(...(now.some((game) => game.series) ? [make("h3", {}, "Series"), make("ul", { class: "lines" }, ...seriesOf(now).map((one) => make("li", {}, make("div", {}, make("a", { class: "title", href: setLink("series", one.series) }, one.series), make("small", {}, `You have ${count(one.have)} of ${count(one.total)}`)))))] : []));
    };
    const drawTitles = () => {
      const shown = kind === "franchises" && apart ? some.filter((game) => !game.series) : some;
      const parts = types.map((type) => [type, shown.filter((game) => game.type === type && !keys.has(game.of))]).filter(([, part]) => part.length);
      titles.replaceChildren(...(parts.length ? parts.flatMap(([type, part]) => [make("h3", {}, `${type}s`), make("ul", { class: "lines" }, ...part.sort(by("year", 1)).flatMap((game) => [line(byKey.get(game.key), true, total), ...inside(game).map((one) => line(byKey.get(one.key), true, total))]))]) : [make("p", { class: "facts" }, "Every game is in a series.")]));
    };
    const box = make("input", { type: "checkbox" });
    box.checked = apart;
    box.addEventListener("change", () => { apart = box.checked; drawTitles(); });
    page.replaceChildren(make("p", {}, make("a", { href: address("tabletop", { view }) }, `← All ${view}`)), make("h2", {}, name), about.some((one) => one !== name) ? make("p", { class: "facts" }, "Franchise: ", ...about.filter((one) => one !== name).flatMap((one, n) => [n ? ", " : "", make("a", { href: setLink("franchises", one) }, one)])) : "", top, series,
      kind === "franchises" && some.some((game) => game.series) ? make("label", { class: "tick" }, box, "Exclude titles in series") : "", titles);
    total();
    drawTitles();
  }
  function editor(game, done) {
    const field = (name, text, attributes = {}) => make("label", {}, text, make("input", { name, autocomplete: "off", value: [game?.[name] ?? ""].flat().join("; "), ...attributes })), number = (name, text) => field(name, text, { type: "number", min: "0", max: "99999" });
    const type = make("select", { name: "type" }), names = ["franchises", "series"].map((kind) => make("datalist", { id: `table-${kind}` }, ...[...sets(kind).keys()].sort(compare).map((name) => make("option", { value: name })))), bad = make("p", { class: "problem", role: "alert" });
    const bases = make("datalist", { id: "table-bases" }), base = field("base", "Expansion for", { list: "table-bases", size: 30, value: "" }), input = base.querySelector("input"), named = (one) => `${one.title}${one.year ? ` (${one.year})` : ""}`;
    fill(type, types.map((one) => [one, one]), game?.type ?? types[0]);
    if (byKey.has(game?.of)) input.value = named(byKey.get(game.of));
    input.addEventListener("input", () => { const words = plain(input.value).trim(); bases.replaceChildren(...(words.length < 2 ? [] : games.filter((one) => plain(one.title).includes(words)).slice(0, 20)).map((one) => make("option", { value: named(one) }))); });
    const entry = make("form", { class: "fields" }, field("title", "Title", { required: "", size: 30, maxlength: 200 }), make("label", {}, "Type", type), number("year", "Year"), number("least", "Fewest players"), number("most", "Most players"), number("minutes", "Minutes"),
      field("franchise", "Franchise", { list: "table-franchises" }), field("series", "Series", { list: "table-series" }), field("designers", "Designers, with ; between"), field("publishers", "Publishers, with ; between"), base, ...names, bases, make("button", {}, game ? "Save" : "Add it as mine"), bad);
    entry.addEventListener("submit", async (event) => {
      event.preventDefault();
      const { base: called, ...given } = Object.fromEntries(new FormData(entry)), under = called.trim() ? games.find((one) => named(one) === called.trim()) ?? games.find((one) => plain(one.title) === plain(called.trim())) : null;
      if (called.trim() && !under) return void (bad.textContent = `There is no game called "${called.trim()}". Choose one from the list, or leave it empty.`);
      if (under && under.key === game?.key) return void (bad.textContent = "A game cannot be an expansion of itself.");
      const facts = Object.fromEntries(Object.entries({ ...given, title: given.title.trim(), franchise: given.franchise.trim(), series: given.series.trim(), of: under?.key ?? "" }).map(([name, value]) => [name, LISTS.includes(name) ? value.split(";").map((one) => one.trim()).filter(Boolean) : ["year", "least", "most", "minutes"].includes(name) ? (value ? Number(value) : null) : value]));
      if (game?.listed) for (const name of Object.keys(facts)) if (facts[name] === "" || facts[name] === null) delete facts[name];
      const one = game ?? joined({ key: `my-${Date.now()}` });
      if (await keep(one, { facts, ...(game ? {} : { have: "have" }) })) done(byKey.get(one.key));
      else [bad.textContent, wrong.textContent] = [wrong.textContent, ""];
    });
    return entry;
  }
  function oneGame(key) {
    const game = byKey.get(key), page = $("#table-one");
    if (!game) return void page.replaceChildren(make("p", { class: "problem" }, "This game is not in the lists any more."), make("p", {}, make("a", { href: "#tabletop" }, "My games")));
    const again = (now) => { if (now) oneGame(key); else location.hash = "#tabletop"; }, base = byKey.get(game.of), extras = games.filter((one) => one.of === key);
    const some = (kind, names) => names.flatMap((name, n) => [n ? ", " : "", make("a", { href: setLink(kind, name) }, name)]);
    const facts = [["Players", [playersText(game).replace(" players", "")]], ["Playing time", [game.minutes ? `${game.minutes} minutes` : ""]], ["Franchise", game.franchise ? some("franchises", [game.franchise]) : []], ["Series", game.series ? some("series", [game.series]) : []], ["Designers", some("designers", game.designers)], ["Publishers", some("publishers", game.publishers)], ["Other titles", [(game.other ?? []).join(", ")]]];
    const edit = make("details", { class: "add" }, make("summary", {}, game.listed ? "Correct or fill in" : "Change"));
    edit.addEventListener("toggle", () => { if (edit.open && edit.children.length === 1) edit.append(editor(game, again)); });
    const drop = game.raw.mine?.facts ? button(game.listed ? "Take my corrections back" : "Remove this game", (press) => press.replaceWith(button(game.listed ? "Yes, as it was in the list" : "Yes, remove it", async () => { if (await keep(game, game.listed ? { facts: null } : { facts: null, have: "", played: false, eager: null })) again(byKey.get(key)); }))) : null;
    page.replaceChildren(make("p", {}, make("a", { href: "#", class: "back" }, "← Back")), make("h2", {}, game.title), make("p", { class: "facts" }, [game.year, game.type].filter(Boolean).join(" · ")), base ? make("p", {}, "Belongs to ", make("a", { href: link(base.key) }, base.title)) : "",
      buttons(game, again), make("div", { class: "choices small" }, button(game.played ? "✓ Played" : "Played", async () => { if (await keep(game, { played: !game.played })) again(byKey.get(key)); }, { "aria-pressed": game.played })),
      make("h3", {}, "How eager am I to play it?"), make("div", { class: "choices small" }, ...EAGER.map(([n, text]) => button(n ? `${n} ${text}` : text, async () => { if (await keep(game, { eager: game.eager === n ? null : n })) again(byKey.get(key)); }, { "aria-pressed": game.eager === n }))),
      make("h3", {}, "Play it on a screen"), ...(game.digital ? [make("ul", { class: "lines" }, ...game.digital.map((one) => make("li", {}, make("div", {}, make("a", { href: one.link, target: "_blank", rel: "noreferrer" }, one.where), ` ${one.name}`,
        make("small", {}, [one.alone === "Yes" ? "Can be played alone" : one.alone === "No" ? "Only with other people" : "", one.where === "Board Game Arena" ? "against other people, live or a move at a time over days" : "", one.note].filter(Boolean).join(" · "))), one.work ? make("a", { class: "have", href: gameLink(one.work) }, "You have it") : "")))] : [make("p", { class: "facts" }, "No digital version known.")]),
      game.least === 1 ? make("p", {}, "The game itself can be played alone at the table.") : "",
      make("h3", {}, "About the game"), make("dl", {}, ...facts.filter(([, value]) => value.some(Boolean)).flatMap(([name, value]) => [make("dt", {}, name), make("dd", {}, ...value)])),
      game.bgg ? make("p", {}, make("a", { href: `https://boardgamegeek.com/boardgame/${game.bgg}`, target: "_blank", rel: "noreferrer" }, "More at BoardGameGeek")) : "",
      ...(extras.length ? [make("h3", {}, "Expansions and sets"), make("ul", { class: "lines" }, ...extras.sort(by("year", 1)).map((one) => line(one, true)))] : []), edit, drop ? make("p", {}, drop) : "");
    page.querySelector(".back").addEventListener("click", (event) => { event.preventDefault(); if (history.length > 1) history.back(); else location.hash = "#tabletop"; });
  }
  PAGES.tabletop = async (query) => {
    const late = asking(), before = view;
    view = query.get("view") in HINTS ? query.get("view") : "";
    for (const part of ["#table-hint", "#table-filters", "#table-count", "#table-list", "#table-more", "#table-new"]) $(part).hidden = true;
    $("#table-one").replaceChildren();
    wrong.textContent = "";
    const problem = await load();
    if (late()) return;
    if (problem) return void (wrong.textContent = problem);
    if (query.has("game")) return oneGame(query.get("game"));
    if (query.has("one") && view in SETS) return oneSet(query.get("one"));
    if (before !== view) form.reset();
    const type = form.elements.type.value;
    fill(form.elements.type, [["", "Any"], ...types.map((one) => [one, `${one}s`])], type);
    for (const label of form.querySelectorAll("[data-for]")) label.hidden = (label.dataset.for === "sets") !== (view in SETS);
    for (const part of ["#table-hint", "#table-filters", "#table-count", "#table-list"]) $(part).hidden = false;
    $("#table-hint").textContent = HINTS[view];
    const adding = $("#table-new");
    adding.hidden = view !== "find";
    adding.open = false;
    shown = PAGE;
    draw();
  };
  $("#table-new").addEventListener("toggle", (event) => { if (event.target.open) event.target.lastElementChild.replaceChildren(editor(null, (game) => { location.hash = link(game.key); })); });
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", () => { shown = PAGE; draw(); });
  $("#table-more").addEventListener("click", () => { shown += PAGE; draw(); });
}
