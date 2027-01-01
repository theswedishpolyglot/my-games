"use strict";
function cover(game, group = "") {
  const text = () => make("span", { class: "cover" }, game.title);
  if (!covers) return text();
  const image = make("img", { class: "cover", src: "cover?" + new URLSearchParams({ key: game.key, ...(group ? { in: group } : {}) }), alt: "", loading: "lazy", decoding: "async" });
  image.addEventListener("error", () => image.replaceWith(text()));
  return image;
}
const copyText = ([platform, from, edition, included, n]) => [platform + (from ? ` ${from}` : ""), edition, included ? "with another edition" : "", n > 1 ? `${n} copies` : ""].filter(Boolean).join(", ");
const haveText = (game) => [...game.have.map(copyText), ...game.inside.map((edition) => `In your ${edition}`), ...(game.collected ?? []).map((name) => `In a collection you own: ${name}`)].join(" · ");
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
const soldNumber = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString("en", { maximumFractionDigits: n < 1e7 ? 2 : 1 })} million` : count(n));
const soldText = ([n, least]) => `${least ? "at least " : ""}${soldNumber(n)} sold`;
const SOLD = { Announced: "announced", Japan: "Japan only", "Some regions": "only a part is known" };
const estimated = (one) => `estimate${one.by ? ` by ${one.by}` : ""}${one.until ? `, ${one.until}` : ""}`;
function salesTable(game) {
  if (!game.sales?.length) return [];
  const all = game.sales.reduce((best, one) => ((one.all ?? 0) > (best?.all ?? 0) ? one : best), null), whole = all && game.sold && game.sold[0] === all.all;
  const lines = game.sales.filter((one) => one.units || one.owners).map((one) => {
    const regions = one.units ? Object.entries(one.regions).map(([region, n]) => `${{ japan: "Japan", america: "North America", pal: "Europe", other: "elsewhere" }[region]} ${soldNumber(n)}`) : [];
    const more = [one.shared.length ? `Together with ${one.shared.join(", ")}` : "", one.kind !== "Announced" && (regions.length > 1 || one.least) ? regions.join(", ") : "", one.units && one.owners ? `On Steam: ${owners(one.owners)}` : "", one.estimate ? `VGChartz estimated ${soldNumber(one.estimate)}${one.until ? `, ${one.until}` : ""}` : ""].filter(Boolean);
    return make("tr", one.note ? { title: one.note } : {}, make("th", { scope: "row" }, one.platform === "PC" ? "PC" : PLATFORMS[one.platform] ?? one.platform, make("small", {}, one.title)),
      make("td", {}, one.units ? `${one.least ? "at least " : ""}${soldNumber(one.units)}` : owners(one.owners), make("small", {}, one.units ? [one.kind === "Estimate" ? estimated(one) : SOLD[one.kind] ?? one.kind, one.of].filter(Boolean).join(", ") : "rough count of Steam accounts that have it")), make("td", {}, ...more.map((text) => make("small", {}, text))));
  });
  return [make("h3", {}, "Copies sold"), game.sold ? make("p", { title: whole ? all.note : "" }, `All systems together: ${game.sold[1] ? "at least " : ""}${soldNumber(game.sold[0])}${whole && all.all_of ? ` (${all.all_of})` : ""}.`) : null,
    lines.length ? make("div", { class: "scroll" }, make("table", { class: "words" }, make("tbody", {}, ...lines))) : null, make("p", { class: "hint" }, "From Wikipedia, VGChartz, SteamSpy and Alinea Analytics. None of the figures are exact.")].filter(Boolean);
}
const owners = ([low, high]) => (low && high ? `${soldNumber(low)} to ${soldNumber(high)}` : high ? `up to ${soldNumber(high)}` : `${soldNumber(low)} or more`);
const steamText = ([, good, reviews]) => `Steam players: ${good} % positive, ${plural(reviews, "review")}`;
function steamLines(game) {
  const lines = (game.steam_ratings ?? []).map((one) => make("li", {}, make("div", {}, make("strong", {}, `${one.good} % positive`), make("small", {}, one.app ? make("a", { href: `https://store.steampowered.com/app/${one.app}/`, target: "_blank", rel: "noreferrer" }, one.name) : one.name), one.of ? make("small", {}, `The rating is for: ${one.of[0].toLowerCase()}${one.of.slice(1)}`) : null, one.unsure ? make("small", {}, "Found by its name only, so it may be another game") : null),
    make("span", { class: "facts" }, one.label, make("small", {}, one.reviews == null ? "number of reviews not known" : plural(one.reviews, "review")))));
  return lines.length ? [make("h3", {}, "Steam players"), make("ul", { class: "lines" }, ...lines)] : [];
}
const DENSITY = { sheet: "", estimate: "estimate", guess: "estimate, a guess" };
const densityText = (value, source) => `${value.toLocaleString("en")} of 10${DENSITY[source] ? ` (${DENSITY[source]})` : ""}`;
function card(game, { group = "", missing = false, more = null } = {}) {
  const have = haveText(game), lacks = missing && !game.owned && !have;
  return make("li", lacks ? { class: "empty" } : {}, make("a", { href: gameLink(game.key) }, cover(game, group), make("span", { class: "title" }, game.title),
    make("span", { class: "facts" }, [game.year, kindText(game), have ? "" : game.platforms.join(", ")].filter(Boolean).join(" · ")),
    have ? make("span", { class: "facts have" }, have) : game.owned ? make("span", { class: "facts have" }, "You have it") : lacks ? make("span", { class: "gap" }, "Missing") : null, game.size ? make("span", { class: "facts" }, game.size === "none" ? "Size not known" : sizeText(game.size)) : null, game.sold ? make("span", { class: "facts" }, game.sold === "none" ? "Sales not known" : soldText(game.sold)) : null, game.steam ? make("span", { class: "facts" }, game.steam === "none" ? "No rating on Steam" : steamText(game.steam)) : null, game.density ? make("span", { class: "facts" }, game.density === "none" ? "Language density not known" : `Language density ${densityText(...game.density)}`) : null, mark(game)), more);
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
  const facts = [game.year, kindText(game), [game.genre, game.subgenre].filter(Boolean).join(": "), game.hours == null ? "" : `${game.hours} h`, game.size ? sizeText(game.size) : "", game.sold ? soldText(game.sold) : "", game.platforms.join(", ")];
  const row = make("li", { class: "find" }, make("a", { class: "poster", href: gameLink(game.key), tabindex: "-1", "aria-hidden": "true" }, cover(game, group)), make("div", {},
    make("a", { class: "title", href: gameLink(game.key) }, game.title), make("p", { class: "facts" }, facts.filter(Boolean).join(" · ")),
    make("p", { class: "facts" }, game.critics == null ? "No score from critics" : make("span", { class: "score" }, `★ ${game.critics}`), game.critics == null ? "" : " from critics", game.users == null ? "" : `, ${game.users} from players`, game.steam ? ` · ${steamText(game.steam)}` : ""),
    haveText(game) ? make("p", { class: "facts have" }, `${game.owned ? "You have it: " : ""}${haveText(game)}`) : game.owned ? make("p", { class: "facts have" }, "You have it on another platform") : null, mark(game),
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
async function trophyLists(key, place, late, changed) {
  const answer = await read("trophy-lists.json", { key });
  if (late() || !answer?.lists?.length) return;
  const amount = (n) => `${count(n)} ${n === 1 ? "trophy" : "trophies"}`, wrong = make("p", { class: "problem", role: "status" });
  const lost = (one) => one.gone && !one.got, online = (one) => "online" in one.types && !one.got, some = (which) => answer.lists.some((list) => list.groups.some((group) => group.trophies.some(which)));
  const tick = (words, title = "") => { const box = make("input", { type: "checkbox" }); return [box, make("label", { class: "tick", title }, box, words)]; };
  const [hide, hiding] = tick("Hide unattainable"), [off, offing] = tick("Hide online"), [easy, easing] = tick("Most common first"), [fix, fixing] = tick("Correct the types"), type = make("select", {}), body = make("div", {}), opened = new Set();
  fill(type, typeOptions);
  let fresh = [];
  for (const list of answer.lists) list.mine = new Set(list.goals);
  const pick = async (list, trophies, want) => {
    const said = await send("goals", { key, list: list.ids[0], trophies, want });
    wrong.textContent = said.problem ?? "";
    if (said.problem) return;
    for (const one of trophies) want ? list.mine.add(one) : list.mine.delete(one);
    for (const one of fresh) one();
    changed?.();
  };
  const facts = (one) => [one.got ? "Earned" : { sure: "Unattainable", probably: "Probably unattainable" }[one.gone], one.hidden ? "Hidden" : "", typeText(one.types), one.share == null ? "" : `${one.share} % of players have it`].filter(Boolean).join(" · ");
  const line = (list, one) => {
    const words = make("small", {}, facts(one)), about = make("div", {}, make("span", { class: "title" }, make("span", { class: `cup g${one.grade}`, title: GRADES[one.grade] }), one.name), make("small", {}, one.detail), words);
    if (fix.checked) {
      const boxes = make("div", { class: "tick-row" }), say = async (types) => { const said = await send("trophy-types", { key, list: list.ids[0], trophy: one.id, types }); wrong.textContent = said.problem ?? ""; if (!said.problem) { one.types = said.types; one.corrected = types != null; } words.textContent = facts(one); show(); };
      const show = () => { boxes.replaceChildren(...typeBoxes(Object.keys(one.types)), one.corrected ? button("Back to the guess", () => say(null)) : ""); };
      boxes.addEventListener("change", () => say([...boxes.querySelectorAll("input:checked")].map((box) => box.value)));
      show();
      about.append(boxes);
      return make("li", {}, about);
    }
    const press = button("", () => pick(list, [one.id], !list.mine.has(one.id))), show = () => { const mine = list.mine.has(one.id); press.textContent = mine ? "On my list" : "Add to my list"; press.setAttribute("aria-pressed", mine); press.setAttribute("aria-label", `${one.name}: ${press.textContent.toLowerCase()}`); };
    fresh.push(show);
    show();
    return make("li", {}, about, make("span", { class: "tools" }, press));
  };
  const cups = (all) => make("span", { class: "cups" }, ...GRADES.map((name, grade) => { const n = all.filter((one) => one.grade === grade).length; return n ? make("span", { class: `cup g${grade}`, title: `${n} ${name.toLowerCase()}` }, count(n)) : null; }));
  const every = (list) => list.groups.flatMap((group) => group.trophies);
  const reports = (list) => { const n = every(list).filter(lost).length; return list.state === "unclear" ? "Whether any can no longer be earned is not known." : n ? `${amount(n)} can no longer be earned. ${list.note.replace(/([^.!?)])$/, "$1.")}` : list.state === "none" ? "None were reported as unattainable." : ""; };
  const presses = (list) => {
    const row = make("p", { class: "tools-row" }), able = every(list).filter((one) => !lost(one)), story = able.filter((one) => "story" in one.types);
    const show = () => {
      const left = (all) => all.filter((one) => !list.mine.has(one.id)).map((one) => one.id), add = (words, all) => (left(all).length ? button(words, () => pick(list, left(all), true)) : null), mine = every(list).filter((one) => list.mine.has(one.id)).map((one) => one.id);
      row.replaceChildren(...[add(`Add the story trophies (${count(story.length)})`, story), type.value === "story" ? null : add(`Add all${type.value || hide.checked || off.checked ? " shown here" : ""} (${count(able.length)})`, able), mine.length ? button(`Take ${mine.length === every(list).length ? "all" : count(mine.length)} off`, () => pick(list, mine, false)) : null].filter(Boolean));
    };
    fresh.push(show);
    show();
    return row;
  };
  const inside = (list) => [make("p", { class: "hint" }, reports(list)), ...(list.groups.length ? [fix.checked ? null : presses(list), ...list.groups.flatMap(({ name, base, trophies }) => [list.several ? make("h4", {}, base ? "The game itself" : `DLC: ${name}`, ` (${trophies.length})`) : null, make("ul", { class: "lines" }, ...trophies.map((one) => line(list, one)))])] : [make("p", { class: "facts" }, list.none ? "None of its trophies pass the filters." : "Only the number of trophies is known yet, not which ones.")]),
    make("p", { class: "hint" }, `Trophy list ${list.ids.join(", ")}`)].filter(Boolean);
  const countries = answer.lists.length > 1 && new Set(answer.lists.map((list) => list.platforms.join())).size < answer.lists.length;
  const kept = (one) => !(hide.checked && lost(one)) && !(off.checked && online(one)) && ofType(one, type.value);
  const shown = () => answer.lists.map((list) => {
    const groups = list.groups.map((group) => ({ ...group, trophies: group.trophies.filter(kept).sort((a, b) => (easy.checked ? (b.share ?? -1) - (a.share ?? -1) : 0)) })).filter((group) => group.trophies.length);
    return { ...list, groups, several: list.groups.length > 1, none: list.groups.length > 0, away: every(list).filter((one) => !kept(one)).length };
  });
  const draw = () => { fresh = []; body.replaceChildren(make("ol", { class: "games" }, ...shown().map((list, n) => {
    const all = every(list), dlc = list.groups.filter((group) => !group.base).reduce((sum, group) => sum + group.trophies.length, 0), needs = all.filter(online).length;
    const words = [list.platforms.map((one) => PLATFORMS[one] ?? one).join(", "), amount(list.total - list.away), dlc && dlc < all.length ? `${count(dlc)} of them from DLC` : "", list.away ? `${count(list.away)} left out` : "", all.some(lost) ? `${count(all.filter(lost).length)} unattainable` : "", needs ? `${count(needs)} online` : "", WRITTEN[list.language] ?? ""].filter(Boolean).join(" · ");
    const item = make("details", {}, make("summary", {}, make("span", { class: "title" }, list.title), cups(all), make("span", { class: "facts" }, words)));
    const fillIn = () => { if (item.open && item.children.length === 1) item.append(make("div", { class: "more" }, ...inside(list))); };
    item.addEventListener("toggle", () => { item.open ? opened.add(n) : opened.delete(n); fillIn(); });
    if (opened.has(n)) { item.open = true; fillIn(); }
    return make("li", {}, item);
  })), countries ? make("p", { class: "hint" }, "A game can have several trophy lists on one platform, mostly for different countries.") : ""); };
  for (const one of [hide, off, easy, fix, type]) one.addEventListener("change", draw);
  const named = some(() => true);
  place.replaceChildren(...[make("h3", {}, "Every trophy"), named ? make("div", { class: "tick-row" }, make("label", { class: "tick" }, "Type ", type), some(lost) ? hiding : null, some(online) ? offing : null, some((one) => one.share != null) ? easing : null, fixing) : null,
    named ? make("p", { class: "hint" }, "The types are guessed from the names and descriptions. What you correct is kept.", some(lost) ? " Unattainable ones were reported by players in the PSNP+ list." : "", some(lost) || some(online) ? " What you earned stays when you hide them, as far as that is known." : "") : null, wrong, body].filter(Boolean));
  draw();
  return { again: (goals) => { for (const list of answer.lists) list.mine = new Set(goals.filter((one) => list.ids.includes(one.list)).map((one) => one.id)); for (const one of fresh) one(); } };
}
function exclusive(game) {
  const words = Object.entries(game.exclusive ?? {}).map(([group, how]) => ({ only: `Only on ${GROUPS[group]}`, pc: `Only on ${GROUPS[group]} and PC`, perhaps: `Probably only on ${GROUPS[group]}` })[how]).filter(Boolean);
  const notes = [...new Set(game.entries.map((entry) => entry.exclusive_note).filter(Boolean))], name = (one) => PLACES_ON[one] ?? PLATFORMS[one] ?? one, only = Object.entries(game.only_as ?? {}).map(([one, what]) => `${name(one)}: ${what}`);
  const known = game.on?.length > 1 || game.checked?.[0], on = known ? `Came out on: ${game.on.map((one) => (one === "PC" ? "PC" : name(one))).join(", ")}.${game.checked[0] === 2 ? "" : " There may be more."}` : "";
  return [words.length ? make("p", {}, make("strong", {}, words.join(", "))) : null, on ? make("p", {}, on) : null, only.length ? make("details", {}, make("summary", {}, "On some only as another version"), make("ul", {}, ...only.map((line) => make("li", {}, line)))) : null, ...notes.map((note) => make("p", { class: "hint" }, note))].filter(Boolean);
}
const PLACES_ON = { Mobile: "phones and tablets", Arcade: "arcade", Browser: "web browser", Streaming: "streaming", "Other computers": "older computers" };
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
    copyLanguages(copy.languages) ? make("small", {}, copyLanguages(copy.languages)) : null, sizeOf(copy.size) ? make("small", {}, `Size: ${[sizeOf(copy.size), copy.platform === "Steam" ? copy.size.note : ""].filter(Boolean).join(", ")}`) : null, copy.density ? make("small", {}, `Language density: ${densityText(copy.density.value, copy.density.from)}${copy.density.note ? `. ${copy.density.note}` : ""}`) : null, copy.comment ? make("small", {}, copy.comment) : null), make("span", { class: "facts" }, [usd(copy.price), copy.completed_on ? `completed ${copy.completed_on}` : ""].filter(Boolean).join(" · ")));
  const lists = game.lists.length ? make("p", { class: "tick-row" }, "In your lists: ", ...game.lists.map((list) => {
    const box = make("input", { type: "checkbox" });
    box.checked = list.inside;
    box.addEventListener("change", async () => { const answer = await send("in-list", { list: list.key, key: game.key, inside: box.checked }); if (answer.problem) { box.checked = !box.checked; problem(answer.problem); } });
    return make("label", { class: "tick" }, box, list.name);
  })) : null;
  const versions = make("tbody", {}, ...game.entries.map((entry) => make("tr", {}, make("th", { scope: "row" }, PLATFORMS[entry.platform] ?? entry.platform, make("small", {}, entry.title)),
    ...["japan", "pal", "america", "chinese"].map((place) => make("td", {}, place in entry.released ? entry.released[place][0] || "Yes" : "–", entry.cards?.[place] ? make("small", {}, entry.cards[place]) : null)), make("td", {}, entry.critics ?? "–", entry.critics != null && /score is from the (.+?) version/.test(entry.check) ? make("small", {}, `the score of the ${entry.check.match(/score is from the (.+?) version/)[1]} version`) : null), make("td", {}, entry.trophies || "–"),
    make("td", {}, entry.owned ? make("span", { class: "read" }, "✓") : ""))));
  const played = game.entries.filter((entry) => entry.emulator).map(({ title, platform, emulator: one }) => make("li", {}, make("div", {}, make("strong", {}, `${PLATFORMS[platform] ?? platform}: ${one.name}`), make("small", {}, title), one.note ? make("small", {}, one.note) : null),
    make("span", { class: { Playable: "read", Partly: "tried", "Not playable": "gap" }[one.works] ?? "facts" }, one.works === "No report" || one.status === "In-Game" && one.name === "ares" ? one.works : one.status, one.japan && one.japan !== one.status ? `, Japanese copy: ${one.japan}` : one.japan ? ", also the Japanese copy" : "", make("small", {}, `checked ${one.checked}`))));
  const HOSTS = { Steam: "steampowered.com", GOG: "gog.com", Epic: "epicgames.com", "Microsoft Store": "microsoft.com", "itch.io": "itch.io", "ZOOM Platform": "zoom-platform.com" };
  const launcher = (name, links) => { const href = links.find((link) => HOSTS[name] && new URL(link).hostname.endsWith(HOSTS[name])); return href ? make("a", { href, target: "_blank", rel: "noreferrer" }, name) : name; };
  const launchers = game.entries.filter((entry) => entry.launchers).map(({ title, launchers: one }) => { const newer = one.as === "Remake or successor", names = one.names.flatMap((name, n) => [n ? ", " : "", launcher(name, one.links)]);
    return make("li", {}, make("div", {}, make("strong", {}, ...(newer ? ["Not sold any more"] : names.length ? names : [one.status || "No store found"])), make("small", {}, title), newer ? make("small", {}, `A newer version is: ${one.within}, on `, ...names) : one.within ? make("small", {}, `Sold as ${one.within}`) : null, one.note && !newer ? make("small", {}, one.note) : null),
      make("span", { class: "facts" }, one.status === "Free" ? "Free" : "", one.checked ? make("small", {}, `checked ${one.checked}`) : null)); });
  const rough = game.entries.filter((entry) => entry.rough).map(({ title, platform, rough: one }) => make("li", {}, make("div", {}, make("strong", {}, `${one.consoles ? `Of all Sega games (${one.consoles})` : PLATFORMS[platform] ?? platform}: about place ${count(one.place)}`), make("small", {}, title), one.lists.length ? make("small", {}, `Lists of the best: ${one.lists.join("; ")}`) : null, one.reviews ? make("small", {}, plural(one.reviews, "review")) : null),
    make("span", { class: "facts" }, { Strong: "rests on much", Fair: "rests on some", Thin: "rests on little" }[one.evidence] ?? "")));
  const every = make("div", {}), mine = make("div", {});
  page.replaceChildren(make("p", {}, make("a", { href: "#", class: "back" }, "← Back")), make("div", { id: "game-head" }, make("div", {}, cover(game), ...(covers ? [make("p", { class: "facts" }, "Covers: libretro and IGDB.com")] : [])), make("div", {},
    make("h2", {}, game.title), game.japanese_title ? make("p", { class: "facts", lang: "ja" }, game.japanese_title) : null, make("p", { class: "facts" }, facts), mark(game),
    game.of ? make("p", {}, "Belongs to ", make("a", { href: gameLink(game.of.key) }, game.of.title)) : null,
    ...exclusive(game),
    make("p", { class: game.owned || haveText(game) ? "have" : "gap" }, game.owned ? (haveText(game) ? `You have it: ${haveText(game)}` : "You have it") : haveText(game) || "You don't have it"),
    scores ? make("p", {}, `Scores: ${scores}`) : null, times ? make("p", {}, `Length: ${times}`) : null, game.intent ? make("p", {}, "Eagerness: ", make("span", { title: `${game.intent} of 5` }, stars(game.intent))) : null,
    ...[["Series", "series", game.series_in], ["Franchise", "franchises", game.franchises], ["Developer", "developers", game.developers], ["Publisher", "publishers", game.publishers]].map(([name, kind, some]) => Menu.links(some.length > 1 && kind !== "series" ? `${name}s` : name, kind, some)),
    game.owned ? null : make("p", { class: "tools-row" }, wishButton(game, problem)), lists, wrong)),
  ...(copies.length ? [make("h3", {}, "Your copies"), make("ul", { class: "lines" }, ...copies.map(line))] : []),
  ...(other.length ? [make("h3", {}, "In your sheet, not owned"), make("ul", { class: "lines" }, ...other.map(line))] : []),
  ...(game.extras.length ? Menu.games({ titles: game.extras.map((one) => ({ ...one, part: one.large ? "large" : "small" })), collections: [], extras: [] }, undefined, undefined, true) : []),
  ...(launchers.length ? [make("h3", {}, "Where to get it on PC"), make("ul", { class: "lines" }, ...launchers)] : []),
  ...(rough.length ? [make("h3", {}, "Rough ranking"), make("ul", { class: "lines" }, ...rough), make("p", { class: "hint" }, game.type === "expansion" ? "Worked out from single reviews and what players think of it. It is not a critics' score." : "Worked out from old reviews, published lists of the best and how many people played it. It is not a critics' score.")] : []),
  ...(played.length ? [make("h3", {}, "On an emulator"), make("ul", { class: "lines" }, ...played), ...[["RPCS3", "https://rpcs3.net/compatibility"], ["PPSSPP", "https://report.ppsspp.org/games"], ["Ryujinx", ""], ["xemu", "https://xemu.app/"], ["Xenia Canary", "https://github.com/xenia-canary/game-compatibility"], ["Dolphin", "https://dolphin-emu.org/compat/"], ["Cemu", "https://compat.cemu.info/"], ["ares", "https://ares-emu.net/compatibility"], ["Project64", ""]].filter(([name]) => game.entries.some((entry) => entry.emulator?.name === name)).map(([name, href]) => make("p", { class: "hint" }, `${name}${name.endsWith("s") ? "'" : "'s"} words are from `, href ? make("a", { href, target: "_blank", rel: "noreferrer" }, "its compatibility list") : "its compatibility list (most games were tried in 2020 to 2022)", ". \"No report\" means that nobody has rated the game."))] : []),
  mine,
  every,
  ...languageTable(game.entries),
  ...sizeTable(game.entries),
  ...steamLines(game),
  ...salesTable(game),
  ...(game.entries.length ? [make("h3", {}, "Versions that came out"), make("div", { class: "scroll" }, make("table", {}, make("thead", {}, make("tr", {}, ...["", "Japan", "PAL", "North America", "Hong Kong, Taiwan, China", "Critics", "Trophies", "Yours"].map((name) => make("th", { scope: "col" }, name)))), versions))] : []), game.developers.length || game.publishers.length ? SOURCES() : "");
  page.querySelector(".back").addEventListener("click", (event) => { event.preventDefault(); history.length > 1 ? history.back() : (location.hash = "#search"); });
  let every_one;
  const follow = async () => { const now = await read("goals.json", { key }); every_one?.again((now?.games?.[0]?.trophies ?? []).filter((one) => one.list)); };
  MyList.show(key, mine, late, follow);
  every_one = await trophyLists(key, every, late, () => MyList.show(key, mine, late, follow));
};
