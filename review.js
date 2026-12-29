"use strict";
{
  const form = $("#review-filters"), wrong = $("#review-wrong");
  const answered = (game) => game.answer != null, now = (game) => game.answer || game.in_sheet;
  const QUESTIONS = {
    eager: {
      marks: [[1, "Very negative"], [2, "Negative"], [3, "Neutral"], [4, "Positive"], [5, "Very positive"], [0, "Unsure"]],
      pressed: (game, mark) => (game.answer === 0 ? mark === 0 : now(game) === mark),
      show: { "": ["Not reviewed here yet", (game) => !answered(game)], rated: ["Already rated, here or in the sheet", (game) => Boolean(now(game))], none: ["Never rated", (game) => !now(game) && !answered(game)],
        ...Object.fromEntries([5, 4, 3, 2, 1].map((n) => [`${n} stars`, [`Now ${n}: ${stars(n)}`, (game) => now(game) === n]])), unsure: ["Unsure", (game) => game.answer === 0], all: ["Everything", () => true] },
      said: (game) => [game.in_sheet ? `In your sheet: ${stars(game.in_sheet)}` : "No rating in your sheet", answered(game) ? `Said here: ${game.answer ? stars(game.answer) : "unsure"}` : ""],
    },
    interest: {
      marks: [[1, "Negative"], [2, "Neutral"], [3, "Positive"], [0, "Unsure"]],
      pressed: (game, mark) => game.answer === mark,
      show: { "": ["Not reviewed yet"], 3: ["Positive"], 2: ["Neutral"], 1: ["Negative"], 0: ["Unsure"], all: ["Everything"] },
      said: (game) => [answered(game) ? `Said here: ${["unsure", "negative", "neutral", "positive"][game.answer]}` : "", game.wanted || game.said === "want" ? "On your wishlist" : ""],
    },
  };
  const DONE = { "": (game) => !isDone(game), new: (game) => game.status === "new", played: (game) => game.status === "played", all: () => true };
  let games = [], queue = [], at = 0, last = null, total = 0, done = 0, left = 0, saving = Promise.resolve();
  const name = () => form.elements.question.value, question = () => QUESTIONS[name()];
  function start() {
    const { kind, done: completed, show } = form.elements;
    if (name() === "eager") {
      const some = games.filter((game) => (!kind.value || (kind.value === "expansion") === (game.type === "expansion")) && DONE[completed.value](game));
      queue = some.filter(question().show[show.value][1]);
      [total, done, left] = [some.length, some.filter(answered).length, queue.length];
    } else queue = games;
    [at, last] = [0, null];
    draw();
  }
  function draw() {
    const game = queue[at];
    $("#review-count").textContent = total ? `${count(done)} of ${count(total)} reviewed. ${count(Math.max(left - at, 0))} left in this list.` : "";
    $("#review-bar").max = total || 1;
    $("#review-bar").value = done;
    $("#review-card").replaceChildren(...(game ? [cover(game), make("div", {}, make("p", { class: "facts" }, game.of ? `Expansion of ${game.of}` : game.series), make("h2", {}, make("a", { href: gameLink(game.key) }, game.title)),
      make("p", { class: "facts" }, [game.year, game.type === "expansion" ? "" : kindText(game), [game.genre, game.subgenre].filter(Boolean).join(": "), game.platforms.join(", ")].filter(Boolean).join(" · ")),
      make("p", { class: "facts" }, [game.critics == null ? "" : `★ ${game.critics} from critics`, game.users == null ? "" : `${game.users} from players`, game.hours == null ? "" : `${game.hours} h main story`].filter(Boolean).join(" · ")),
      haveText(game) ? make("p", { class: "have" }, haveText(game)) : "", mark(game) ?? "", ...question().said(game).filter(Boolean).map((text) => make("p", {}, text)))]
      : [make("p", {}, !total ? "Nothing fits these filters." : queue.length ? "That was the last one." : "Nothing left here with these filters.")]));
    $("#review-marks").replaceChildren(...(game ? question().marks : []).map(([key, text]) => {
      const press = button("", () => answer(key), { "aria-pressed": question().pressed(game, key) });
      press.append(make("kbd", {}, String(key)), ` ${text}`);
      return press;
    }));
    $("#review-back").disabled = !at;
    $("#review-next").disabled = !game;
    $("#review-undo").disabled = !last;
    changes();
  }
  function keep(game, said) {
    const before = game.answer, asked = name();
    done += (said != null) - (before != null);
    game.answer = said;
    saving = saving.then(async () => {
      const { problem } = await send("review", { question: asked, key: game.key, answer: said });
      wrong.textContent = problem || "";
      if (!problem || game.answer !== said) return;
      done += (before != null) - (said != null);
      game.answer = before;
      draw();
    });
  }
  function answer(said) {
    const game = queue[at];
    if (!game) return;
    last = { game, before: game.answer ?? null, at };
    keep(game, said);
    step(1);
  }
  function undo() {
    if (!last) return;
    keep(last.game, last.before);
    at = last.at;
    last = null;
    draw();
  }
  function step(by) {
    at = Math.max(0, Math.min(at + by, queue.length));
    if (at === queue.length && left > queue.length && form.elements.show.value === "") load();
    else draw();
  }
  function changes() {
    const box = $("#review-changes"), changed = name() === "eager" ? games.filter((game) => game.answer && game.answer !== game.in_sheet) : [];
    box.hidden = !changed.length;
    box.firstElementChild.textContent = `${plural(changed.length, "rating")} that differ${changed.length === 1 ? "s" : ""} from your sheet`;
    if (box.open) box.lastElementChild.replaceChildren(make("ul", {}, ...changed.map((game) => make("li", {}, make("span", {}, game.title, make("small", {}, game.rows.length ? `Row ${game.rows.join(", ")}` : "Not in the sheet")), `${game.in_sheet ? stars(game.in_sheet) : "none"} → ${stars(game.answer)}`))));
  }
  $("#review-changes").addEventListener("toggle", changes);
  function offer() {
    const order = Object.entries(question().show).sort(([a], [b]) => (a !== "") - (b !== "") || (a === "all") - (b === "all"));
    fill(form.elements.show, order.map(([key, [text]]) => [key, text]));
    for (const label of form.querySelectorAll("[data-for]")) label.hidden = label.dataset.for !== name();
  }
  async function load() {
    const late = asking(), field = form.elements;
    $("#review-count").textContent = "Looking…";
    await saving;
    const found = await read("review.json", name() === "eager" ? { in: field.in.value } : { question: "interest", ...Object.fromEntries(["platform", "whose", "format", "kind", "show", "sort"].map((one) => [one, field[one].value])) });
    if (late()) return;
    if (found.problem) return void ($("#review-count").textContent = found.problem);
    games = found.games;
    [total, done, left] = [found.total, found.answered, found.left];
    start();
  }
  PAGES.review = (query) => {
    if (!form.elements.platform.options.length) fill(form.elements.platform, Object.keys(PLATFORMS).map((key) => [key, PLATFORMS[key]]), FIRST);
    if (query.get("question") in QUESTIONS) form.elements.question.value = query.get("question");
    if (query.get("platform") in PLATFORMS) form.elements.platform.value = query.get("platform");
    offer();
    return load();
  };
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("change", (event) => {
    event.target.blur();
    if (event.target.name === "question") { offer(); history.replaceState(null, "", address("review", { question: name() === "eager" ? "" : name() })); }
    ["question", "in"].includes(event.target.name) || name() === "interest" ? load() : start();
  });
  $("#review-undo").addEventListener("click", undo);
  $("#review-back").addEventListener("click", () => step(-1));
  $("#review-next").addEventListener("click", () => step(1));
  document.addEventListener("keydown", (event) => {
    if ($("#review").hidden || event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.target.closest?.("input, select, textarea")) return;
    const known = question().marks.some(([key]) => String(key) === event.key);
    const act = known ? () => answer(Number(event.key)) : { ArrowLeft: () => step(-1), ArrowRight: () => step(1), z: undo, Backspace: undo }[event.key];
    if (!act) return;
    event.preventDefault();
    act();
  });
}
