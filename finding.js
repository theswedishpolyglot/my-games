"use strict";
const Finding = {};
{
  const STEP = 60, NONE = "–", FIELDS = ["platform", "owned", "status", "genre", "subgenre", "view", "type", "copy", "region", "chinese"];
  const DONE = new Set(["completed", "extra", "all"]);
  const IN = { playstation: ["PS5", "PS4", "PS3", "PS2", "PS1", "PS Vita", "PSP"], nintendo: ["Switch", "N3DS", "NDS", "GBA", "GBC", "GB"], pc: ["PC"] };
  const groupOf = (platform) => Object.keys(IN).find((group) => IN[group].includes(platform)) ?? "";
  Finding.groupOf = groupOf;
  const plain = (text) => (text.replaceAll("&", " and ").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’]/g, "").match(/[\p{L}\p{N}_]+/gu) ?? []).join(" ");
  const EMPTY = { year: null, genre: "", subgenre: "", critics: null, users: null, hours: null, hours_all: null, status: "new", rating: null, intent: null, owned: false, wanted: false, platforms: [], have: [], inside: [], parent: "", said: "", why: [],
    view: "", text: "", suggested: 0, last: "", listed: false, here: [], groups: [], played: [], region: [], chinese: [], copy: [], eager: null, interest: null, in_sheet: null, series: "", of: "", rows: [], formats: {}, dlc: false, mine: false };
  Finding.join = (files) => {
    const all = new Map();
    for (const { rows } of files) for (const row of rows) {
      const there = all.get(row.key);
      if (!there) all.set(row.key, { ...EMPTY, ...row });
      else for (const field of ["region", "chinese", "copy"]) there[field] = [...new Set([...there[field], ...(row[field] ?? [])])];
    }
    return [...all.values()].sort((a, b) => a.n - b.n);
  };
  const BRIEF = ["key", "title", "year", "type", "genre", "subgenre", "critics", "users", "hours", "hours_all", "status", "rating", "intent", "owned", "wanted", "inside", "parent", "said", "why"];
  const inGroup = (row, group) => (group ? row.here.includes(group) : row.owned);
  const brief = Finding.brief = (row, group = "") => ({ ...Object.fromEntries(BRIEF.map((field) => [field, row[field]])), platforms: group ? row.platforms.filter((one) => groupOf(one) === group) : row.platforms,
    have: group ? row.have.filter(([one]) => groupOf(one) === group) : row.have, here: inGroup(row, group) });
  const refused = Finding.refused = (row) => row.said === "no" || row.interest === 1;
  const number = (text) => (text && Number.isFinite(Number(String(text).replace(",", "."))) ? Number(String(text).replace(",", ".")) : null);
  function inScope(row, scope, show, group) {
    if (scope === "played") return row.status !== "new" && (!group || row.played.includes(group));
    if (scope === "mine") return inGroup(row, group);
    if (show === "no") return refused(row);
    if (show === "want") return row.said === "want" || (row.wanted && !row.owned);
    if (row.type === "software" || (!["all", "positive", "unsure"].includes(show) && refused(row))) return false;
    if (show === "positive" || show === "unsure") return row.interest === { positive: 3, unsure: 0 }[show];
    if (show === "all") return true;
    if (show === "elsewhere") return row.owned && !inGroup(row, group);
    return !row.owned && (show !== "new" || !row.listed) && (show !== "listed" || row.listed);
  }
  const by = (field, way) => (a, b) => (a[field] == null) - (b[field] == null) || way * ((a[field] ?? 0) - (b[field] ?? 0));
  const ORDERS = { title: () => 0, critics: by("critics", -1), users: by("users", -1), year: by("year", -1), old: by("year", 1), short: by("hours", 1), long: by("hours", -1), short_all: by("hours_all", 1), intent: by("intent", -1), rating: by("rating", -1),
    suggested: (a, b) => b.suggested - a.suggested, last: (a, b) => !a.last - !b.last || (a.last < b.last) - (a.last > b.last) };
  Finding.find = (rows, wanted) => {
    const group = wanted.in ?? "", scope = wanted.scope ?? "mine", words = plain(wanted.q ?? "").split(" ").filter(Boolean), chosen = FIELDS.filter((field) => wanted[field]);
    const limits = [["hours", "hours", true], ["critics", "critics", false], ["from", "year", false], ["until", "year", true]].map(([name, field, most]) => [number(wanted[name]), field, most]).filter(([limit]) => limit != null);
    const found = [], counts = Object.fromEntries(FIELDS.map((field) => [field, new Map()]));
    for (const row of rows) {
      if (group && !row.groups.includes(group)) continue;
      if (!inScope(row, scope, wanted.show ?? "", group) || !words.every((word) => row.text.includes(word))) continue;
      if (limits.some(([limit, field, most]) => row[field] == null || (most ? row[field] > limit : row[field] < limit))) continue;
      const here = (platforms) => (group ? platforms.filter((one) => groupOf(one) === group) : platforms);
      const values = { platform: here(row.platforms), owned: [inGroup(row, group) ? "yes" : "no"], status: DONE.has(row.status) ? [row.status, "done"] : [row.status], genre: [row.genre || NONE], subgenre: [row.subgenre || NONE], view: [row.view || NONE],
        type: ["game", "collection"].includes(row.type) ? [row.type, "main"] : [row.type], copy: row.copy, region: row.region, chinese: row.chinese };
      if (scope === "mine" && !wanted.platform) { const mine = [...new Set(here(row.have.map(([platform]) => platform)))]; if (mine.length) values.platform = mine; }
      const off = chosen.filter((field) => !values[field].includes(wanted[field]));
      if (!off.length) found.push(row);
      if (off.length < 2) for (const field of off.length ? off : FIELDS) for (const value of values[field]) counts[field].set(value, (counts[field].get(value) ?? 0) + 1);
    }
    found.sort(ORDERS[wanted.sort] ?? ORDERS[{ discover: "suggested", played: "last" }[scope] ?? "title"]);
    const start = number(wanted.start) ?? 0;
    return { total: found.length, owned: found.filter((row) => inGroup(row, group)).length, done: found.filter((row) => DONE.has(row.status)).length, hours: Math.round(found.reduce((sum, row) => sum + (row.hours ?? 0), 0)),
      games: found.slice(start, start + STEP).map((row) => brief(row, group)), choices: Object.fromEntries(FIELDS.map((field) => [field, [...counts[field]].sort((a, b) => b[1] - a[1])])) };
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
}
