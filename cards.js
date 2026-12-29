"use strict";
function cover(game, group = "") {
  const text = () => make("span", { class: "cover" }, game.title);
  if (!covers) return text();
  const image = make("img", { class: "cover", src: "cover?" + new URLSearchParams({ key: game.key, ...(group ? { in: group } : {}) }), alt: "", loading: "lazy", decoding: "async" });
  image.addEventListener("error", () => image.replaceWith(text()));
  return image;
}
const copyText = ([platform, from, edition, included, n]) => [platform + (from ? ` ${from}` : ""), edition, included ? "with another edition" : "", n > 1 ? `${n} copies` : ""].filter(Boolean).join(", ");
const haveText = (game) => [...game.have.map(copyText), ...game.inside.map((edition) => `In your ${edition}`)].join(" · ");
const kindText = (game) => (game.large ? `Expansion, ${game.large}` : { expansion: "Expansion", collection: "Collection", software: "Software" }[game.type] ?? "");
const sizeNumber = (n) => { let at = 0; for (; n >= 1024 && at < 4; at++) n /= 1024; return `${n.toLocaleString("en", { maximumFractionDigits: at > 2 && n < 100 ? 1 : 0 })} ${["bytes", "KB", "MB", "GB", "TB"][at]}`; };
const SIZED = { Disc: "disc", Cartridge: "cartridge", Download: "download", Installed: "installed" };
const sizeText = ([n, kind, least]) => `${least ? "at least " : ""}${sizeNumber(n)} ${SIZED[kind] ?? kind}`.trim();
const sizeOf = (one) => (one?.bytes ? sizeText([one.bytes, one.kind, one.least]) : "");
function sizeTable(entries) {
  const lines = entries.filter((entry) => entry.size).map(({ platform, title, size }) => {
    const regions = Object.entries(size.regions).map(([region, n]) => [{ japan: "Japan", pal: "Europe and PAL", america: "North America", other: "elsewhere" }[region], sizeNumber(n)]), differ = new Set(regions.map(([, n]) => n)).size > 1;
    const more = [differ ? regions.map(([region, n]) => `${region} ${n}`).join(", ") : "", size.download && size.download !== size.bytes ? `From the store: ${sizeNumber(size.download)}` : "", size.note].filter(Boolean);
    return make("tr", {}, make("th", { scope: "row" }, PLATFORMS[platform] ?? platform, make("small", {}, title)), make("td", {}, sizeOf(size) || "Not known"), make("td", {}, ...more.map((text) => make("small", {}, text))));
  });
  return lines.length ? [make("h3", {}, "File size"), make("div", { class: "scroll" }, make("table", { class: "words" }, make("tbody", {}, ...lines)))] : [];
}
function card(game, { group = "", missing = false, more = null } = {}) {
  const have = haveText(game), lacks = missing && !game.owned;
  return make("li", lacks ? { class: "empty" } : {}, make("a", { href: gameLink(game.key) }, cover(game, group), make("span", { class: "title" }, game.title),
    make("span", { class: "facts" }, [game.year, kindText(game), have ? "" : game.platforms.join(", ")].filter(Boolean).join(" · ")),
    have ? make("span", { class: "facts have" }, have) : game.owned ? make("span", { class: "facts have" }, "You have it") : lacks ? make("span", { class: "gap" }, "Missing") : null, game.size ? make("span", { class: "facts" }, game.size === "none" ? "Size not known" : sizeText(game.size)) : null, mark(game)), more);
}
const tell = async (game, said, problem) => {
  const answer = await send("say", { key: game.key, said });
  if (answer.problem) { problem(answer.problem); return false; }
  game.said = said;
  return true;
};
function wishButton(game, problem) {
  const press = button("", async () => { if (await tell(game, game.said === "want" ? "" : "want", problem)) draw(); });
  const draw = () => { press.textContent = game.said === "want" ? "✓ On your wishlist" : "Add to wishlist"; press.setAttribute("aria-pressed", game.said === "want"); };
  draw();
  return press;
}
function findRow(game, group = "") {
  const wrong = make("p", { class: "problem" }), problem = (text) => { wrong.textContent = text; };
  const facts = [game.year, kindText(game), [game.genre, game.subgenre].filter(Boolean).join(": "), game.hours == null ? "" : `${game.hours} h`, game.size ? sizeText(game.size) : "", game.platforms.join(", ")];
  const row = make("li", { class: "find" }, make("a", { class: "poster", href: gameLink(game.key), tabindex: "-1", "aria-hidden": "true" }, cover(game, group)), make("div", {},
    make("a", { class: "title", href: gameLink(game.key) }, game.title), make("p", { class: "facts" }, facts.filter(Boolean).join(" · ")),
    make("p", { class: "facts" }, game.critics == null ? "No score from critics" : make("span", { class: "score" }, `★ ${game.critics}`), game.critics == null ? "" : " from critics", game.users == null ? "" : `, ${game.users} from players`),
    haveText(game) ? make("p", { class: "facts have" }, `You have it: ${haveText(game)}`) : game.owned ? make("p", { class: "facts have" }, "You have it on another platform") : null, mark(game),
    game.why.length && !game.owned ? make("p", { class: "why" }, game.why.join(". ")) : null, wrong),
  make("div", { class: "tools" }, game.owned ? null : wishButton(game, problem), game.owned ? null : button(game.said === "no" ? "Show it again" : "Not for me", async () => {
    const before = game.said;
    if (!(await tell(game, before === "no" ? "" : "no", problem))) return;
    const line = make("li", { class: "gone" }, `${game.title} ${game.said === "no" ? "is not suggested any more." : "is suggested again."} `, button("Undo", async () => { if (await tell(game, before, problem)) line.replaceWith(findRow(game, group)); }));
    row.replaceWith(line);
  })));
  return row;
}
const LANGUAGE_REGIONS = { japan: "Japan", pal: "Europe and PAL", america: "North America", chinese: "Hong Kong, Taiwan" };
const languages = (one, kind, most = 99) => (one[kind] ? `${one[kind].length > most + 1 ? `${one[kind].slice(0, most).join(", ")} and ${one[kind].length - most} more` : one[kind].join(", ")}${one.likely.includes(kind) ? " (probably)" : ""}` : "");
const copyLanguages = (one) => [one?.text && `Text: ${languages(one, "text", 5)}`, one?.voice && `Voices: ${languages(one, "voice", 5)}`].filter(Boolean).join(" · ");
function languageTable(entries) {
  const lines = entries.flatMap((entry) => {
    const same = Map.groupBy(Object.entries(entry.languages ?? {}), ([, one]) => JSON.stringify([one.text, one.voice, one.likely]));
    return [...same.values()].map((some) => make("tr", {}, make("th", { scope: "row" }, PLATFORMS[entry.platform] ?? entry.platform, make("small", {}, some.map(([region]) => LANGUAGE_REGIONS[region]).join(", "))), make("td", {}, languages(some[0][1], "text") || "Not known"), make("td", {}, languages(some[0][1], "voice") || "Not known")));
  });
  return lines.length ? [make("h3", {}, "Languages"), make("div", { class: "scroll" }, make("table", { class: "words" }, make("thead", {}, make("tr", {}, ...["", "Text", "Voices"].map((name) => make("th", { scope: "col" }, name)))), make("tbody", {}, ...lines)))] : [];
}
const GRADES = ["Platinum", "Gold", "Silver", "Bronze"], WRITTEN = { ja: "in Japanese", ko: "in Korean", zh: "in Chinese", ru: "in Russian" };
async function trophyLists(key, place, late) {
  const answer = await read("trophy-lists.json", { key });
  if (late() || !answer?.lists?.length) return;
  const amount = (n) => `${count(n)} ${n === 1 ? "trophy" : "trophies"}`;
  const line = (one) => make("li", {}, make("div", {}, make("span", { class: "title" }, make("span", { class: `cup g${one.grade}`, title: GRADES[one.grade] }), one.name), make("small", {}, one.detail)), make("span", { class: "facts" }, [one.got ? "Earned" : { sure: "Unattainable", probably: "Probably unattainable" }[one.gone], one.hidden ? "Hidden" : ""].filter(Boolean).join(" · ")));
  const cups = (some) => make("span", { class: "cups" }, ...GRADES.map((name, grade) => { const n = some.filter((one) => one.grade === grade).length; return n ? make("span", { class: `cup g${grade}`, title: `${n} ${name.toLowerCase()}` }, count(n)) : null; }));
  const lost = (one) => one.gone && !one.got, reports = (list) => { const n = list.groups.flatMap((group) => group.trophies).filter(lost).length; return list.state === "unclear" ? "Whether any can no longer be earned is not known." : n ? `${amount(n)} can no longer be earned. ${list.note.replace(/([^.!?)])$/, "$1.")}` : list.state === "none" ? "None were reported as unattainable." : ""; };
  const inside = (list) => [make("p", { class: "hint" }, reports(list)), ...(list.groups.length ? list.groups.flatMap(({ name, base, trophies }) => [list.groups.length > 1 ? make("h4", {}, base ? "The game itself" : `DLC: ${name}`, ` (${trophies.length})`) : null, make("ul", { class: "lines" }, ...trophies.map(line))]) : [make("p", { class: "facts" }, "Only the number of trophies is known yet, not which ones.")]),
    make("p", { class: "hint" }, `Trophy list ${list.ids.join(", ")}`)].filter(Boolean);
  const several = answer.lists.length > 1 && new Set(answer.lists.map((list) => list.platforms.join())).size < answer.lists.length;
  const hide = make("input", { type: "checkbox" }), body = make("div", {}), some = answer.lists.some((list) => list.groups.some((group) => group.trophies.some(lost)));
  const shown = () => answer.lists.map((list) => { if (!hide.checked) return list; const groups = list.groups.map((group) => ({ ...group, trophies: group.trophies.filter((one) => !lost(one)) })).filter((group) => group.trophies.length); return { ...list, groups, away: list.groups.flatMap((group) => group.trophies).filter(lost).length }; });
  const draw = () => body.replaceChildren(make("ol", { class: "games" }, ...shown().map((list) => {
    const all = list.groups.flatMap((group) => group.trophies), dlc = list.groups.filter((group) => !group.base).reduce((n, group) => n + group.trophies.length, 0);
    const facts = [list.platforms.map((one) => PLATFORMS[one] ?? one).join(", "), amount(list.total - (list.away ?? 0)), dlc && dlc < list.total ? `${count(dlc)} of them from DLC` : "", list.away ? `${count(list.away)} unattainable left out` : all.some(lost) ? `${count(all.filter(lost).length)} unattainable` : "", WRITTEN[list.language] ?? ""].filter(Boolean).join(" · ");
    const item = make("details", {}, make("summary", {}, make("span", { class: "title" }, list.title), cups(all), make("span", { class: "facts" }, facts)));
    item.addEventListener("toggle", () => { if (item.open && item.children.length === 1) item.append(make("div", { class: "more" }, ...inside(list))); });
    return make("li", {}, item);
  })), several ? make("p", { class: "hint" }, "A game can have several trophy lists on one platform, mostly for different countries.") : "");
  hide.addEventListener("change", draw);
  place.replaceChildren(...[make("h3", {}, "Every trophy"), some ? make("p", {}, make("label", { class: "tick" }, hide, "Hide unattainable")) : null, some ? make("p", { class: "hint" }, "Those you earned stay, as far as it is known which ones you have. Reported by players in the PSNP+ list.") : null, body].filter(Boolean));
  draw();
}
PAGES.game = async (query) => {
  const late = asking(), key = query.get("key"), game = await read("game.json", { key });
  if (late()) return;
  const page = $("#game-one");
  if (game.problem) return void page.replaceChildren(make("p", { class: "problem" }, game.problem));
  const wrong = make("p", { class: "problem", role: "status" }), problem = (text) => { wrong.textContent = text; };
  const facts = [game.year, kindText(game), [game.genre, game.subgenre].filter(Boolean).join(": "), game.view].filter(Boolean).join(" · ");
  const times = [[game.hours, "main story"], [game.hours_extra, "with extras"], [game.hours_all, "100 %"]].filter(([n]) => n != null).map(([n, what]) => `${n} h ${what}`).join(", ");
  const scores = [game.critics == null ? "" : `${game.critics} from critics`, game.users == null ? "" : `${game.users} from players`, game.rating == null ? "" : `${game.rating} of 10 from you`].filter(Boolean).join(", ");
  const copies = game.copies.filter((copy) => copy.owned), other = game.copies.filter((copy) => !copy.owned);
  const line = (copy) => make("li", {}, make("div", {}, make("strong", {}, copy.title), make("small", {}, [copy.platform, copy.place && `from ${copy.place}`, copy.format === "N/A" ? "comes with another edition or collection" : copy.format.toLowerCase(),
    copy.japanese_audio && !copy.languages?.voice ? "Japanese voices" : "", copy.chinese ? "Chinese text or voices" : "", copy.received || !copy.owned ? "" : "not received yet", copy.broken ? "does not work" : ""].filter(Boolean).join(" · ")),
    copyLanguages(copy.languages) ? make("small", {}, copyLanguages(copy.languages)) : null, sizeOf(copy.size) ? make("small", {}, `Size: ${[sizeOf(copy.size), copy.platform === "Steam" ? copy.size.note : ""].filter(Boolean).join(", ")}`) : null, copy.comment ? make("small", {}, copy.comment) : null), make("span", { class: "facts" }, [usd(copy.price), copy.completed_on ? `completed ${copy.completed_on}` : ""].filter(Boolean).join(" · ")));
  const lists = game.lists.length ? make("p", { class: "tick-row" }, "In your lists: ", ...game.lists.map((list) => {
    const box = make("input", { type: "checkbox" });
    box.checked = list.inside;
    box.addEventListener("change", async () => { const answer = await send("in-list", { list: list.key, key: game.key, inside: box.checked }); if (answer.problem) { box.checked = !box.checked; problem(answer.problem); } });
    return make("label", { class: "tick" }, box, list.name);
  })) : null;
  const versions = make("tbody", {}, ...game.entries.map((entry) => make("tr", {}, make("th", { scope: "row" }, PLATFORMS[entry.platform] ?? entry.platform, make("small", {}, entry.title)),
    ...["japan", "pal", "america", "chinese"].map((place) => make("td", {}, place in entry.released ? entry.released[place][0] || "Yes" : "–")), make("td", {}, entry.critics ?? "–"), make("td", {}, entry.trophies || "–"),
    make("td", {}, entry.owned ? make("span", { class: "read" }, "✓") : ""))));
  const played = game.entries.filter((entry) => entry.emulator).map(({ title, platform, emulator: one }) => make("li", {}, make("div", {}, make("strong", {}, `${PLATFORMS[platform] ?? platform}: ${one.name}`), make("small", {}, title), one.note ? make("small", {}, one.note) : null),
    make("span", { class: { Playable: "read", Partly: "tried", "Not playable": "gap" }[one.works] ?? "facts" }, one.works === "No report" ? "No report" : one.status, one.japan && one.japan !== one.status ? `, Japanese copy: ${one.japan}` : one.japan ? ", also the Japanese copy" : "", make("small", {}, `checked ${one.checked}`))));
  const every = make("div", {});
  page.replaceChildren(make("p", {}, make("a", { href: "#", class: "back" }, "← Back")), make("div", { id: "game-head" }, make("div", {}, cover(game), ...(covers ? [make("p", { class: "facts" }, "Covers: libretro and IGDB.com")] : [])), make("div", {},
    make("h2", {}, game.title), game.japanese_title ? make("p", { class: "facts", lang: "ja" }, game.japanese_title) : null, make("p", { class: "facts" }, facts), mark(game),
    game.of ? make("p", {}, "Belongs to ", make("a", { href: gameLink(game.of.key) }, game.of.title)) : null,
    make("p", { class: game.owned ? "have" : "gap" }, game.owned ? (haveText(game) ? `You have it: ${haveText(game)}` : "You have it") : "You don't have it"),
    scores ? make("p", {}, `Scores: ${scores}`) : null, times ? make("p", {}, `Length: ${times}`) : null, game.intent ? make("p", {}, "Eagerness: ", make("span", { title: `${game.intent} of 5` }, stars(game.intent))) : null,
    ...[["Series", "series", game.series_in], ["Franchise", "franchises", game.franchises], ["Developer", "developers", game.developers], ["Publisher", "publishers", game.publishers]].map(([name, kind, some]) => Menu.links(some.length > 1 && kind !== "series" ? `${name}s` : name, kind, some)),
    game.owned ? null : make("p", { class: "tools-row" }, wishButton(game, problem)), lists, wrong)),
  ...(copies.length ? [make("h3", {}, "Your copies"), make("ul", { class: "lines" }, ...copies.map(line))] : []),
  ...(other.length ? [make("h3", {}, "In your sheet, not owned"), make("ul", { class: "lines" }, ...other.map(line))] : []),
  ...(game.extras.length ? Menu.games({ titles: game.extras.map((one) => ({ ...one, part: one.large ? "large" : "small" })), collections: [], extras: [] }, undefined, undefined, true) : []),
  ...(played.length ? [make("h3", {}, "On an emulator"), make("ul", { class: "lines" }, ...played), game.entries.some((entry) => entry.emulator?.name === "RPCS3") ? make("p", { class: "hint" }, "RPCS3's words are from ", make("a", { href: "https://rpcs3.net/compatibility", target: "_blank", rel: "noreferrer" }, "its compatibility list"), ". \"No report\" means that nobody has rated the game.") : ""] : []),
  every,
  ...languageTable(game.entries),
  ...sizeTable(game.entries),
  ...(game.entries.length ? [make("h3", {}, "Versions that came out"), make("div", { class: "scroll" }, make("table", {}, make("thead", {}, make("tr", {}, ...["", "Japan", "PAL", "North America", "Hong Kong, Taiwan, China", "Critics", "Trophies", "Yours"].map((name) => make("th", { scope: "col" }, name)))), versions))] : []), game.developers.length || game.publishers.length ? SOURCES() : "");
  page.querySelector(".back").addEventListener("click", (event) => { event.preventDefault(); history.length > 1 ? history.back() : (location.hash = "#search"); });
  trophyLists(key, every, late);
};
