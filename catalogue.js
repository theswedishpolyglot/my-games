"use strict";
const PLACES = { japan: "Japan", pal: "Europe and other PAL countries", america: "North America", chinese: "Hong Kong, Taiwan and mainland China" };
const PLACE_SHORT = { japan: "Japan", pal: "PAL", america: "North America", chinese: "Hong Kong/Taiwan/China" };
const placeName = (entry, place) => (place === "chinese" && entry.chinese_area) || PLACE_SHORT[place];
const PLATFORMS = { PS1: "PlayStation", PS2: "PlayStation 2", PS3: "PlayStation 3", PS4: "PlayStation 4", PS5: "PlayStation 5", PSP: "PSP", "PS Vita": "PS Vita",
  GB: "Game Boy", GBC: "Game Boy Color", GBA: "Game Boy Advance", NDS: "Nintendo DS", N3DS: "Nintendo 3DS", NES: "Nintendo Entertainment System", SNES: "Super Nintendo", N64: "Nintendo 64", GameCube: "GameCube", Wii: "Wii", "Wii U": "Wii U", Switch: "Nintendo Switch", "Switch 2": "Nintendo Switch 2",
  Dreamcast: "Dreamcast", Saturn: "Saturn", "Mega Drive": "Mega Drive", "Mega CD": "Mega CD", "32X": "32X", "Master System": "Master System", "Game Gear": "Game Gear", "SG-1000": "SG-1000", "Xbox Series": "Xbox Series X and S", "Xbox One": "Xbox One", "Xbox 360": "Xbox 360", Xbox: "Xbox", PC: "PC (not on PlayStation)" };
const FIRST = "PS3";
const NO_REGIONS = new Set(["PC"]);
const isGame = (entry) => entry.type === "game" || entry.type === "collection";
const MAIN = ["japan", "pal", "america"];
const only = (entry, place) => MAIN.every((other) => (other in entry.released) === (other === place));
const has = (entry, place, format) => entry.copies.some(([region, kind]) => region === place && (!format || kind === format));
const SPECIAL = {
  region: {
    japan: ["Japan", (e) => "japan" in e.released], notjapan: ["Not in Japan", (e) => !("japan" in e.released) && Object.keys(e.released).length > 0],
    onlyjapan: ["Only Japan", (e) => only(e, "japan")], pal: ["PAL", (e) => "pal" in e.released], onlypal: ["Only PAL", (e) => only(e, "pal")],
    america: ["North America", (e) => "america" in e.released], onlyamerica: ["Only North America", (e) => only(e, "america")],
    chinese: ["Hong Kong, Taiwan, China", (e) => "chinese" in e.released],
  },
  owned: {
    yes: ["Yes, any copy", (e) => e.owned], no: ["No", (e) => !e.owned], japan: ["Japanese copy", (e) => has(e, "japan")], notjapan: ["No Japanese copy", (e) => !has(e, "japan")],
    pal: ["PAL copy", (e) => has(e, "pal")], america: ["North American copy", (e) => has(e, "america")], chinese: ["Hong Kong/Taiwan/China copy", (e) => has(e, "chinese")],
  },
  chinese: {
    text: ["Chinese text", (e) => e.chinese_text === "Yes"], audio: ["Chinese voices", (e) => e.chinese_audio === "Yes"],
    none: ["Released there, no Chinese found", (e) => "chinese" in e.released && e.chinese_text !== "Yes" && e.chinese_text !== "Unknown"],
    language: ["Released there, language unknown", (e) => "chinese" in e.released && e.chinese_text === "Unknown"],
    unknown: ["Release unknown", (e) => e.chinese_release === "Unknown"],
  },
  type: {
    main: ["Games and collections", isGame], game: ["Games", (e) => e.type === "game"],
    expansion: ["Expansions", (e) => e.type === "expansion"], collection: ["Collections", (e) => e.type === "collection"], software: ["Software, not games", (e) => e.type === "software"],
  },
};
const PLAIN = ["format", "genre", "subgenre", "view"];
const FIELDS = [...Object.keys(SPECIAL), ...PLAIN];
const catalogueForm = $("#catalogue-filters");
let entries = [], byId = new Map(), catalogueShown = STEP, current = "", turn = 0, platformsRead = null, platformNames = [];
const valueIn = (entry, field) => entry[field] || NONE;
const passes = (entry, field, value) => (SPECIAL[field]?.[value] ? SPECIAL[field][value][1](entry) : valueIn(entry, field) === value);
const fitsAll = (entry, wanted, except) => FIELDS.every((field) => field === except || !wanted[field] || passes(entry, field, wanted[field]))
  && (!wanted.hours || (entry.hours != null && entry.hours <= Number(wanted.hours)));
const CATALOGUE_ORDER = {
  title: () => 0, year: by("year", -1), year_old: by("year", 1), critics: by("critics", -1), users: by("users", -1),
  hours: by("hours", 1), hours_all: by("hours_all", 1), trophies: by("trophies", -1),
  japan: (a, b) => (a.released.japan?.[0] || "9").localeCompare(b.released.japan?.[0] || "9"),
};
function catalogueChoices(list, wanted) {
  for (const field of FIELDS) {
    const left = list.filter((entry) => fitsAll(entry, wanted, field));
    let options;
    if (SPECIAL[field]) {
      options = Object.entries(SPECIAL[field]).map(([value, [name, test]]) => [value, name, left.filter(test).length]).filter(([value, , n]) => n || value === wanted[field]);
    } else {
      const counts = new Map();
      for (const entry of left) counts.set(valueIn(entry, field), (counts.get(valueIn(entry, field)) || 0) + 1);
      if (wanted[field] && !counts.has(wanted[field])) counts.set(wanted[field], 0);
      options = [...counts].sort((a, b) => (a[0] === NONE) - (b[0] === NONE) || b[1] - a[1]).map(([value, n]) => [value, label(field, value), n]);
    }
    const select = catalogueForm.elements[field];
    select.replaceChildren(make("option", { value: "" }, "Any"), ...options.map(([value, name, n]) => make("option", { value }, `${name} (${count(n)})`)));
    select.value = wanted[field] || "";
  }
}
const otherRegions = (entry) => (/^(All three|((Japan|PAL|North America)( only)?( \+ )?)*)$/.test(entry.regions) ? "" : entry.regions);
const releaseText = (entry) => Object.entries(entry.released).map(([place, [date, format]]) =>
  [placeName(entry, place), [date, entry.cards?.[place] ? entry.cards[place] : format === "Unknown" ? "" : format.toLowerCase()].filter(Boolean).join(", ")]);
function entryDetails(entry) {
  const parent = byId.get(entry.parent);
  const facts = [["Japanese title", entry.japanese_title], ["Series", entry.series], ["Other names", entry.names], ["Belongs to", parent?.title], ["Players", entry.players], ["View", entry.view],
    ...releaseText(entry).map(([place, text]) => [`Released: ${place}`, text || "Yes, date unknown"]),
    ["Regions", otherRegions(entry)], ["First release", entry.first], ["System", entry.system], ["Also on", entry.also_on], ["Works on", entry.works_on],
    ...("chinese" in entry.released ? [["Chinese text", entry.chinese_text], ["Chinese voices", entry.chinese_audio]] : []),
    ["Main story", hours(entry.hours)], ["Main and extra", hours(entry.hours_extra)], ["100 %", hours(entry.hours_all)],
    ["Trophies", entry.trophies == null ? null : `${entry.trophies}` + (entry.unattainable ? `, ${entry.unattainable} unattainable` : "")],
    ["Your copies", entry.copies.map(([place, format]) => [PLACE_SHORT[place] || "region not filled in", format && format !== "N/A" ? format.toLowerCase() : ""].filter(Boolean).join(", ")).join("; ")],
    ["Not certain", entry.check]];
  const list = make("dl");
  for (const [name, value] of facts) if (value != null && value !== "") list.append(make("dt", {}, name), make("dd", {}, String(value)));
  return make("div", { class: "more" }, list);
}
function entryRow(entry) {
  const facts = [entry.year, Object.keys(entry.released).map((place) => placeName(entry, place)).join(", ") || otherRegions(entry), entry.format === "Digital" ? "Digital" : null,
    entry.type === "game" ? null : entry.type === "software" ? "Software" : label("type", entry.type).slice(0, -1), [entry.genre, entry.subgenre !== "None" ? entry.subgenre : ""].filter(Boolean).join(": "),
    entry.critics != null ? `Critics ${entry.critics}` : null, hours(entry.hours), entry.trophies ? `${entry.trophies} trophies` : null];
  const item = make("details", {}, make("summary", {}, make("span", { class: "title" }, entry.title), make("span", { class: "read" }, entry.owned ? "✓ Owned" : ""),
    make("span", { class: "facts" }, facts.filter(Boolean).join(" · "))));
  item.addEventListener("toggle", () => { if (item.open && item.children.length === 1) item.append(entryDetails(entry)); });
  return make("li", {}, item);
}
function shares() {
  const main = entries.filter(isGame), head = (...names) => $("#shares thead").replaceChildren(make("tr", {}, ...names.map((name) => make("th", { scope: "col" }, name))));
  const link = (n, filters) => make("a", { href: "#catalogue?" + new URLSearchParams({ platform: current, type: "main", ...filters }) }, count(n));
  const part = (name, have, all) => make("td", {}, make("progress", { max: all || 1, value: have, "aria-label": name }),
    make("span", { class: "percent" }, `${have && !Math.round((100 * have) / all) ? "<1" : Math.round((100 * have) / (all || 1))}%`));
  if (NO_REGIONS.has(current)) {
    head("", "Games", "You own", "Share");
    const have = main.filter((entry) => entry.owned).length;
    $("#shares tbody").replaceChildren(make("tr", {}, make("th", { scope: "row" }, "Anywhere"), make("td", {}, link(main.length, {})), make("td", {}, link(have, { owned: "yes" })), part("Anywhere", have, main.length)));
    return void ($("#shares-hint").textContent = "A copy in any form counts. Expansions are left out. Click a number to see the games.");
  }
  head("Came out in", "Discs and cartridges", "You own", "Share", "Digital only", "You own");
  $("#shares-hint").textContent = "A region counts the copies you own from that region. The last row counts a copy from anywhere. Expansions are left out, and so are games whose format there is not known. Click a number to see the games.";
  const line = (name, place) => {
    const of = (format) => main.filter((entry) => (place ? entry.released[place]?.[1] : entry.format) === format);
    const mine = (group, format) => group.filter((entry) => (place ? has(entry, place, format) : format === "Physical" ? entry.copies.some(([, kind]) => kind === format) : entry.owned)).length;
    const discs = of("Physical"), digital = of("Digital"), have = mine(discs, "Physical"), region = place ? { region: place } : {};
    return make("tr", {}, make("th", { scope: "row" }, name), make("td", {}, link(discs.length, { ...region, in: "Physical" })),
      make("td", {}, link(have, { ...region, in: "Physical", mine: "yes" })), part(name, have, discs.length),
      make("td", {}, link(digital.length, { ...region, in: "Digital" })), make("td", {}, link(mine(digital, "Digital"), { ...region, in: "Digital", mine: "yes" })));
  };
  const places = Object.keys(PLACES).filter((place) => main.some((entry) => place in entry.released));
  $("#shares tbody").replaceChildren(...places.map((place) => line(PLACES[place], place)), line("Anywhere"));
}
let picked = {};
function pickedFits(entry, region) {
  const place = region in PLACES ? region : null;
  if (picked.in && (place ? entry.released[place]?.[1] : entry.format) !== picked.in) return false;
  if (!picked.mine) return true;
  if (place) return has(entry, place, picked.in);
  return picked.in === "Physical" ? entry.copies.some(([, kind]) => kind === "Physical") : entry.owned;
}
function searchCatalogue() {
  const wanted = Object.fromEntries(new FormData(catalogueForm));
  wanted.words = plain(wanted.q).split(/\s+/).filter(Boolean);
  const list = entries.filter((entry) => pickedFits(entry, wanted.region) && wanted.words.every((word) => entry.text.includes(word)));
  catalogueChoices(list, wanted);
  const found = list.filter((entry) => fitsAll(entry, wanted)).sort(CATALOGUE_ORDER[wanted.sort]);
  $("#catalogue-results").replaceChildren(...found.slice(0, catalogueShown).map(entryRow));
  const what = [picked.in === "Physical" ? "games on disc or cartridge" : picked.in === "Digital" ? "games without a disc" : "", picked.mine ? (wanted.region in PLACES ? "your copies from there" : "with a copy you own") : ""].filter(Boolean).join(", ");
  $("#catalogue-count").textContent = (found.length ? `${count(found.length)} found, ${count(found.filter((entry) => entry.owned).length)} owned` : "Nothing found. Try fewer words or filters.")
    + (what ? ` (${what}; Clear shows all)` : "");
  $("#catalogue-more").hidden = found.length <= catalogueShown;
  const query = new URLSearchParams([["platform", current], ...Object.entries(picked),
    ...[...new FormData(catalogueForm)].filter(([name, value]) => value && !(name === "sort" && value === "title"))]);
  history.replaceState(null, "", "#catalogue?" + query);
}
async function ask(query = "") {
  try { return await (await fetch("catalogue.json" + query)).json(); }
  catch { return { problem: "The catalogue could not be read. Is the program still running?" }; }
}
function say(text) {
  $("#catalogue-status").textContent = text;
  $("#catalogue-status").hidden = !text;
  $("#catalogue-page").hidden = Boolean(text);
}
async function readPlatforms() {
  const answer = await ask();
  if (answer.problem || !answer.platforms.length) {
    platformsRead = null;
    return void say(answer.problem || "There is no catalogue yet. Its files go in data/catalogue.");
  }
  const order = Object.keys(PLATFORMS), place = (name) => (order.includes(name) ? order.indexOf(name) : order.length);
  platformNames = answer.platforms.sort((a, b) => place(a) - place(b) || compare(a, b));
}
async function readCatalogue(platform) {
  say(`Reading every ${PLATFORMS[platform] || platform} game.`);
  current = "";
  const answer = await ask("?platform=" + encodeURIComponent(platform));
  if (answer.problem) return answer.problem;
  const names = new Map(answer.entries.map((entry) => [entry, plain(entry.title)]));
  entries = answer.entries.sort((a, b) => compare(names.get(a), names.get(b)));
  byId = new Map(entries.map((entry) => [entry.id, entry]));
  for (const entry of entries) entry.text = plain([entry.title, entry.series, entry.japanese_title, entry.names, entry.genre, entry.subgenre].join(" "));
  $("#chinese-choice").hidden = !entries.some((entry) => entry.chinese_release);
}
PAGES.catalogue = (query) => showCatalogue(String(query));
async function showCatalogue(query) {
  const mine = ++turn, later = () => mine !== turn || !location.hash.startsWith("#catalogue");
  await (platformsRead ??= readPlatforms());
  if (later() || !platformsRead) return;
  const wanted = new URLSearchParams(query), platform = $("#catalogue-platform"), asked = wanted.get("platform") ?? FIRST;
  const inTab = platformNames.filter((name) => Menu.groupOf(name) === Menu.groupOf(asked));
  platform.replaceChildren(...inTab.map((name) => make("option", { value: name }, PLATFORMS[name] || name)));
  if ([...platform.options].some((option) => option.value === wanted.get("platform"))) platform.value = wanted.get("platform");
  if (current !== platform.value) {
    const chosen = platform.value, problem = await readCatalogue(chosen);
    if (later()) return;
    if (problem) return say(problem);
    current = chosen;
  }
  say("");
  picked = Object.fromEntries(["in", "mine"].filter((name) => wanted.get(name)).map((name) => [name, wanted.get(name)]));
  for (const field of catalogueForm.elements) {
    if (!field.name) continue;
    const value = wanted.get(field.name) || (field.name === "sort" ? "title" : "");
    if (field.tagName === "SELECT" && value && ![...field.options].some((option) => option.value === value)) field.append(make("option", { value }));
    field.value = value;
  }
  if (!catalogueForm.elements.sort.value) catalogueForm.elements.sort.value = "title";
  catalogueShown = STEP;
  shares();
  searchCatalogue();
  if (picked.in) $("#catalogue-count").scrollIntoView({ block: "center" });
}
catalogueForm.addEventListener("submit", (event) => event.preventDefault());
catalogueForm.addEventListener("input", (event) => {
  if (event.target.name === "genre") catalogueForm.elements.subgenre.value = "";
  if (event.target.name === "region") picked = {};
  catalogueShown = STEP;
  searchCatalogue();
});
catalogueForm.addEventListener("reset", (event) => { event.preventDefault(); showCatalogue("platform=" + encodeURIComponent($("#catalogue-platform").value)); });
$("#catalogue-platform").addEventListener("change", (event) => showCatalogue("platform=" + encodeURIComponent(event.target.value)));
$("#catalogue-more").addEventListener("click", () => { catalogueShown += STEP; searchCatalogue(); });
