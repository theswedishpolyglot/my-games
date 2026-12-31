"use strict";
{
  const HERE = new URL("./", location.href), API = "https://api.github.com/repos/", real = window.fetch.bind(window);
  const OWNER = location.hostname.endsWith(".github.io") ? location.hostname.split(".")[0] : location.hostname === "127.0.0.1" ? "someone" : null, REPO = `${OWNER}/game-marks`;
  const INDEX = "games.view", FILES = "games-view", AWAY = "This works only on the laptop.", DAY = 86400000, OWN = "Lists of your own";
  const GONE = "This part is not on the phone yet. Open My games on the laptop, and look again a while later.";
  const find = (selector) => document.querySelector(selector), wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const kept = (name) => { try { return localStorage[name]; } catch { return undefined; } };
  let key = kept("games.key") || kept("library.key") || null, index = null, open;
  const opened = new Promise((done) => { open = done; });
  async function ask(path) {
    try { return await real(`${API}${REPO}/${path}`, { cache: "no-store", headers: { Accept: "application/vnd.github.raw+json", Authorization: `Bearer ${key}`, "X-GitHub-Api-Version": "2022-11-28" } }); }
    catch { return { ok: false, status: 0 }; }
  }
  const unpacked = (answer) => new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).json();
  const place = (sha) => new URL(`view/${sha}`, HERE).href;
  async function file(sha) {
    const store = await caches.open(FILES).catch(() => null), there = await store?.match(place(sha));
    if (there) return unpacked(there);
    const answer = await ask(`git/blobs/${sha}`);
    if (!answer.ok) throw new Error(answer.status);
    const bytes = await answer.arrayBuffer();
    await store?.put(place(sha), new Response(bytes)).catch(() => {});
    return unpacked(new Response(bytes));
  }
  const every = () => Object.values(index.files).flatMap((one) => one.packs ?? [one.sha]);
  async function tidy() {
    const now = new Set(every().map(place)), store = await caches.open(FILES);
    for (const one of await store.keys()) if (!now.has(one.url)) await store.delete(one);
  }
  async function ahead() {
    await wait(3000);
    const now = index, store = await caches.open(FILES), left = every();
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (left.length && index === now) {
        const sha = left.shift();
        if (await store.match(place(sha))) continue;
        const answer = await ask(`git/blobs/${sha}`);
        if (!answer.ok) return;
        await store.put(place(sha), new Response(await answer.arrayBuffer()));
      }
    }));
  }
  function packOf(id, packs) {
    let number = 2166136261;
    for (const byte of new TextEncoder().encode(id)) number = Math.imul(number ^ byte, 16777619) >>> 0;
    return number % packs;
  }
  async function load(name, id) {
    const one = index.files[name];
    if (!one) throw new Error(GONE);
    return one.packs ? (await file(one.packs[packOf(id, one.packs.length)]))[id] : file(one.sha);
  }
  let still = null, said = "";
  const over = (about, one) => (one.qt ?? 0) <= (index?.done[about] ?? 0);
  const requests = new Marks({ repo: REPO, key: () => key, changed() { still = null; }, status: (text) => { still = null; said = text; note(); }, old: (about, one) => over(about, one) && one.qt < Date.now() - 7 * DAY });
  const waiting = () => (still ??= Object.entries(join(requests.books, requests.unsaved)).filter(([about, one]) => one.q && !over(about, one)).sort(([, a], [, b]) => a.qt - b.qt).map(([, one]) => [one.q.path, one.q.body]));
  const ABOUT = {
    say: (b) => b.key, review: (b) => `${b.question}|${b.key}`, franchise: (b) => `${b.franchise}|${b.key}`, "make-list": (b) => b.key, "in-list": (b) => `${b.list}|${b.key}`, "drop-list": (b) => b.list, tabletop: (b) => b.key,
  };
  const bodies = (path) => waiting().filter(([name]) => name === path).map(([, body]) => body);
  function overlay(answer) {
    const wishes = new Map(bodies("say").map((body) => [body.key, body.said])), eager = new Map(bodies("review").filter((body) => body.question === "eager").map((body) => [body.key, body.answer]));
    if (!wishes.size && !eager.size) return answer;
    const walk = (one) => {
      if (Array.isArray(one)) return void one.forEach(walk);
      if (!one || typeof one !== "object") return;
      if ("said" in one && "key" in one) {
        if (wishes.has(one.key)) one.said = wishes.get(one.key);
        if (eager.get(one.key)) one.intent = eager.get(one.key);
      }
      Object.values(one).forEach(walk);
    };
    walk(answer);
    return answer;
  }
  let shelves = {};
  async function rows(group = "") {
    const all = waiting(), names = group ? [group] : ["playstation", "nintendo", "sega", "xbox", "pc", "other"];
    if (shelves[group]?.waiting !== all) {
      const some = shelves[group]?.plain ?? Finding.join(await Promise.all(names.map((name) => load(`shelf-${name}`))));
      shelves = { [group]: { plain: some, waiting: all, rows: some.map((row) => ({ ...row })) } };
      const mine = new Map(shelves[group].rows.map((row) => [row.key, row]));
      for (const [path, body] of all) {
        const row = mine.get(body.key);
        if (!row) continue;
        if (path === "say") row.said = body.said;
        if (path === "review") row[body.question] = body.answer;
        if (path === "review" && body.question === "eager") row.intent = body.answer || row.in_sheet;
      }
    }
    return shelves[group].rows;
  }
  async function own() {
    const dropped = new Set(bodies("drop-list").map((body) => body.list));
    return [...(await load("lists.json")).lists.filter((one) => one.kind === OWN), ...bodies("make-list").map(({ key, name }) => ({ key, name, about: "", kind: OWN, total: 0, have: 0, done: 0, face: null }))].filter((one) => !dropped.has(one.key));
  }
  async function list(at) {
    const mine = at.startsWith("my-"), known = mine ? (await own()).find((one) => one.key === at) : null;
    if (mine && !known) return undefined;
    const now = (await load("list.json", at)) ?? { ...known, games: [] }, changes = mine ? bodies("in-list").filter((body) => body.list === at) : [];
    if (!changes.length) return now;
    const all = changes.some((body) => body.inside) ? new Map((await rows()).map((row) => [row.key, row])) : new Map();
    for (const { key: game, inside } of changes) {
      const there = now.games.some((one) => one.key === game);
      if (!inside) now.games = now.games.filter((one) => one.key !== game);
      else if (!there && all.has(game)) now.games.push(Finding.brief(all.get(game)));
    }
    return { ...now, total: now.games.length, have: now.games.filter((one) => one.owned || one.collected?.length).length, done: now.games.filter((one) => ["completed", "extra", "all"].includes(one.status)).length, face: now.games.find((one) => one.owned) ?? now.games[0] ?? null };
  }
  async function lists() {
    const some = (await load("lists.json")).lists.filter((one) => one.kind !== OWN);
    return { lists: [...(await Promise.all((await own()).map(async (one) => { const { games, ...rest } = await list(one.key); return rest; }))), ...some] };
  }
  function tabletop(now) {
    const mine = new Map(now.games.map((game) => [game.key, game]));
    for (const { key: at, have, played, eager, facts } of bodies("tabletop")) {
      const one = { ...(have ? { have } : {}), ...(played ? { played } : {}), ...(eager != null ? { eager } : {}), ...(facts ? { facts } : {}) }, game = mine.get(at) ?? { key: at };
      if (Object.keys(one).length) { game.mine = one; mine.set(at, game); }
      else if (game.title) delete game.mine;
      else mine.delete(at);
    }
    return { ...now, games: [...mine.values()] };
  }
  const PARTS = { game: "titles", collection: "collections", expansion: "extras" };
  function corrected(now, at) {
    for (const { franchise, key: game, said: what } of bodies("franchise")) {
      if (franchise !== at) continue;
      const from = [...Object.values(PARTS), "perhaps"].find((part) => now[part].some((one) => one.key === game)), one = now[from]?.find((each) => each.key === game);
      if (!one) continue;
      const inside = what === "in" || (what === "" && one.corrected === "out");
      now[from] = now[from].filter((each) => each !== one);
      now[!inside ? "perhaps" : one.large ? "titles" : PARTS[one.type]].push({ ...one, corrected: what });
    }
    return now;
  }
  async function answer(name, wanted) {
    const values = Object.fromEntries([...wanted].filter(([, value]) => value));
    if (name === "about.json") return { run: "phone", ready: false };
    if (name === "find.json") return Finding.find(await rows(values.in), values);
    if (name === "review.json") return values.question === "interest" ? Finding.others(await rows(Finding.groupOf(values.platform)), values) : Finding.owned(await rows(values.in), values.in ?? "");
    if (name === "wishes.json") return Finding.wishes(await rows());
    if (name === "tabletop.json") return tabletop(await load(name));
    if (name === "lists.json") return overlay(await lists());
    if (name === "list.json") return overlay((await list(values.key)) ?? { problem: "This is not in the lists any more." });
    const asked = { ...values, place: values.platform || values.in || "" };
    if (name === "cards.json") return Finding.cards(await load("sets"), await rows(values.in), asked);
    if (name === "gaps.json") return Finding.gaps(await load("sets"), await rows(values.in), asked);
    if (name === "company.json") return Finding.company(await load("sets"), await rows(), values.key) ?? { problem: "This is not in the lists any more." };
    if (name === "one.json" || name === "game.json") {
      const now = await load(name, name === "one.json" ? `${values.kind}|${values.key}` : values.key);
      if (!now) return { problem: "This is not in the lists any more." };
      if (name === "one.json") return overlay(corrected(now, values.kind === "series" ? `series:${values.key}` : values.key));
      now.lists = await Promise.all((await own()).map(async ({ key: at, name: called }) => ({ key: at, name: called, inside: (await list(at)).games.some((one) => one.key === now.key) })));
      return overlay(now);
    }
    const query = new URLSearchParams(values).toString(), now = await load(query ? `${name}?${query}` : name);
    return overlay(now);
  }
  async function post(name, body) {
    if (!(name in ABOUT)) { say(AWAY); return { problem: AWAY }; }
    if (name === "make-list") {
      const called = body.name.trim().replace(/\s+/g, " ");
      if (!called) return { problem: "Give the list a name." };
      if ((await own()).some((one) => one.name.toLowerCase() === called.toLowerCase())) return { problem: "There is a list with this name already." };
      body = { name: called, key: `my-${Date.now()}` };
    }
    requests.change({ [`${name}|${ABOUT[name](body)}`]: { path: name, body } }, "q");
    still = null;
    return name === "make-list" ? { list: body.key } : {};
  }
  window.fetch = async (input, options = {}) => {
    const url = new URL(input.url ?? input, location.href), name = url.pathname.startsWith(HERE.pathname) ? url.pathname.slice(HERE.pathname.length) : "";
    if (url.origin !== HERE.origin || (options.method !== "POST" && !name.endsWith(".json"))) return real(input, options);
    await opened;
    let now;
    try { now = options.method === "POST" ? await post(name, JSON.parse(options.body)) : await answer(name, url.searchParams); }
    catch (error) { now = { problem: error.message === GONE ? GONE : "This could not be fetched. Check the connection and try again." }; }
    return { ok: true, status: 200, json: async () => now };
  };
  const WRONG = { 401: "GitHub does not accept this key. It may be mistyped, expired or removed.", 403: "This key cannot open your games. Check that it has access to game-marks." };
  async function newest() {
    const answer = await ask("contents/view.json?ref=phone-view");
    if (!answer.ok) return answer.status;
    const now = await answer.json();
    return now.format === 1 ? now : 404;
  }
  function take(now) {
    index = now;
    still = null;
    try { localStorage[INDEX] = JSON.stringify(now); } catch { /* the phone may be full */ }
  }
  async function pictures() {
    try {
      const store = await caches.open("games-key");
      await store.put(new URL("key", HERE).href, new Response(key));
      if (index.files.covers) await store.put(new URL("covers", HERE).href, new Response(index.files.covers.sha));
      await navigator.serviceWorker.register("sw.js");
      if (!navigator.serviceWorker.controller) await Promise.race([new Promise((done) => navigator.serviceWorker.addEventListener("controllerchange", done, { once: true })), wait(4000)]);
      if (index.files.covers) await file(index.files.covers.sha);
    } catch { /* the page works without covers */ }
  }
  async function start() {
    let before = null;
    try { before = JSON.parse(kept(INDEX) ?? "null"); } catch { /* as if it was not there */ }
    const asking = newest(), now = await (before ? Promise.race([asking, wait(2500)]) : asking);
    if (typeof now === "object") take(now);
    else if (WRONG[now] || !before) return now || "none";
    else index = before;
    if (now === undefined) asking.then((later) => { if (typeof later === "object" && later.made !== index.made) renewed(later); });
    await Promise.all([pictures(), Promise.race([requests.sync(), wait(2500)])]);
    looked = Date.now();
    open();
    note();
    tidy().then(ahead).catch(() => {});
    navigator.storage?.persist?.().catch(() => {});
    return "";
  }
  function renewed(later) {
    const line = find("#phone-renewed");
    line.replaceChildren("The laptop has sent newer data. ", Object.assign(document.createElement("button"), { type: "button", textContent: "Show it", onclick: () => { take(later); location.reload(); } }));
    line.hidden = false;
  }
  let looked = 0;
  async function look() {
    if (document.hidden || !index) return;
    requests.sync();
    if (Date.now() - looked < 60000) return;
    looked = Date.now();
    const later = await newest();
    if (typeof later === "object" && later.made !== index.made) renewed(later);
  }
  function note() {
    const line = find("#phone-note");
    if (!line || !index) return;
    const n = waiting().length, days = Math.floor((Date.now() - index.made) / DAY);
    line.textContent = [`As the laptop sent it on ${new Date(index.made).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}${days > 6 ? `, ${days} days ago` : ""}.`,
      n ? `${n} ${n === 1 ? "choice waits" : "choices wait"} for the laptop: it takes them over when My games is open there.` : "", said && said !== "Saved" ? said : ""].filter(Boolean).join(" ");
  }
  function say(text) {
    const box = find("#phone-said");
    box.textContent = text;
    box.hidden = false;
    clearTimeout(say.timer);
    say.timer = setTimeout(() => { box.hidden = true; }, 4000);
  }
  async function forget() {
    for (const name of ["games-key", "games-pictures", FILES]) await caches.delete(name).catch(() => {});
    for (const name of Object.keys(localStorage)) if (name.startsWith("games.")) localStorage.removeItem(name);
    location.reload();
  }
  document.addEventListener("DOMContentLoaded", async () => {
    document.documentElement.classList.add("phone");
    const setup = find("#phone-setup"), bad = find("#phone-bad"), drop = find("#phone-forget");
    const closed = (yes) => { setup.hidden = !yes; document.body.classList.toggle("closed", yes); };
    const problem = (what) => {
      closed(true);
      bad.textContent = WRONG[what] ?? (what === 404 ? "This key has no access to game-marks, or the laptop has not sent your games yet. Check the key, then open My games on the laptop and look again some minutes later." : "GitHub cannot be reached. Check the connection and try again.");
    };
    drop.hidden = !kept("games.key");
    drop.addEventListener("click", () => {
      if (drop.dataset.sure) return void forget();
      drop.dataset.sure = "1";
      drop.textContent = requests.waiting() ? "Some choices are not saved yet. Tap again to remove the key anyway" : "Tap again to remove the key";
    });
    setup.addEventListener("submit", async (event) => {
      event.preventDefault();
      const field = find("#phone-key"), before = key;
      key = field.value.trim() || key;
      bad.textContent = "";
      if (!key) return;
      const what = await start();
      if (what && WRONG[what]) key = before;
      else { localStorage["games.key"] = key; drop.hidden = false; }
      if (what) return problem(what);
      field.value = "";
      closed(false);
    });
    for (const form of document.querySelectorAll("main form")) {
      const row = form.matches(".row") ? form : form.querySelector(".row");
      if (!row || row.querySelectorAll("label").length < 4) continue;
      const fold = Object.assign(document.createElement("button"), { type: "button", className: "phone-fold" });
      const count = () => setTimeout(() => {
        const set = [...row.querySelectorAll("select, input[type=number]")].filter((one) => !one.closest("[hidden]") && (one.matches("select") ? one.options[0]?.value === "" && one.value : one.value)).length;
        fold.textContent = `${row.classList.contains("folded") ? "▸" : "▾"} Filters and order${set ? ` (${set} set)` : ""}`;
        fold.setAttribute("aria-expanded", !row.classList.contains("folded"));
      }, 0);
      row.classList.add("folded");
      row.before(fold);
      fold.addEventListener("click", () => { row.classList.toggle("folded"); count(); });
      for (const what of ["change", "reset"]) form.addEventListener(what, count);
      addEventListener("hashchange", () => setTimeout(count, 200));
      opened.then(() => setTimeout(count, 800));
      count();
    }
    if (!OWNER) return problem(0);
    if (!key) return closed(true);
    const what = await start();
    if (what) problem(what);
  });
  document.addEventListener("visibilitychange", look);
  addEventListener("online", look);
}
