"use strict";
const Menu = {};
{
  const SIDES = { browse: "Browse", play: "Play", discover: "Discover" }, KEEP = "menu";
  const PLATFORM = { playstation: ["PS1", "PS2", "PS3", "PS4", "PS5", "PSP", "PS Vita"], nintendo: ["GB", "GBC", "GBA", "NDS", "N3DS", "Switch"], pc: ["PC"] };
  Menu.groupOf = (platform) => Object.keys(PLATFORM).find((group) => PLATFORM[group].includes(platform)) ?? "";
  const views = (group) => ({
    browse: [[`#shelf?in=${group}`, "Titles"], [`#franchises?in=${group}`, "Franchises"], ...(group === "pc" ? [] : [[`#platforms?in=${group}`, "Platforms"]])],
    play: [[`#next?in=${group}`, "Play next"], [`#shelf?in=${group}&scope=played`, "Titles"], [`#franchises?in=${group}&show=done`, "Franchises"]],
    discover: [[`#shelf?in=${group}&scope=discover`, "Titles"], [`#gaps?in=${group}`, "Missing from my series"], [`#franchises?in=${group}&show=new`, "New series"], [`#catalogue?platform=${{ playstation: "PS3", nintendo: "Switch", pc: "PC" }[group]}`, "Everything released"]],
  });
  let last = {};
  try { last = JSON.parse(sessionStorage.getItem(KEEP)) ?? {}; } catch { /* the tabs work without it */ }
  function placeOf(hash) {
    const [page, text] = hash.slice(1).split("?"), query = new URLSearchParams(text), group = query.get("in");
    if (page === "catalogue") { const tab = Menu.groupOf(query.get("platform")) || "playstation"; return { tab, side: "discover", view: views(tab).discover.at(-1)[0] }; }
    if (!(group in GROUPS) || query.has("franchise")) return { tab: page === "game" || page === "shelf" ? "" : page || "search" };
    const scope = query.get("scope"), show = query.get("show");
    const view = page === "shelf" && scope && scope !== "mine" ? `#shelf?in=${group}&scope=${scope}` : page === "franchises" && ["new", "done"].includes(show) ? `#franchises?in=${group}&show=${show}` : `#${page}?in=${group}`;
    return { tab: group, side: Object.keys(SIDES).find((side) => views(group)[side].some(([to]) => to === view)), view };
  }
  const open = (tab, side) => last[side ? `${tab} ${side}` : tab] ?? views(tab)[side ?? "browse"][0][0];
  Menu.show = (hash) => {
    const { tab, side, view } = placeOf(hash);
    for (const link of document.querySelectorAll("nav a")) {
      if (link.dataset.tab) link.href = open(link.dataset.tab);
      (link.dataset.tab ?? link.hash.slice(1)) === tab ? link.setAttribute("aria-current", "page") : link.removeAttribute("aria-current");
    }
    $("#menu").hidden = !side;
    if (!side) return;
    Menu.keep(hash);
    $("#menu-sides").replaceChildren(...Object.entries(SIDES).map(([name, text]) => make("a", { href: open(tab, name), ...(name === side ? { "aria-current": "true" } : {}) }, text)));
    $("#menu-views").replaceChildren(...views(tab)[side].map(([to, text]) => make("a", { href: to, ...(to === view ? { "aria-current": "page" } : {}) }, text)));
  };
  Menu.keep = (hash) => {
    const { tab, side } = placeOf(hash);
    if (!side) return;
    last[tab] = last[`${tab} ${side}`] = hash;
    for (const link of document.querySelectorAll(`nav a[data-tab=${tab}]`)) link.href = hash;
    try { sessionStorage.setItem(KEEP, JSON.stringify(last)); } catch { /* as above */ }
  };
}
