"use strict";
const VERSION = "5984ebe3", FILES = ["achievements.js?v=5984ebe3", "app.js?v=5984ebe3", "cards.js?v=5984ebe3", "catalogue.js?v=5984ebe3", "finding.js?v=5984ebe3", "history.js?v=5984ebe3", "lists.js?v=5984ebe3", "marks.js?v=5984ebe3", "menu.js?v=5984ebe3", "mylist.js?v=5984ebe3", "next.js?v=5984ebe3", "review.js?v=5984ebe3", "sets.js?v=5984ebe3", "shelf.js?v=5984ebe3", "shell.css?v=5984ebe3", "shell.js?v=5984ebe3", "style.css?v=5984ebe3", "tabletop.js?v=5984ebe3"];
const PAGE = `games-page-${VERSION}`, PICTURES = "games-pictures", KEY = "games-key", SITES = ["thumbnails.libretro.com", "images.igdb.com"];
const HERE = new URL("./", location.href), OWNER = HERE.hostname.endsWith(".github.io") ? HERE.hostname.split(".")[0] : "someone";
addEventListener("install", (event) => event.waitUntil(caches.open(PAGE).then((store) => store.addAll(["./", ...FILES])).then(() => skipWaiting())));
addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith("games-page-") && name !== PAGE) await caches.delete(name);
  await clients.claim();
})()));
const none = (status) => new Response(null, { status });
const saved = async (name) => (await (await caches.open(KEY)).match(new URL(name, HERE).href))?.text();
let places = null, from = "";
async function placeOf(game, group) {
  const sha = await saved("covers");
  if (!sha) return "";
  if (sha !== from) {
    const file = await (await caches.open("games-view")).match(new URL(`view/${sha}`, HERE).href);
    if (!file) return "";
    places = await new Response(file.body.pipeThrough(new DecompressionStream("gzip"))).json();
    from = sha;
  }
  const place = places[game];
  return typeof place === "object" ? place[group] ?? place[""] ?? "" : place ?? "";
}
async function cover(game, group) {
  const place = await placeOf(game, group);
  if (!place) return none(404);
  if (place.includes("/")) return !SITES.includes(place.split("/")[0]) ? none(404) : fetch(`https://${place}`, { mode: "no-cors", referrerPolicy: "no-referrer", credentials: "omit" }).catch(() => none(504));
  const store = await caches.open(PICTURES), at = new URL(`covers/${place}`, HERE).href, kept = await store.match(at);
  if (kept) return kept;
  let answer;
  try {
    answer = await fetch(`https://api.github.com/repos/${OWNER}/game-marks/contents/covers/${place.slice(0, 2)}/${place}.webp?ref=phone-view`, { cache: "no-store",
      headers: { Accept: "application/vnd.github.raw+json", Authorization: `Bearer ${await saved("key")}`, "X-GitHub-Api-Version": "2022-11-28" } });
  } catch { return none(504); }
  if (!answer.ok) return none(answer.status);
  const made = new Response(await answer.arrayBuffer(), { headers: { "Content-Type": "image/webp" } });
  await store.put(at, made.clone()).catch(() => {});
  return made;
}
async function page(request) {
  const kept = await (await caches.open(PAGE)).match(HERE.href), newest = fetch(request);
  if (!kept) return newest;
  newest.catch(() => {});
  return Promise.race([newest.catch(() => kept), new Promise((done) => setTimeout(() => done(kept.clone()), 3000))]);
}
addEventListener("fetch", (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== HERE.origin || !url.pathname.startsWith(HERE.pathname)) return;
  const name = url.pathname.slice(HERE.pathname.length);
  if (name === "cover") return event.respondWith(cover(url.searchParams.get("key") ?? "", url.searchParams.get("in") ?? ""));
  if (!name || name === "index.html") return event.respondWith(page(request));
  if (FILES.includes(name + url.search)) event.respondWith(caches.open(PAGE).then((store) => store.match(request)).then((kept) => kept ?? fetch(request)));
});
