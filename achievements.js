"use strict";
const Trophies = {
  POINTS: [0, 90, 30, 15],
  of(game, source = "") {
    const names = Object.keys(game.by).filter((name) => !source || name === source);
    if (!names.length) return null;
    const some = names.map((name) => game.by[name]), each = names.filter((name) => game.by[name].each), last = some.map((one) => one.last).sort().at(-1);
    const got = (game.trophies ?? []).filter((one) => each.some((name) => name in one.by)), earned = [0, 1, 2, 3].map((grade) => got.filter((one) => one.grade === grade).length);
    const points = (trophies) => trophies.reduce((sum, one) => sum + Trophies.POINTS[one.grade], 0), all = points(game.trophies ?? []);
    let percent = each.length && all ? Math.floor((100 * points(got)) / all) : 0;
    for (const one of some) if (!one.each) { one.earned.forEach((n, grade) => { earned[grade] = Math.max(earned[grade], n); }); percent = Math.max(percent, one.percent); }
    return { ...game, names, last, earned, percent, total: earned.reduce((sum, n) => sum + n, 0), least: names.length > 1 && each.length < names.length };
  },
  each(games, source = "", got = true) {
    return games.flatMap((game) => (game.trophies ?? []).flatMap((one) => {
      const from = Object.keys(one.by).filter((name) => !source || name === source);
      if (got !== Boolean(from.length) || (!got && !Object.keys(game.by).some((name) => (!source || name === source) && game.by[name].each))) return [];
      return [{ ...one, at: from.map((name) => one.by[name]).filter(Boolean).sort()[0] ?? "", from, game }];
    }));
  },
};
if (typeof document !== "undefined") {
  const NAMES = ["Platinum", "Gold", "Silver", "Bronze"], VIEWS = [["", "Overview"], ["games", "Games"], ["trophies", "Trophies"], ["steam", "Steam"]], FIELDS = ["source", "platform", "progress", "grade", "got", "sort", "q"];
  const filters = $("#trophy-filters"), body = $("#trophy-body"), more = $("#trophy-more");
  let all = null, view = "", most = STEP, waiting = 0;
  const local = (at) => (at ? new Date(`${at.replace(" ", "T")}Z`) : null);
  const day = (at) => local(at)?.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" }) ?? "Day not known";
  const hour = (at) => { const when = local(at); return when ? `${day(at)}, ${when.toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", hour12: false })}` : "Day not known"; };
  const cups = (earned) => make("span", { class: "cups" }, ...earned.map((n, grade) => (n ? make("span", { class: `cup g${grade}`, title: `${count(n)} ${NAMES[grade].toLowerCase()}` }, count(n)) : null)));
  const tiles = (some) => make("dl", { class: "tiles" }, ...some.map(([name, value, small]) => make("div", {}, make("dt", {}, name, small ? make("small", {}, small) : null), make("dd", {}, value))));
  const wanted = () => Object.fromEntries([...new FormData(filters)].filter(([, value]) => value));
  const bar = (n, title) => make("progress", { max: 100, value: n, "aria-label": `${title}: ${n} %` });
  const titled = (game) => (game.work ? make("a", { href: gameLink(game.work) }, "This game in your collection") : "This game was not found in your sheet or the catalogues.");
  function trophyLine(one, facts) {
    return make("li", {}, make("div", {}, make("span", { class: "title" }, one.grade == null ? null : make("span", { class: `cup g${one.grade}`, title: NAMES[one.grade] }), one.name), make("small", {}, one.detail)), make("span", { class: "facts" }, facts));
  }
  function gameLine(game, open) {
    const item = make("details", {}, make("summary", {}, make("span", { class: "title" }, game.title), game.right, make("span", { class: "facts" }, game.facts), make("span", { class: "facts percent" }, bar(game.percent, game.title), `${game.percent} %`)));
    item.addEventListener("toggle", () => { if (item.open && item.children.length === 1) item.append(make("div", { class: "more" }, ...open())); });
    return make("li", {}, item);
  }
  const row = (game) => gameLine({ ...game, right: cups(game.earned), facts: [game.platforms.join(", "), `${game.least ? "at least " : ""}${plural(game.total, "trophy").replace("trophys", "trophies")}`, `last played ${day(game.last)}`, game.names.join(" and ")].join(" · ") }, () => {
    const several = Object.keys(game.by).length > 1, known = game.names.some((name) => game.by[name].each);
    return [make("p", {}, titled(game)), several ? make("dl", {}, ...Object.entries(game.by).flatMap(([name, one]) => [make("dt", {}, name), make("dd", {}, cups(one.earned), ` · ${one.percent} %, last played ${day(one.last)}`)])) : null,
      known ? make("ul", { class: "lines" }, ...game.trophies.map((one) => trophyLine(one, game.names.filter((name) => name in one.by).map((name) => (game.names.length > 1 ? `${name}: ` : "") + hour(one.by[name])).join(", ") || "Not earned"))) : make("p", { class: "facts" }, "Only the numbers are known, not which trophies.")].filter(Boolean);
  });
  function shown(want, except) {
    const words = plain(want.q ?? "").split(/\s+/).filter(Boolean);
    return all.games.map((game) => Trophies.of(game, want.source)).filter((game) => game && (except === "platform" || !want.platform || game.platforms.includes(want.platform)) && (view !== "games" || (words.every((word) => plain(game.title).includes(word))
      && ({ platinum: game.earned[0] > 0, all: game.percent === 100, left: game.percent < 100, sheet: game.percent === 100 && game.work && !game.completed }[want.progress] ?? true))));
  }
  const SORT = { percent: (a, b) => (a.percent === 100) - (b.percent === 100) || b.percent - a.percent, many: (a, b) => b.total - a.total, title: (a, b) => compare(a.title, b.title) };
  function where() {
    if (all.rpcs3 == null) return null;
    const input = make("input", { name: "folder", size: 40, value: all.rpcs3, placeholder: "C:\\Games\\RPCS3", autocomplete: "off", spellcheck: "false" }), wrong = make("p", { class: "problem", role: "status" }), ask = make("form", { class: "row" }, make("label", {}, "Folder of RPCS3", input), make("button", {}, "Read its trophies"));
    ask.addEventListener("submit", async (event) => { event.preventDefault(); const answer = await send("rpcs3", { folder: input.value }); if (answer.problem) return void (wrong.textContent = answer.problem); all = null; route(); });
    return make("details", { class: "add", ...(all.rpcs3 ? {} : { open: "" }) }, make("summary", {}, "Trophies from the emulator RPCS3"), make("div", { class: "inside" }, make("p", {}, 'The folder with "rpcs3.exe" and "dev_hdd0" in it. The trophies are only read, and a copy is kept beside your sheet.'), ask, wrong));
  }
  function overview(games, want) {
    const sum = [0, 1, 2, 3].map((grade) => games.reduce((n, game) => n + game.earned[grade], 0)), total = sum.reduce((a, b) => a + b, 0), least = games.some((game) => game.least) ? "At least" : "", full = games.filter((game) => game.percent === 100).length;
    const near = games.filter((game) => game.percent < 100).sort((a, b) => b.percent - a.percent).slice(0, 8), dated = Trophies.each(all.games, want.source).filter((one) => one.at);
    const years = [...Map.groupBy(games.filter((game) => game.last), (game) => String(local(game.last).getFullYear()))].sort(([a], [b]) => b - a), earned = Map.groupBy(dated, (one) => String(local(one.at).getFullYear()));
    const from = all.sources.filter((one) => !want.source || one.name === want.source).map((one) => { const some = all.games.map((game) => Trophies.of(game, one.name)).filter(Boolean), of = (grade) => some.reduce((n, game) => n + game.earned[grade], 0);
      return make("tr", {}, make("th", { scope: "row" }, make("a", { href: address("achievements", { part: "games", source: one.name }) }, one.name), make("small", {}, one.note || (one.each < one.games ? "Only the numbers for each game, not yet the single trophies." : ""), one.updated ? ` From ${day(one.updated)}.` : "")), ...[some.length, some.reduce((n, game) => n + game.total, 0), of(0), of(1), of(2), of(3), some.filter((game) => game.percent === 100).length].map((n) => make("td", {}, some.length ? count(n) : "–"))); });
    return [tiles([["Trophies", count(total), least], ...NAMES.map((name, grade) => [name, count(sum[grade])]), ["Games", count(games.length)], ["Games at 100 %", count(full)]]),
      make("h3", {}, "Where they come from"), make("div", { class: "scroll" }, make("table", {}, make("thead", {}, make("tr", {}, ...["", "Games", "Trophies", ...NAMES, "100 %"].map((name) => make("th", { scope: "col" }, name)))), make("tbody", {}, ...from))),
      near.length ? make("h3", {}, "Closest to 100 %") : null, near.length ? make("ol", { class: "games" }, ...near.map(row)) : null,
      years.length ? make("h3", {}, "Year by year") : null, years.length ? make("p", { class: "hint" }, "A game counts in the year it was last played.", dated.length ? "" : " When single trophies were earned is not known yet.") : null,
      years.length ? make("div", { class: "scroll" }, make("table", {}, make("thead", {}, make("tr", {}, ...["Year", "Games", "Platinums among them", ...(dated.length ? ["Trophies earned that year"] : [])].map((name) => make("th", { scope: "col" }, name)))), make("tbody", {}, ...years.map(([year, some]) => make("tr", {}, make("th", { scope: "row" }, year), ...[some.length, some.reduce((n, game) => n + game.earned[0], 0), ...(dated.length ? [earned.get(year)?.length ?? 0] : [])].map((n) => make("td", {}, count(n)))))))) : null,
      where()];
  }
  function singles(want) {
    const words = plain(want.q ?? "").split(/\s+/).filter(Boolean), some = Trophies.each(all.games, want.source, want.got !== "no").filter((one) => (!want.grade || one.grade === Number(want.grade)) && (!want.platform || one.game.platforms.includes(want.platform)) && words.every((word) => plain(`${one.name} ${one.detail} ${one.game.title}`).includes(word)));
    some.sort((a, b) => !a.at - !b.at || b.at.localeCompare(a.at) || compare(a.game.title, b.game.title) || a.id - b.id);
    const without = all.sources.filter((one) => one.each < one.games && (!want.source || one.name === want.source)).map((one) => one.name);
    more.hidden = some.length <= most;
    return [make("p", { role: "status" }, `${count(some.length)} ${some.length === 1 ? "trophy" : "trophies"}`), without.length ? make("p", { class: "hint" }, `Not here: those of ${without.join(" and ")} of which only the numbers are known. They are under Games.`) : null,
      make("ul", { class: "lines" }, ...some.slice(0, most).map((one) => trophyLine(one, [one.game.title, want.got === "no" ? "" : hour(one.at), one.from.join(" and ")].filter(Boolean).join(" · "))))];
  }
  function steam() {
    const wrong = make("p", { class: "problem", role: "status" }, all.steam_state?.problem ?? ""), busy = all.steam_state?.busy, there = all.steam?.games ?? [], parts = [];
    if (all.rpcs3 != null) {
      const how = make("div", {}, button(there.length ? "Fetch again" : "Fetch my achievements", async (press) => { press.disabled = true; const answer = await send("steam", {}); wrong.textContent = answer.problem ?? ""; press.disabled = false; if (!answer.problem) { all.steam_state = { busy: true, done: 0, of: 0 }; draw(); } }, busy ? { disabled: "" } : {}), make("p", { class: "hint", role: "status" }, busy ? `Fetching: ${count(all.steam_state.done)} of ${all.steam_state.of ? count(all.steam_state.of) : "your"} games. You can go on meanwhile.` : ""), wrong);
      parts.push(there.length ? how : make("div", { class: "add" }, make("p", {}, "Your key for Steam goes in steam-key.txt in the folder of this program: the key on the first line, your Steam ID or the address of your profile on the second. It is only sent to Steam."), how));
      clearTimeout(waiting);
      if (busy) waiting = setTimeout(async () => { const now = await read("steam.json"); if (!location.hash.startsWith("#achievements")) return void (all = null); if (now.problem === SILENT) return void (wrong.textContent = SILENT); all.steam_state = now; if (!now.busy && !now.problem) all = null; view === "steam" ? (all ? draw() : route()) : (waiting = 0); }, 2000);
    } else if (!there.length) parts.push(make("p", { class: "hint" }, "No Steam achievements were fetched yet. That is done on the laptop."));
    if (!there.length) return parts;
    const started = there.filter((game) => game.got).sort((a, b) => b.last.localeCompare(a.last) || compare(a.title, b.title)), rest = there.length - started.length;
    more.hidden = started.length <= most;
    return [tiles([["Achievements", count(started.reduce((n, game) => n + game.got, 0))], ["Games with any", count(started.length), rest ? `${count(rest)} more have none yet` : ""], ["Games at 100 %", count(started.filter((game) => game.percent === 100).length)]]), make("p", { class: "hint" }, `Fetched ${day(all.steam.updated)}. They are not counted with the trophies.`),
      make("ol", { class: "games" }, ...started.slice(0, most).map((game) => gameLine({ ...game, right: make("span", { class: "facts" }, game.percent === 100 ? "All" : ""), facts: `${count(game.got)} of ${count(game.trophies.length)} · last one ${day(game.last)}` }, () => [make("p", {}, titled(game)),
        make("ul", { class: "lines" }, ...[...game.trophies].sort((a, b) => b.got - a.got || b.at.localeCompare(a.at)).map((one) => trophyLine(one, [one.got ? hour(one.at) : "Not earned", one.share == null ? "" : `${one.share} % of players have it`].filter(Boolean).join(" · "))))]))), ...parts];
  }
  function draw() {
    const want = wanted(), games = shown(want);
    $("#trophy-views").replaceChildren(...VIEWS.map(([part, name]) => make("a", { href: address("achievements", { part, ...(part === "steam" ? {} : { source: want.source, platform: want.platform }) }), ...(part === view ? { "aria-current": "page" } : {}) }, name)));
    filters.hidden = view === "steam";
    for (const label of filters.querySelectorAll("[data-for]")) label.hidden = !label.dataset.for.split(" ").includes(view);
    const platforms = [...new Set(all.games.flatMap((game) => game.platforms))].sort(compare);
    fill(filters.elements.source, [["", "All together"], ...all.sources.map((one) => [one.name, one.name])], want.source);
    fill(filters.elements.platform, [["", "All"], ...platforms.map((one) => [one, PLATFORMS[one] ?? one])], want.platform);
    more.hidden = true;
    let parts;
    if (view === "steam") parts = steam();
    else if (view === "trophies") parts = singles(want);
    else if (view === "games") {
      games.sort(SORT[want.sort] ?? ((a, b) => b.last.localeCompare(a.last)));
      more.hidden = games.length <= most;
      parts = [make("p", { role: "status" }, `${plural(games.length, "game")}, ${count(games.reduce((n, game) => n + game.total, 0))} trophies`), make("ol", { class: "games" }, ...games.slice(0, most).map(row))];
    } else parts = overview(games, want);
    body.replaceChildren(...parts.filter(Boolean));
  }
  PAGES.achievements = async (query) => {
    const late = asking();
    view = VIEWS.some(([part]) => part === query.get("part")) ? query.get("part") : "";
    most = STEP;
    if (!all) {
      const answer = await read("trophies.json");
      if (late()) return;
      if (answer.problem) return void body.replaceChildren(make("p", { class: "problem" }, answer.problem));
      all = answer;
      draw();
    }
    for (const field of FIELDS) { const one = filters.elements[field]; one.value = query.get(field) ?? ""; if (one.selectedIndex === -1) one.value = ""; }
    draw();
  };
  const changed = () => { most = STEP; history.replaceState(null, "", address("achievements", { part: view, ...wanted() })); draw(); };
  filters.addEventListener("input", changed);
  filters.addEventListener("submit", (event) => event.preventDefault());
  filters.addEventListener("reset", () => setTimeout(changed));
  more.addEventListener("click", () => { most += STEP; draw(); });
}
if (typeof module !== "undefined") module.exports = Trophies;
