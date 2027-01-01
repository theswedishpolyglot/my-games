"use strict";
const Finding = {};
{
  const STEP = 60, NONE = "–", FIELDS = ["platform", "owned", "status", "genre", "subgenre", "view", "type", "copy", "region", "chinese", "exclusive", "emulator", "launcher", "text", "voice"];
  const DONE = new Set(["completed", "extra", "all"]);
  const IN = { playstation: ["PS5", "PS4", "PS3", "PS2", "PS1", "PS Vita", "PSP"], nintendo: ["Switch 2", "Switch", "Wii U", "Wii", "GameCube", "N64", "SNES", "NES", "N3DS", "NDS", "GBA", "GBC", "GB"], pc: ["PC"],
    sega: ["Dreamcast", "Saturn", "Mega Drive", "Mega CD", "32X", "Master System", "Game Gear", "SG-1000"], xbox: ["Xbox Series", "Xbox One", "Xbox 360", "Xbox"] };
  const isAway = (place) => ["sega", "xbox"].includes(groupOf(place) || place);
  const groupOf = (platform) => Object.keys(IN).find((group) => IN[group].includes(platform)) ?? "";
  Finding.groupOf = groupOf;
  const plain = (text) => (text.replaceAll("&", " and ").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’]/g, "").match(/[\p{L}\p{N}_]+/gu) ?? []).join(" ");
  const FAMILY = { ...IN, nintendo: [...IN.nintendo, "Virtual Boy"] };
  const level = (row, place) => ((FAMILY[place] ?? [place]).some((one) => row.on.includes(one)) ? 3 : 2 - row.checked[Number(place === "PC" || place === "pc")]);
  const EMPTY = { year: null, genre: "", subgenre: "", critics: null, users: null, hours: null, hours_all: null, status: "new", rating: null, intent: null, owned: false, wanted: false, platforms: [], have: [], inside: [], parent: "", said: "", why: [],
    view: "", text: "", suggested: 0, last: "", listed: false, here: [], groups: [], played: [], region: [], chinese: [], copy: [], emulators: {}, languages: {}, spoken: {}, sizes: {}, sold: {}, launchers: {}, steam: null, density: {}, eager: null, interest: null, in_sheet: null, series: "", of: "", rows: [], formats: {}, large: "", collected: [], exclusive: {}, on: [], checked: [0, 0], dlc: false, mine: false };
  Finding.join = (files) => {
    const all = new Map();
    for (const { rows } of files) for (const row of rows) {
      const there = all.get(row.key);
      if (!there) all.set(row.key, { ...EMPTY, ...row });
      else for (const field of ["region", "chinese", "copy"]) there[field] = [...new Set([...there[field], ...(row[field] ?? [])])];
    }
    return [...all.values()].sort((a, b) => a.n - b.n);
  };
  const BRIEF = ["key", "title", "year", "type", "genre", "subgenre", "critics", "users", "hours", "hours_all", "status", "rating", "intent", "owned", "wanted", "inside", "large", "parent", "collected", "said", "why"];
  const at = (platform, place) => !place || platform === place || groupOf(platform) === place;
  const inGroup = (row, group) => (group ? row.here.includes(group) : row.owned);
  const brief = Finding.brief = (row, group = "") => ({ ...Object.fromEntries(BRIEF.map((field) => [field, row[field]])), platforms: group ? row.platforms.filter((one) => at(one, group)) : row.platforms,
    have: group && !isAway(group) ? row.have.filter(([one]) => at(one, group)) : row.have, here: inGroup(row, group) });
  const refused = Finding.refused = (row) => row.said === "no" || row.interest === 1;
  const number = (text) => (text && Number.isFinite(Number(String(text).replace(",", "."))) ? Number(String(text).replace(",", ".")) : null);
  function inScope(row, scope, show, group) {
    if (scope === "played") return row.status !== "new" && (!group || isAway(group) || row.played.includes(group));
    if (scope === "mine") return inGroup(row, group);
    if (show === "no") return refused(row);
    if (show === "want") return row.said === "want" || (row.wanted && !row.owned);
    if (row.type === "software" || (!["all", "positive", "unsure"].includes(show) && refused(row))) return false;
    if (show === "positive" || show === "unsure") return row.interest === { positive: 3, unsure: 0 }[show];
    if (show === "all") return true;
    if (show === "elsewhere") return row.owned && (isAway(group) || !inGroup(row, group));
    return !row.owned && !row.collected.length && (show !== "new" || !row.listed) && (show !== "listed" || row.listed);
  }
  const isWhole = (row) => row.type !== "expansion" || Boolean(row.large);
  const by = (field, way) => (a, b) => (a[field] == null) - (b[field] == null) || way * ((a[field] ?? 0) - (b[field] ?? 0));
  const ORDERS = { title: () => 0, critics: by("critics", -1), users: by("users", -1), year: by("year", -1), old: by("year", 1), short: by("hours", 1), long: by("hours", -1), short_all: by("hours_all", 1), intent: by("intent", -1), steam: (a, b) => (b.steam?.[0] ?? -1) - (a.steam?.[0] ?? -1), rating: by("rating", -1),
    suggested: (a, b) => b.suggested - a.suggested, last: (a, b) => !a.last - !b.last || (a.last < b.last) - (a.last > b.last) };
  const spoken = (some, place) => Object.fromEntries(["text", "voice"].map((kind, n) => [kind, [...new Set(Object.entries(some).flatMap(([platform, both]) => (at(platform, place) ? both[n] : [])))]]));
  const sizeOf = (row, place, mine) => Object.entries(row.sizes).filter(([platform]) => at(platform, place)).map(([, both]) => both[Number(mine)]).reduce((best, one) => (one && (!best || one[0] > best[0]) ? one : best), null);
  const densityOf = (row, place) => Object.entries(row.density).filter(([platform]) => at(platform, place)).map(([, one]) => one).reduce((best, one) => { const more = best ? (one[1] === "sheet") - (best[1] === "sheet") || one[0] - best[0] || (one[1] === "estimate") - (best[1] === "estimate") : 1; return more > 0 ? one : best; }, null);
  Finding.find = (rows, wanted) => {
    const group = wanted.in ?? "", scope = wanted.scope ?? "mine", words = plain(wanted.q ?? "").split(" ").filter(Boolean), chosen = FIELDS.filter((field) => wanted[field]);
    const limits = [["hours", "hours", true], ["critics", "critics", false], ["from", "year", false], ["until", "year", true]].map(([name, field, most]) => [number(wanted[name]), field, most]).filter(([limit]) => limit != null);
    const away = isAway(group), place = away && scope !== "discover" ? "" : wanted.platform || group;
    const least = number(wanted.density);
    const found = [], counts = Object.fromEntries(FIELDS.map((field) => [field, new Map()]));
    const [on, off] = ["on", "off"].map((name) => (wanted[name] ?? "").split(",").filter(Boolean)), most = { probably: 1, unknown: 2 }[wanted.sure] ?? 0, unsure = [0, 0];
    for (const row of rows) {
      if (group && !row.groups.includes(group)) continue;
      if (!inScope(row, scope, wanted.show ?? "", group) || !words.every((word) => row.text.includes(word))) continue;
      if (limits.some(([limit, field, most]) => row[field] == null || (most ? row[field] > limit : row[field] < limit))) continue;
      if (!on.every((one) => level(row, one) === 3)) continue;
      if (least != null && !(densityOf(row, place)?.[0] >= least)) continue;
      const missing = Math.max(0, ...off.map((one) => level(row, one)));
      if (missing === 3) continue;
      const here = (platforms) => (group ? platforms.filter((one) => groupOf(one) === group) : platforms);
      const values = { platform: here(row.platforms), owned: [inGroup(row, group) ? "yes" : "no"], status: DONE.has(row.status) ? [row.status, "done"] : [row.status], genre: [row.genre || NONE], subgenre: [row.subgenre || NONE], view: [row.view || NONE],
        type: isWhole(row) && row.type !== "software" ? [row.type, "main"] : [row.type], copy: row.copy, region: row.region, chinese: row.chinese,
        emulator: [...new Set(Object.entries(row.emulators).flatMap(([platform, some]) => (at(platform, place) ? some : [])))], exclusive: group ? [row.exclusive[group] || "unknown"] : [], launcher: group === "pc" ? row.launchers[scope === "mine" ? "own" : "all"] ?? [] : [], ...spoken(row[scope === "discover" ? "languages" : "spoken"], place) };
      if (scope === "mine" && !wanted.platform && !away) { const mine = [...new Set(here(row.have.map(([platform]) => platform)))]; if (mine.length) values.platform = mine; }
      const wrong = chosen.filter((field) => !values[field].includes(wanted[field]));
      if (missing > most) { unsure[missing - 1] += Number(!wrong.length); continue; }
      if (!wrong.length) found.push(row);
      if (wrong.length < 2) for (const field of wrong.length ? wrong : FIELDS) for (const value of values[field]) counts[field].set(value, (counts[field].get(value) ?? 0) + 1);
    }
    const size = (row) => sizeOf(row, place, scope !== "discover" && row.owned);
    const sold = (row) => row.sold[wanted.platform || ""] ?? null;
    if (wanted.sort === "large" || wanted.sort === "small") {
      const way = wanted.sort === "large" ? -1 : 1, all = new Map(found.map((row) => [row, size(row)?.[0]]));
      found.sort((a, b) => (all.get(a) == null) - (all.get(b) == null) || way * ((all.get(a) ?? 0) - (all.get(b) ?? 0)));
    } else if (wanted.sort === "dense" || wanted.sort === "light") {
      const way = wanted.sort === "dense" ? -1 : 1, all = new Map(found.map((row) => [row, densityOf(row, place)?.[0]]));
      found.sort((a, b) => (all.get(a) == null) - (all.get(b) == null) || way * ((all.get(a) ?? 0) - (all.get(b) ?? 0)));
    } else if (wanted.sort === "sold") found.sort((a, b) => (sold(b)?.[0] ?? 0) - (sold(a)?.[0] ?? 0));
    else found.sort(ORDERS[wanted.sort] ?? ORDERS[{ discover: "suggested", played: "last" }[scope] ?? "title"]);
    const start = number(wanted.start) ?? 0;
    return { total: found.length, owned: found.filter((row) => inGroup(row, group)).length, done: found.filter((row) => DONE.has(row.status)).length, hours: Math.round(found.reduce((sum, row) => sum + (row.hours ?? 0), 0)),
      games: found.slice(start, start + STEP).map((row) => ({ ...brief(row, group), size: size(row), sold: sold(row), steam: row.steam, density: densityOf(row, place) })), choices: Object.fromEntries(FIELDS.map((field) => [field, [...counts[field]].sort((a, b) => b[1] - a[1])])), unsure };
  };
  const asked = (row, question, group) => ({ ...brief(row, group), answer: row[question], in_sheet: row.in_sheet, series: row.series, of: row.of, rows: row.rows });
  const inSeries = (a, b) => a.o - b.o;
  Finding.owned = (rows, group) => ({ games: rows.filter((row) => inGroup(row, group)).sort(inSeries).map((row) => asked(row, "eager", group)) });
  Finding.others = (rows, { platform = "", whose = "", format = "", kind = "", show = "", sort = "" }) => {
    const group = groupOf(platform), some = rows.filter((row) => platform in row.formats && !row.owned && row.type !== "software" && (!kind || (kind === "expansion") === (row.type === "expansion")) && (!format || row.formats[platform].includes(format))
      && ({ "": row.dlc || row.mine, dlc: row.dlc, series: row.mine }[whose] ?? true));
    const found = some.filter((row) => show === "all" || (show === "" ? row.interest == null : String(row.interest) === show)).sort(sort === "suggested" ? ORDERS.suggested : inSeries);
    return { total: some.length, answered: some.filter((row) => row.interest != null).length, left: found.length, games: found.slice(0, 200).map((row) => asked(row, "interest", group)) };
  };
  Finding.wishes = (rows) => ({ games: rows.filter((row) => !row.owned && (row.wanted || row.said === "want")).map((row) => ({ ...brief(row), from: row.said === "want" ? "page" : "sheet" })) });
  const isMissing = (row) => (row.type === "game" || row.type === "expansion") && !row.owned && !row.collected.length, sum = (some, value) => some.reduce((all, one) => all + (value(one) || 0), 0), round = (n) => { const low = Math.floor(n); return n - low === 0.5 ? low + low % 2 : Math.round(n); };
  const byPlace = (rows) => new Map(rows.map((row) => [row.n ?? 0, row]));
  const some = (places, there) => places.map((n) => there.get(n)).filter(Boolean);
  function total(key, name, games, place) {
    const here = games.filter((row) => !place || row.platforms.some((one) => at(one, place))), main = here.filter(isWhole), have = main.filter((row) => inGroup(row, place)), extras = here.filter((row) => !isWhole(row));
    if (main.length < 2 && !have.length) return null;
    const scores = main.map((row) => row.critics).filter((n) => n != null);
    const face = (have.length ? have : main).reduce((best, row) => { const more = (row.critics ?? 0) - (best.critics ?? 0) || (best.year ?? 9999) - (row.year ?? 9999); return more > 0 ? row : best; });
    return { key, name, face: brief(face, place), games: main.length, have: have.length, missing: main.filter(isMissing).length, played: main.filter((row) => row.status === "played").length, done: main.filter((row) => DONE.has(row.status)).length,
      expansions: extras.filter((row) => inGroup(row, place)).length, lacking: extras.filter(isMissing).length, hours: round(sum(have, (row) => row.hours)), left: round(sum(have, (row) => (DONE.has(row.status) ? 0 : row.hours))),
      critics: scores.length ? round(sum(scores, (n) => n) / scores.length) : null, scored: scores.length, text: plain([name, ...main.map((row) => row.title)].join(" ")) };
  }
  Finding.cards = (sets, rows, { kind, place = "", show = "" }) => {
    const there = byPlace(rows), all = sets[kind].filter(([, , known]) => show !== "new" || !known).map(([key, name, , places]) => total(key, name, some(places, there), place)).filter(Boolean);
    if (show !== "new") return { cards: all.filter((card) => (card.have || card.done || card.played) && card.games > 1) };
    const worth = (card) => (card.critics * card.scored + 180) / (card.scored + 3);
    return { cards: all.filter((card) => card.games > 2 && card.scored > 1).sort((a, b) => worth(b) - worth(a)) };
  };
  Finding.gaps = (sets, rows, { kind = "series", place = "" }) => {
    const there = byPlace(rows), found = [];
    for (const [key, name, , places] of sets[kind]) {
      const games = some(places, there).filter((row) => isWhole(row) && ["game", "expansion"].includes(row.type) && (!place || row.platforms.some((one) => at(one, place)))), have = games.filter((row) => row.owned), missing = games.filter((row) => isMissing(row) && !refused(row));
      if (have.length && missing.length) found.push({ key, name, have: have.length, done: have.filter((row) => DONE.has(row.status)).length, games: missing.map((row) => brief(row, place)) });
    }
    const part = (one) => one.games.length / (one.games.length + one.have);
    return { sets: found.sort((a, b) => part(a) - part(b) || b.have - a.have) };
  };
  Finding.company = (sets, rows, key) => {
    const there = byPlace(rows), found = {};
    for (const kind of ["developers", "publishers"]) {
      const one = sets[kind].find(([at]) => at === key);
      if (!one) continue;
      const games = some(one[3], there), part = (fits) => games.filter(fits).map((row) => ({ ...brief(row), missing: isMissing(row), corrected: "", part: "main" }));
      found.name ??= one[1];
      found[kind] = { ...total(key, one[1], games, ""), titles: part((row) => isWhole(row) && ["game", "expansion"].includes(row.type)), collections: part((row) => row.type === "collection"), extras: part((row) => !isWhole(row)) };
    }
    return found.name ? { key, ...found } : null;
  };
}
