"use strict";
const Menu = {};
{
  const SIDES = { browse: "Browse", play: "Play", discover: "Discover" }, KEEP = "menu-2";
  const PLATFORM = { playstation: ["PS1", "PS2", "PS3", "PS4", "PS5", "PSP", "PS Vita"], nintendo: ["NES", "SNES", "N64", "GameCube", "Wii", "Wii U", "Switch", "Switch 2", "GB", "GBC", "GBA", "NDS", "N3DS"], sega: ["Dreamcast", "Saturn", "Mega Drive", "Mega CD", "32X", "Master System", "Game Gear", "SG-1000"], xbox: ["Xbox Series", "Xbox One", "Xbox 360", "Xbox"], pc: ["PC"] };
  Menu.groupOf = (platform) => Object.keys(PLATFORM).find((group) => PLATFORM[group].includes(platform)) ?? "";
  const SETS = [["series", {}, "Series"], ["franchises", {}, "Franchises"], ["developers", {}, "Developers"], ["publishers", {}, "Publishers"]];
  const VIEWS = {
    browse: [["shelf", {}, "Titles"], ...SETS],
    play: [["next", {}, "Play next"], ["shelf", { scope: "played" }, "Titles"], ["series", { show: "done" }, "Series"], ["franchises", { show: "done" }, "Franchises"]],
    discover: [["shelf", { scope: "discover" }, "Titles"], ["gaps", {}, "Missing from my series"], ["franchises", { show: "new" }, "New franchises"], ["catalogue", {}, "Everything released"]],
  };
  const TABLETOP = [["tabletop", {}, "My games"], ["tabletop", { view: "series" }, "Series"], ["tabletop", { view: "franchises" }, "Franchises"], ["tabletop", { view: "designers" }, "Designers"], ["tabletop", { view: "publishers" }, "Publishers"], ["tabletop", { view: "wishes" }, "Wishlist"], ["tabletop", { view: "find" }, "Find and add"]];
  const LARGEST = { playstation: "PS3", nintendo: "Switch", sega: "Mega Drive", xbox: "Xbox 360", pc: "PC" };
  const to = ([page, more], group, platform) => (page === "catalogue" ? address(page, { platform: platform || LARGEST[group] }) : address(page, { in: group, ...more, platform }));
  const read = (hash) => { const [page, text] = hash.slice(1).split("?"); return { page, query: new URLSearchParams(text) }; };
  let last = {};
  try { last = JSON.parse(sessionStorage.getItem(KEEP)) ?? {}; } catch { /* the tabs work without it */ }
  Menu.platforms = (select, group, value) => {
    const some = PLATFORM[group] ?? Object.values(PLATFORM).flat();
    fill(select, [["", "All"], ...some.map((one) => [one, PLATFORMS[one] ?? one])], some.includes(value) ? value : "");
    select.parentElement.hidden = some.length < 2;
  };
  Menu.platformsOf = (group) => PLATFORM[group] ?? Object.values(PLATFORM).flat();
  function placeOf(hash) {
    const { page, query } = read(hash), platform = query.get("platform") ?? "", group = page === "catalogue" ? Menu.groupOf(platform) || "playstation" : query.get("in");
    if (page === "tabletop") return { tab: page, side: "", view: query.has("game") ? null : TABLETOP.find(([, more]) => (more.view ?? "") === (query.get("view") ?? "")), platform: "" };
    const isSet = SETS.some(([name]) => name === page);
    if (query.has("one") && group in GROUPS) return { tab: group, side: "browse", view: VIEWS.browse.find(([name]) => name === (page !== "company" ? page : query.get("part") === "publishers" ? "publishers" : "developers")), platform, inside: true };
    if (!(group in GROUPS) || query.has("one")) return isSet || page === "company" ? { tab: "franchises", side: "", view: query.has("one") ? null : SETS.find(([name]) => name === page), platform } : { tab: page === "game" || page === "shelf" ? "" : page || "search" };
    const fits = ([name, more]) => name === page && ["scope", "show"].every((field) => field in more ? query.get(field) === more[field] : field !== "scope" || !["played", "discover"].includes(query.get(field)));
    for (const exact of [true, false]) for (const [side, some] of Object.entries(VIEWS)) {
      const view = some.find((one) => fits(one) && (!exact || Object.keys(one[1]).length || one[0] === "gaps"));
      if (view) return { tab: group, side, view, platform };
    }
    return { tab: group, side: "", view: null, platform };
  }
  function open(tab, side, platform) {
    const before = last[side ? `${tab} ${side}` : tab];
    if (!before) return to(VIEWS[side ?? "browse"][0], tab, platform);
    if (platform === undefined) return before;
    const { page, query } = read(before);
    if (platform) query.set("platform", platform);
    else if (page !== "catalogue") query.delete("platform");
    return `#${page}?${query}`;
  }
  Menu.show = (hash) => {
    const { tab, side, view, platform, inside } = placeOf(hash);
    if (side && !inside) {
      last[tab] = last[`${tab} ${side}`] = hash;
      try { sessionStorage.setItem(KEEP, JSON.stringify(last)); } catch { /* as above */ }
    }
    for (const link of document.querySelectorAll("nav a")) {
      if (link.dataset.tab) link.href = open(link.dataset.tab);
      (link.dataset.tab ?? link.hash.slice(1)) === tab ? link.setAttribute("aria-current", "page") : link.removeAttribute("aria-current");
    }
    const some = side ? VIEWS[side] : tab === "tabletop" ? TABLETOP : view ? SETS : [];
    $("#menu").hidden = !some.length;
    $("#menu-sides").hidden = !side;
    $("#menu-sides").replaceChildren(...(side ? Object.entries(SIDES).map(([name, text]) => make("a", { href: open(tab, name, platform), ...(name === side ? { "aria-current": "true" } : {}) }, text)) : []));
    $("#menu-views").replaceChildren(...some.map((one) => make("a", { href: to(one, side ? tab : "", platform), ...(one === view ? { "aria-current": "page" } : {}) }, one[2])));
  };
}
