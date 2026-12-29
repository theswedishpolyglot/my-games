"use strict";
{
  const filters = $("#history-filters"), body = $("#history-body");
  let step = "month", measure = "games", grouped = "platform", spans = "year", order = { column: 1, down: true };
  const MONTHS = Array.from({ length: 12 }, (_, n) => new Date(2020, n, 1).toLocaleDateString("en", { month: "short" }));
  const mean = (numbers) => (numbers.length ? numbers.reduce((sum, n) => sum + n, 0) / numbers.length : null);
  const total = (some, field) => some.reduce((sum, one) => sum + (one[field] ?? 0), 0);
  const short = (n, digits = 0) => (n == null ? "–" : n.toLocaleString("en", { maximumFractionDigits: digits }));
  function completed() {
    return [...Map.groupBy(games.filter(isDone), (game) => game.work).values()].map((copies) => {
      const dated = copies.filter((copy) => copy.completed_on).sort((a, b) => a.completed_on.localeCompare(b.completed_on)), one = dated[0] ?? copies.find((copy) => copy.owned) ?? copies[0];
      return { ...one, status: copies.map((copy) => copy.status).find((status) => status === "all") ?? one.status, rating: one.rating ?? copies.find((copy) => copy.rating != null)?.rating ?? null, paid: total(copies, "price"), at: one.completed_on, year: one.completed_on.slice(0, 4), released: one.year };
    });
  }
  const MEASURES = { games: ["Games completed", (some) => some.length], hours: ["Hours of main story", (some) => Math.round(total(some, "hours"))] };
  const GROUPED = {
    platform: ["Platform", (one) => one.platform || NONE], genre: ["Genre", (one) => one.genre || NONE], subgenre: ["Subgenre", (one) => (one.subgenre && one.subgenre !== "None" ? one.subgenre : NONE)], series: ["Series", (one) => one.series || NONE],
    view: ["View", (one) => one.view || NONE], released: ["Year it came out", (one) => String(one.released ?? NONE)], region: ["Region of the copy", (one) => one.region || NONE], year: ["Year completed", (one) => one.year || NONE],
  };
  const EVERY = [["Completed", (some) => some.length], ["Hours", (some) => total(some, "hours")], ["My rating", (some) => mean(some.map((one) => one.rating).filter((n) => n != null)), 1], ["Critics", (some) => mean(some.map((one) => one.critics).filter((n) => n != null))], ["Paid, $", (some) => total(some, "paid")]];
  let COLUMNS = EVERY;
  const filled = () => { COLUMNS = EVERY.filter(([name]) => (name === "My rating" ? games.some((game) => game.rating != null) : name === "Paid, $" ? paying : true)); };
  function chart(some) {
    const dated = some.filter((one) => one.at), keyOf = (one) => one.at.slice(0, step === "year" ? 4 : 7), parts = Map.groupBy(dated, keyOf);
    if (!dated.length) return [make("p", { class: "hint" }, "Nothing here has a day.")];
    const keys = [...parts.keys()].sort(), all = [];
    let [year, month] = keys[0].split("-").map(Number);
    const [endYear, endMonth = 12] = keys.at(-1).split("-").map(Number);
    if (step === "year") for (; year <= endYear; year += 1) all.push(String(year));
    else for (; year < endYear || (year === endYear && month <= endMonth); month === 12 ? ((year += 1), (month = 1)) : (month += 1)) all.push(`${year}-${String(month).padStart(2, "0")}`);
    const values = all.map((key) => MEASURES[measure][1](parts.get(key) ?? [])), top = Math.max(...values, 1), unit = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((n) => top / n <= 5) ?? 2000, high = Math.ceil(top / unit) * unit;
    const name = (key) => (step === "year" ? key : `${MONTHS[key.slice(5) - 1]} ${key.slice(0, 4)}`), out = make("output", { hidden: "" }), bars = make("div", { class: "bars" }), scale = make("div", { class: "scale" });
    for (let n = 0; n <= high; n += unit) {
      const mark = make("span", {}, short(n)), line = make("i");
      mark.style.bottom = line.style.bottom = `${(100 * n) / high}%`;
      scale.append(mark);
      if (n) bars.append(line);
    }
    all.forEach((key, n) => {
      const bar = make("b"), column = make("a", { href: address("history", { ...now(), part: "list", from: key }), "aria-label": `${name(key)}: ${short(values[n])}` }, bar);
      bar.style.height = `${(100 * values[n]) / high}%`;
      const show = () => { out.replaceChildren(make("strong", {}, short(values[n])), name(key)); out.hidden = false; out.style.left = `clamp(60px, ${(100 * (n + 0.5)) / all.length}%, calc(100% - 60px))`; };
      for (const event of ["pointerenter", "focus"]) column.addEventListener(event, show);
      for (const event of ["pointerleave", "blur"]) column.addEventListener(event, () => { out.hidden = true; });
      bars.append(column);
    });
    const every = Math.ceil(all.length / 12), names = make("div", { class: "names" }, ...all.map((key, n) => make("span", {}, n % every ? "" : name(key))));
    return [make("div", { class: "plot" }, scale, bars, out, names)];
  }
  function table(name, rows, link) {
    const columns = rows.map(([key, some]) => [key, ...COLUMNS.map(([, value]) => value(some))]);
    columns.sort((a, b) => (order.column ? (a[order.column] == null) - (b[order.column] == null) || (order.down ? -1 : 1) * (a[order.column] - b[order.column]) : (order.down ? -1 : 1) * compare(a[0], b[0])));
    const head = [name, ...COLUMNS.map(([title]) => title)].map((title, n) => make("th", { scope: "col", ...(order.column === n ? { "aria-sort": order.down ? "descending" : "ascending" } : {}) }, button(title, () => { order = { column: n, down: order.column === n ? !order.down : n > 0 }; show(); })));
    return make("div", { class: "scroll" }, make("table", {}, make("thead", {}, make("tr", {}, ...head)), make("tbody", {}, ...columns.map(([key, ...values]) => make("tr", {}, make("th", { scope: "row" }, link(key)), ...values.map((value, n) => make("td", value == null ? { class: "none" } : {}, short(value, COLUMNS[n][2] ?? 0))))))));
  }
  const choice = (text, options, value, act) => { const select = make("select"); fill(select, options, value); select.addEventListener("change", () => { act(select.value); show(); }); return make("label", {}, text, select); };
  const PARTS = {
    "": (some) => {
      const dated = some.filter((one) => one.at), this_year = String(new Date().getFullYear()), rated = some.map((one) => one.rating).filter((n) => n != null), tried = new Set(games.filter((game) => game.status === "played").map((game) => game.work));
      for (const one of some) tried.delete(one.work);
      const tiles = [["Games completed", some.length], [`Completed in ${this_year}`, dated.filter((one) => one.year === this_year).length], ["Hours of main story", short(total(some, "hours"))], ...(rated.length ? [["Average of my ratings", short(mean(rated), 1), `${count(rated.length)} rated`]] : []), ["Played, not completed", tried.size]];
      return [make("dl", { class: "tiles" }, ...tiles.map(([name, value, more]) => make("div", {}, make("dt", {}, name, more ? make("small", {}, more) : null), make("dd", {}, String(value))))),
        make("div", { class: "row" }, choice("Over time", Object.entries(MEASURES).map(([key, [name]]) => [key, name]), measure, (value) => { measure = value; }), choice("By", [["year", "Year"], ["month", "Month"]], step, (value) => { step = value; })), ...chart(some)];
    },
    breakdown: (some) => [make("div", { class: "row" }, choice("For each", Object.entries(GROUPED).map(([key, [name]]) => [key, name]), grouped, (value) => { grouped = value; })), make("p", { class: "hint" }, "Click a column to sort by it."),
      table(GROUPED[grouped][0], [...Map.groupBy(some, GROUPED[grouped][1])], (key) => (["platform", "genre", "year"].includes(grouped) && key !== NONE ? make("a", { href: address("history", { ...now(), [grouped]: key, part: "list" }) }, key) : key === NONE ? "Not filled in" : key))],
    periods: (some) => [make("div", { class: "row" }, choice("Periods", [["year", "Years"], ["month", "Months"]], spans, (value) => { spans = value; })),
      table(spans === "year" ? "Year" : "Month", [...Map.groupBy(some.filter((one) => one.at), (one) => one.at.slice(0, spans === "year" ? 4 : 7))], (key) => make("a", { href: address("history", { ...now(), part: "list", from: key }) }, key))],
    list: (some, from) => {
      const found = some.filter((one) => (from ? one.at.startsWith(from) : true)).sort((a, b) => !a.at - !b.at || b.at.localeCompare(a.at));
      return [...(from ? [make("p", {}, `Completed in ${from.length > 4 ? `${MONTHS[from.slice(5) - 1]} ${from.slice(0, 4)}` : from}. `, make("a", { href: address("history", { ...now(), part: "list" }) }, "Show everything"))] : []),
        make("ul", { class: "lines" }, ...found.map((one) => make("li", {}, make("div", {}, make("a", { class: "title", href: gameLink(one.work) }, one.title), make("small", {}, [one.at || "No day", one.platform, one.hours == null ? "" : `${one.hours} h`, one.rating == null ? "" : `My rating ${one.rating}`].filter(Boolean).join(" · "))), mark(one))))];
    },
  };
  const now = () => Object.fromEntries([...new FormData(filters)].filter(([, value]) => value));
  let part = "", from = "";
  function show() {
    const all = completed(), wanted = now(), fits = (one, except) => ["platform", "genre", "year"].every((field) => field === except || !wanted[field] || one[field] === wanted[field]), some = all.filter((one) => fits(one));
    for (const field of ["platform", "genre", "year"]) {
      const counts = [...Map.groupBy(all.filter((one) => one[field] && fits(one, field)), (one) => one[field])].sort((a, b) => (field === "year" ? compare(b[0], a[0]) : b[1].length - a[1].length));
      fill(filters.elements[field], [["", "Any"], ...counts.map(([value, group]) => [value, `${value} (${group.length})`])], wanted[field] ?? "");
    }
    for (const link of $("#history-views").children) {
      link.href = address("history", { ...wanted, part: link.dataset.part });
      link.dataset.part === part ? link.setAttribute("aria-current", "page") : link.removeAttribute("aria-current");
    }
    body.replaceChildren(...PARTS[part](some, from));
    const without = some.filter((one) => !one.at).length;
    $("#history-undated").textContent = without ? `${plural(without, "game")} of these ${without === 1 ? "has" : "have"} no day in your sheet. They count in the totals, but not over time.` : "";
  }
  PAGES.history = (query) => {
    filled();
    part = query.get("part") in PARTS ? query.get("part") : "";
    from = query.get("from") ?? "";
    for (const field of ["platform", "genre", "year"]) fill(filters.elements[field], [["", "Any"]], query.get(field) ?? "");
    show();
  };
  filters.addEventListener("input", () => { history.replaceState(null, "", address("history", { ...now(), part, from })); show(); });
  filters.addEventListener("reset", (event) => { event.preventDefault(); location.hash = address("history", { part }); });
}
