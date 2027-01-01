"use strict";
const $ = (selector) => document.querySelector(selector);
const NONE = "–";
const STEP = 100;
const compare = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" }).compare;
const form = $("#filters");
let games = [], shown = STEP, paying = false;
const plain = (text) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const LABELS = {
  owned: { yes: "Owned", no: "Not owned" },
  status: { new: "Not played", played: "Played", completed: "Completed", extra: "Completed, with extras", all: "Completed, 100 %", done: "Completed, all" },
  type: { main: "All but expansions", game: "Games", expansion: "Expansions", collection: "Collections" },
};
const stars = (n) => "★".repeat(n);
const label = (field, value) => {
  if (value === NONE) return field === "genre" ? "No genre yet" : field === "subgenre" ? "No subgenre" : "Not filled in";
  if (field === "intent") return stars(Number(value));
  return LABELS[field]?.[value] ?? value;
};
function make(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children.filter((child) => child != null));
  return element;
}
const FILTERS = ["platform", "owned", "status", "genre", "subgenre", "view", "type", "format", "region", "intent"];
const valueOf = (game, field) => (field === "owned" ? (game.owned ? "yes" : "no") : String(game[field] || NONE));
const fits = (game, field, value) => (value === "main" && field === "type" ? game.type !== "expansion" : value === "done" && field === "status" ? isDone(game) : valueOf(game, field) === value);
const isDone = (game) => ["completed", "extra", "all"].includes(game.status);
function mark(game) {
  if (isDone(game)) return make("span", { class: "read" }, "✓ Completed", game.status === "completed" ? null : make("span", { class: "more-done", title: game.status === "all" ? "100 % completed" : "With extras" }, game.status === "all" ? "100 %" : "+"));
  return game.status === "played" ? make("span", { class: "tried" }, "Played") : null;
}
function matches(game, wanted, except) {
  return FILTERS.every((field) => field === except || !wanted[field] || fits(game, field, wanted[field]))
    && (!wanted.hours || (game.hours != null && game.hours <= Number(wanted.hours)))
    && wanted.words.every((word) => game.text.includes(word));
}
const by = (field, way) => (a, b) => (a[field] == null) - (b[field] == null) || way * ((a[field] ?? 0) - (b[field] ?? 0));
const ORDER = {
  title: () => 0,
  completed_on: (a, b) => b.completed_on.localeCompare(a.completed_on),
  year_old: by("year", 1), hours: by("hours", 1), hours_all: by("hours_all", 1), price_per_hour_low: by("price_per_hour", 1), minutes_per_trophy: by("minutes_per_trophy", 1),
};
for (const field of ["intent", "critics", "users", "year", "rating", "price", "price_per_hour"]) ORDER[field] = by(field, -1);
function fillChoices(wanted) {
  for (const field of FILTERS) {
    const select = form.elements[field], counts = new Map();
    for (const game of games) {
      if (matches(game, wanted, field)) counts.set(valueOf(game, field), (counts.get(valueOf(game, field)) || 0) + 1);
    }
    if (field === "type" && counts.has("expansion") && counts.size > 1)
      counts.set("main", [...counts].reduce((sum, [value, n]) => sum + (value === "expansion" ? 0 : n), 0));
    const done = [...counts].filter(([value]) => isDone({ status: value }));
    if (field === "status" && done.length > 1) counts.set("done", done.reduce((sum, [, n]) => sum + n, 0));
    if (wanted[field] && !counts.has(wanted[field])) counts.set(wanted[field], 0);
    const options = [...counts].sort((a, b) => (a[0] === NONE) - (b[0] === NONE) || (field === "intent" ? b[0] - a[0] : b[1] - a[1]));
    select.replaceChildren(make("option", { value: "" }, "Any"),
      ...options.map(([value, n]) => make("option", { value }, `${label(field, value)} (${n})`)));
    select.value = wanted[field] || "";
  }
}
const usd = (n) => (n == null ? null : `$${n.toLocaleString("en", { maximumFractionDigits: 2 })}`);
const hours = (n) => (n == null ? null : `${n} h`);
function details(game) {
  const facts = [["Japanese title", game.japanese_title], ["Series", game.series], ["Comment", game.comment],
    ["Format", [game.format, game.region, game.country].filter(Boolean).join(", ")], ["View", game.view],
    ["Main story", hours(game.hours)], ["Main and extra", hours(game.hours_extra)], ["100 %", hours(game.hours_all)],
    ["Difficulty", [[game.difficulty, "main story"], [game.difficulty_challenge, "challenge mode"], [game.difficulty_all, "100 %"]]
      .filter(([n]) => n != null).map(([n, what]) => `${n} (${what})`).join(", ")],
    ["Trophies", game.trophies == null ? null : `${game.trophies}` + (game.unattainable ? `, ${game.unattainable} unattainable` : "")],
    ["Time per attainable trophy", game.minutes_per_trophy == null ? null : `${game.minutes_per_trophy} minutes`],
    ["Language density", game.density && densityText(game.density.value, game.density.from)], ["Japanese audio", game.japanese_audio ? "Yes" : null],
    ["Chinese text or audio", game.chinese ? "Yes" : null], ["Local co-op campaign", game.coop ? "Yes" : null],
    ["Price paid", usd(game.price)], ["Price per hour", usd(game.price_per_hour)],
    ["My rating", game.rating == null ? null : `${game.rating} of 10`], ["Main story completed", game.completed_on],
    ["100 % completed", game.all_completed_on], ["Also owned on", game.also_owned_on], ["Also available on", game.also_available_on],
    ["Condition", game.broken ? "Does not work" : null], ["Delivery", game.owned && !game.received ? "Not received yet" : null],
    ["Row in the sheet", game.id]];
  const list = make("dl");
  for (const [name, value] of facts) if (value != null && value !== "") list.append(make("dt", {}, name), make("dd", {}, String(value)));
  return make("div", { class: "more" }, make("p", {}, make("a", { href: gameLink(game.work) }, "This game, with all its versions and expansions")), list);
}
function row(game) {
  const facts = [game.platform || "No platform", game.owned ? null : "Not owned", game.type === "game" ? null : label("type", game.type).slice(0, -1),
    game.year, [game.genre, game.subgenre !== "None" ? game.subgenre : ""].filter(Boolean).join(": "),
    game.critics != null ? `Critics ${game.critics}` : null, game.users != null ? `Users ${game.users}` : null, hours(game.hours),
    game.rating != null ? `My rating ${game.rating}` : null];
  const summary = make("summary", {}, make("span", { class: "title" }, game.title),
    mark(game) ?? make("span"),
    make("span", { class: "facts" }, facts.filter(Boolean).join(" · ")),
    make("span", { class: "stars", title: "Eagerness to play" }, game.intent ? stars(game.intent) : ""));
  const item = make("details", {}, summary);
  item.addEventListener("toggle", () => { if (item.open && item.children.length === 1) item.append(details(game)); });
  return make("li", {}, item);
}
const count = (n) => n.toLocaleString("en");
function search() {
  const wanted = Object.fromEntries(new FormData(form));
  wanted.words = plain(wanted.q).split(/\s+/).filter(Boolean);
  fillChoices(wanted);
  const found = games.filter((game) => matches(game, wanted)).sort(ORDER[wanted.sort]);
  $("#results").replaceChildren(...found.slice(0, shown).map(row));
  const paid = found.reduce((sum, game) => sum + (game.price || 0), 0);
  $("#count").textContent = found.length
    ? `${count(found.length)} found, ${count(found.filter((game) => game.owned).length)} owned, ${count(found.filter(isDone).length)} completed${paying ? `, $${count(Math.round(paid))} paid` : ""}`
    : "Nothing found. Try fewer words or filters.";
  $("#more").hidden = found.length <= shown;
  const query = new URLSearchParams([...new FormData(form)].filter(([name, value]) => value && !(name === "sort" && value === "title")));
  history.replaceState(null, "", `#search${query.size ? "?" + query : ""}`);
}
const SILENT = "This could not be fetched. Check the connection and try again.";
const GROUPS = { playstation: "PlayStation", nintendo: "Nintendo", sega: "Sega", xbox: "Xbox", pc: "PC" };
const plural = (n, word) => `${count(n)} ${word}${n === 1 ? "" : "s"}`;
const gameLink = (key) => "#game?" + new URLSearchParams({ key });
const address = (page, values = {}) => { const query = new URLSearchParams(Object.entries(values).filter(([, value]) => value)); return `#${page}${query.size ? "?" + query : ""}`; };
const button = (text, press, attributes = {}) => { const element = make("button", { type: "button", ...attributes }, text); element.addEventListener("click", () => press(element)); return element; };
async function read(path, values = {}) {
  try { return await (await fetch(`${path}?${new URLSearchParams(Object.entries(values).filter(([, value]) => value))}`)).json(); }
  catch { return { problem: SILENT }; }
}
async function send(path, values) {
  try { return await (await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) })).json(); }
  catch { return { problem: SILENT }; }
}
const fill = (select, options, value = "") => {
  select.replaceChildren(...options.map(([key, words]) => make("option", { value: key }, words)));
  if (value && !options.some(([key]) => key === value)) select.append(make("option", { value }, value));
  select.value = value;
};
let asked = 0;
const asking = () => { const mine = ++asked; return () => mine !== asked; };
const LEVELS = ["platform", "genre", "subgenre"];
function branch(name, group, filters, level) {
  const done = group.filter(isDone).length;
  const share = group.length ? Math.round((100 * done) / group.length) : 0;
  const cells = [make("span", { class: "name" }, name),
    make("a", { class: "number", href: "#search?" + new URLSearchParams(filters), title: "Show these games" }, count(group.length)),
    make("progress", { max: group.length || 1, value: done, "aria-label": `Completed in ${name}` }),
    make("span", { class: "share" }, `${count(done)} completed, ${done && !share ? "<1" : share}%`),
    make("span", { class: "number share", title: "Price paid" }, paying ? `$${count(Math.round(group.reduce((sum, game) => sum + (game.price || 0), 0)))}` : "")];
  const field = LEVELS[level], parts = new Map();
  if (field) for (const game of group) parts.set(valueOf(game, field), [...(parts.get(valueOf(game, field)) || []), game]);
  if (!parts.size || (parts.size === 1 && parts.has(NONE))) return make("div", { class: "leaf" }, ...cells);
  const item = make("details", {}, make("summary", {}, ...cells));
  item.addEventListener("toggle", () => {
    if (!item.open || item.children.length > 1) return;
    const sorted = [...parts].sort((a, b) => (a[0] === NONE) - (b[0] === NONE) || b[1].length - a[1].length);
    item.append(...sorted.map(([value, part]) => branch(label(field, value), part, { ...filters, [field]: value }, level + 1)));
  });
  return item;
}
const COUNTED = {
  owned: [(game) => game.owned && game.type !== "expansion", { owned: "yes", type: "main" }],
  expansions: [(game) => game.owned && game.type === "expansion", { owned: "yes", type: "expansion" }],
  wanted: [(game) => !game.owned, { owned: "no" }],
  "": [() => true, {}],
};
function breakdown() {
  const [counts, filters] = COUNTED[$("#counted").value];
  const total = branch("All platforms", games.filter(counts), filters, 0);
  if (total.tagName === "DETAILS") {
    total.open = true;
    total.firstChild.id = "total";
  }
  $("#tree").replaceChildren(total);
}
const SECTION = { series: "sets", franchises: "sets", developers: "sets", publishers: "sets" };
const PAGES = {};
PAGES.breakdown = breakdown;
let covers = false;
function route() {
  const [name, query] = location.hash.slice(1).split("?"), page = name in PAGES ? name : "search";
  asked += 1;
  for (const section of document.querySelectorAll("main > section")) section.hidden = section.id !== (SECTION[page] ?? page);
  Menu.show(location.hash);
  $("#source").hidden = page === "tabletop";
  $("#cover-offer").hidden = covers || localStorage.getItem("covers") === "no" || !["shelf", "sets", "company", "game", "lists", "next"].includes(SECTION[page] ?? page);
  if (page === "search") return openSearch(query);
  return PAGES[page](new URLSearchParams(query));
}
function openSearch(query) {
  const wanted = new URLSearchParams(query);
  for (const field of form.elements) {
    if (!field.name) continue;
    const value = wanted.get(field.name) || (field.name === "sort" ? "title" : "");
    if (field.tagName === "SELECT" && value && ![...field.options].some((option) => option.value === value)) field.append(make("option", { value }));
    field.value = value;
  }
  if (!form.elements.sort.value) form.elements.sort.value = "title";
  shown = STEP;
  search();
}
form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("input", (event) => {
  if (event.target.name === "genre") form.elements.subgenre.value = "";
  shown = STEP;
  search();
});
form.addEventListener("reset", (event) => { event.preventDefault(); history.replaceState(null, "", "#search"); route(); });
$("#more").addEventListener("click", () => { shown += STEP; search(); });
$("#counted").addEventListener("change", breakdown);
addEventListener("hashchange", () => { route(); scrollTo(0, 0); });
$("#cover-yes").addEventListener("click", async () => { const answer = await send("covers", { use: true }); if (!answer.problem) { covers = true; route(); } });
$("#cover-no").addEventListener("click", () => { localStorage.setItem("covers", "no"); route(); });
const allRead = new Promise((done) => addEventListener("DOMContentLoaded", done));
(async () => {
  let answer;
  try { answer = await (await fetch("games.json")).json(); }
  catch { answer = { problem: "The games could not be read. Is the program still running?" }; }
  if (answer.problem) return void ($("#status").textContent = answer.problem);
  covers = answer.covers;
  games = answer.games.sort((a, b) => compare(a.title, b.title));
  for (const game of games)
    game.text = plain([game.title, game.series, game.japanese_title, game.genre, game.subgenre, game.comment].join(" "));
  paying = games.some((game) => game.price != null);
  const useless = [...(paying ? [] : ["price", "price_per_hour", "price_per_hour_low"]), ...(games.some((game) => game.rating != null) ? [] : ["rating"])];
  for (const option of document.querySelectorAll("select[name=sort] option")) option.hidden = option.disabled = useless.includes(option.value);
  $("#source").textContent = `From ${answer.file}, saved ${new Date(answer.changed * 1000).toLocaleString()}.`;
  await allRead;
  $("#status").hidden = true;
  route();
})();
