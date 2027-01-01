"use strict";
{
  const filters = $("#shelf-filters"), CHOICES = ["platform", "status", "owned", "genre", "subgenre", "view", "type", "copy", "region", "chinese", "exclusive", "emulator", "launcher", "text", "voice"], PLAIN = ["q", "show", "density", "critics", "hours", "from", "until", "sort"];
  const REGION = { japan: "Japan", pal: "Europe and PAL", america: "North America", chinese: "Hong Kong, Taiwan, China" };
  const NAMES = { emulator: { Playable: "Playable", Partly: "Partly", "Not playable": "Not playable", "No report": "Nobody has rated it" }, region: REGION, chinese: { text: "Chinese text", audio: "Chinese voices" }, status: { new: "Not played", played: "Played, not completed", done: "Completed", completed: "Completed, main story", extra: "Completed, with extras", all: "Completed, 100 %" }, type: { main: "Games and collections", game: "Games", expansion: "Expansions", collection: "Collections", software: "Software" }, owned: { yes: "Yes", no: "No" } };
  const START = { mine: "title", played: "last", discover: "suggested" };
  const HINTS = {
    mine: "", played: "What you completed last comes first. Those without a day come after that.",
    discover: "Suggested for you starts from the critics' score and adds what you like: series, genres and subgenres to which you gave a high eagerness or rating.",
  };
  let group = "", scope = "mine", shown = 0, soon = 0;
  const wanted = () => ({ ...Object.fromEntries(Object.entries(listed()).filter(([, value]) => value)), ...Object.fromEntries([...new FormData(filters)].map(([name, value]) => [name, value.trim()]).filter(([name, value]) => value && !(name === "sort" && value === START[scope]))) });
  const ANY = { playstation: "any PlayStation", nintendo: "any Nintendo", xbox: "any Xbox", sega: "any Sega" }, MORE = ["Mac", "Linux", "Mobile", "Arcade", "Other computers"];
  const SURE = { on: "On", off: "Not on" }, places = { on: [], off: [], sure: "" };
  const placeName = (one) => ANY[one] ?? (one === "PC" ? "PC" : PLATFORMS[one] ?? PLACES_ON[one] ?? one);
  const options = () => [["", "Choose…"], ...["PC", ...Object.keys(ANY), ...["playstation", "nintendo", "xbox", "sega"].flatMap((group) => Menu.platformsOf(group)), ...MORE].map((one) => [one, placeName(one)[0].toUpperCase() + placeName(one).slice(1)])];
  const listed = () => ({ on: places.on.join(","), off: places.off.join(","), sure: places.off.length ? places.sure : "" });
  function drawPlaces(unsure = [0, 0]) {
    const chips = ["on", "off"].flatMap((kind) => places[kind].map((one) => button(`${SURE[kind]} ${placeName(one)} ✕`, () => { places[kind] = places[kind].filter((other) => other !== one); look(); }, { "aria-label": `Take away: ${SURE[kind].toLowerCase()} ${placeName(one)}` })));
    $("#shelf-places").replaceChildren(...chips);
    $("#shelf-places").hidden = !chips.length;
    const line = $("#shelf-unsure"), names = places.off.map(placeName).join(" or "), choose = (text, sure) => button(text, () => { places.sure = sure; look(); }), [probably, unknown] = unsure;
    line.hidden = !places.off.length || !(probably || unknown || places.sure);
    line.replaceChildren(...[places.sure ? `Also shows games that are ${places.sure === "unknown" ? "probably, or for all we know," : "probably"} not on ${names}. ` : "",
      probably ? `${plural(probably, "more game")} ${probably === 1 ? "is" : "are"} probably not on ${names}. ` : "", unknown ? `For ${count(unknown)}${probably ? "" : " more"} it is not known. ` : "",
      probably ? choose("Show the probable ones too", "probably") : "", unknown ? choose(probably ? "Show all of them" : "Show those too", "unknown") : "", places.sure ? choose("Only the sure ones", "") : ""].flatMap((one) => (one ? [one, " "] : [])));
  }
  const EXCLUSIVE = { only: (name) => `Only on ${name}`, pc: (name) => `Only ${name} and PC`, other: () => "Also on other consoles", perhaps: (name) => `Probably only on ${name}`, unknown: () => "Not known" };
  const said = (field, value) => EXCLUSIVE[field === "exclusive" && value]?.(GROUPS[group]) ?? NAMES[field]?.[value] ?? (field === "platform" ? PLATFORMS[value] ?? value : value === NONE ? "Not filled in" : value);
  async function look(more = false) {
    const late = asking(), values = wanted(), base = { in: group, scope: scope === "mine" ? "" : scope };
    const now = await read("find.json", { ...values, in: group, scope, start: more ? shown : "" });
    if (late()) return;
    if (now.problem) return void ($("#shelf-count").textContent = now.problem);
    drawPlaces(now.unsure);
    for (const field of CHOICES) {
      const select = filters.elements[field], order = Object.keys(NAMES[field] ?? {});
      const options = now.choices[field].filter(([value, n]) => n).sort((a, b) => (a[0] === NONE) - (b[0] === NONE) || (order.length ? order.indexOf(a[0]) - order.indexOf(b[0]) : b[1] - a[1]));
      if (values[field] && !options.some(([value]) => value === values[field])) options.push([values[field], 0]);
      fill(select, [["", "Any"], ...options.map(([value, n]) => [value, `${said(field, value)} (${count(n)})`])], values[field] ?? "");
    }
    $("#shelf-emulator").hidden = !now.choices.emulator.some(([value]) => value !== "No report") && !values.emulator;
    for (const kind of ["exclusive", "launcher", "text", "voice"]) $(`#shelf-${kind}`).hidden = !now.choices[kind].length && !values[kind];
    $("#shelf-chinese").hidden = now.choices.chinese.length === 0;
    if (!more) {
      shown = 0;
      $("#shelf-cards").replaceChildren();
      $("#shelf-finds").replaceChildren();
    }
    const list = $(scope === "discover" ? "#shelf-finds" : "#shelf-cards");
    list.append(...now.games.map((game) => (scope === "discover" ? findRow(game, group) : card({ ...game, size: ["large", "small"].includes(values.sort) ? game.size ?? "none" : null, sold: values.sort === "sold" ? game.sold ?? "none" : null, steam: values.sort === "steam" ? game.steam ?? "none" : null, density: ["dense", "light"].includes(values.sort) || values.density ? game.density ?? "none" : null }, { group }))));
    shown += now.games.length;
    $("#shelf-count").textContent = !now.total ? "Nothing found. Try fewer words or filters." : scope === "discover" ? plural(now.total, "game") : `${plural(now.total, "title")}, ${count(now.done)} completed${now.hours ? `, ${count(now.hours)} hours of main story` : ""}`;
    $("#shelf-more").hidden = shown >= now.total;
    history.replaceState(null, "", address("shelf", { ...base, ...values }));
    Menu.show(location.hash);
  }
  PAGES.shelf = (query) => {
    group = query.get("in") in GROUPS ? query.get("in") : "playstation";
    scope = query.get("scope") in START ? query.get("scope") : "mine";
    for (const label of filters.querySelectorAll("[data-for]")) {
      label.hidden = !label.dataset.for.split(" ").includes(scope);
      label.firstElementChild.disabled = label.hidden;
    }
    for (const option of filters.querySelectorAll('[name="sort"] [data-mine]')) option.hidden = option.disabled = scope === "discover";
    for (const field of CHOICES) fill(filters.elements[field], [["", "Any"]], query.get(field) ?? "");
    for (const kind of ["on", "off"]) { places[kind] = (query.get(kind) ?? "").split(",").filter(Boolean); fill(filters.elements[`${kind}-add`], options()); }
    places.sure = query.get("sure") ?? "";
    drawPlaces();
    for (const name of PLAIN) filters.elements[name].value = query.get(name) ?? (name === "sort" ? START[scope] : "");
    $("#shelf-hint").textContent = scope === "discover" && group === "pc" ? `${HINTS.discover} Only games that never came to a PlayStation are here.` : ["sega", "xbox"].includes(group) && scope !== "discover" ? `What you have or played on any platform, of the games that also came out on ${GROUPS[group]}.` : HINTS[scope];
    $("#shelf-count").textContent = "Looking…";
    return look();
  };
  filters.addEventListener("submit", (event) => event.preventDefault());
  filters.addEventListener("input", (event) => {
    const kind = event.target.dataset.places;
    if (kind) {
      const one = event.target.value;
      event.target.value = "";
      if (!one || places[kind].includes(one)) return;
      places[kind].push(one);
      const other = kind === "on" ? "off" : "on";
      places[other] = places[other].filter((name) => name !== one);
    }
    if (event.target.name === "genre") filters.elements.subgenre.value = "";
    clearTimeout(soon);
    soon = setTimeout(look, ["search", "number"].includes(event.target.type) ? 250 : 0);
  });
  filters.addEventListener("reset", (event) => { event.preventDefault(); PAGES.shelf(new URLSearchParams({ in: group, scope })); });
  $("#shelf-more").addEventListener("click", () => look(true));
}
