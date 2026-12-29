"use strict";
const TYPES = { story: "Story", difficulty: "Difficulty", collecting: "Collecting", side: "Side content", skill: "Skill", grinding: "Grinding", online: "Online" };
const TYPE_MEANS = { story: "What comes with playing through the main story", difficulty: "Asks for a certain difficulty", collecting: "Finding or getting all of something", side: "Side quests and optional bosses", skill: "Challenges, such as not dying or beating a time", grinding: "Doing something very often", online: "Needs other players or servers" };
const typeText = (types = {}) => Object.entries(types).map(([type, sure], n) => (sure ? (n ? TYPES[type].toLowerCase() : TYPES[type]) : `${n ? "p" : "P"}robably ${TYPES[type].toLowerCase()}`)).join(", ");
const typeOptions = [["", "Any"], ...Object.entries(TYPES), ["other", "Other"]];
const ofType = (one, type) => !type || (type === "other" ? !Object.keys(one.types ?? {}).length : type in (one.types ?? {}));
const typeBoxes = (chosen) => Object.entries(TYPES).map(([type, name]) => { const box = make("input", { type: "checkbox", name: "types", value: type }); box.checked = chosen.includes(type); return make("label", { class: "tick", title: TYPE_MEANS[type] }, box, name); });
const MyList = {
  sum(trophies) {
    const got = trophies.filter((one) => one.state === "got").length, unknown = trophies.filter((one) => one.state === "unknown").length;
    return { got, unknown, of: trophies.length, percent: trophies.length ? Math.floor((100 * got) / trophies.length) : 0 };
  },
  words: ({ got, unknown, percent }) => (!unknown ? `${percent} %` : got ? `at least ${percent} %` : "not known yet"),
  lines(game, again, still) {
    const wrong = make("p", { class: "problem", role: "status" }), day = (at) => (at ? new Date(at.length > 10 ? `${at.replace(" ", "T")}Z` : `${at}T12:00`).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" }) : "");
    const change = async (path, values) => { const answer = await send(path, { key: game.work, ...values }); if (answer.problem) wrong.textContent = answer.problem; else again(); return !answer.problem; };
    const today = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; };
    const own = game.trophies.filter((one) => !one.list), locked = still || !game.work;
    const plainly = ({ id, name, detail, grade, types, done, also }) => ({ id, name, detail, grade, types: Object.keys(types), done, also });
    const list = make("ul", { class: "lines" }, ...game.trophies.map((one) => {
      const words = [{ got: `${one.list ? "Earned" : "Done"} ${day(one.at)}`.trim(), open: one.gone ? "Unattainable" : "", unknown: "Not known yet whether you have it" }[one.state], typeText(one.types)].filter(Boolean).join(" · ");
      const title = make("span", { class: "title" }, one.grade == null ? null : make("span", { class: `cup g${one.grade}`, title: ["Platinum", "Gold", "Silver", "Bronze"][one.grade] }), one.name);
      if (one.list) return make("li", {}, make("div", {}, title, make("small", {}, one.detail), make("small", {}, words)), locked ? null : button("Take off", () => change("goals", { list: one.list, trophies: [one.id], want: false }), { "aria-label": `Take ${one.name} off my list` }));
      const box = make("input", { type: "checkbox", "aria-label": `Done: ${one.name}`, ...(locked ? { disabled: "" } : {}) });
      box.checked = one.state === "got";
      box.addEventListener("change", async () => { if (!(await change("own-trophy", { trophy: { ...plainly(one), done: box.checked ? today() : "" } }))) box.checked = !box.checked; });
      const line = make("li", {}, make("label", { class: "tick done" }, box, make("div", {}, title, one.detail ? make("small", {}, one.detail) : null, make("small", {}, words))), locked ? null : make("span", { class: "tools" }, button("Edit", () => line.replaceWith(make("li", {}, MyList.form(own, one, (trophy) => change("own-trophy", { trophy }), again)))),
        button("Remove", async () => {
          const answer = await send("own-trophy", { key: game.work, drop: one.id });
          if (answer.problem) return void (wrong.textContent = answer.problem);
          line.replaceWith(make("li", { class: "gone" }, `${one.name} was removed. `, button("Undo", () => change("own-trophy", { trophy: plainly(one) }))));
        }, { "aria-label": `Remove ${one.name}` })));
      return line;
    }));
    return [list, wrong];
  },
  form(own, one, save, cancel) {
    const name = make("input", { name: "name", size: 34, required: "", maxlength: 200, autocomplete: "off", value: one?.name ?? "" }), detail = make("input", { name: "detail", size: 50, maxlength: 1000, autocomplete: "off", value: one?.detail ?? "" }), grade = make("select", { name: "grade" }), done = make("input", { type: "date", name: "done", value: one?.done ?? "" });
    fill(grade, [["", "None"], ["3", "Bronze"], ["2", "Silver"], ["1", "Gold"], ["0", "Platinum"]], one?.grade == null ? "" : String(one.grade));
    grade.value = one?.grade == null ? "" : String(one.grade);
    const others = own.filter((other) => other.id !== one?.id), also = others.map((other) => { const box = make("input", { type: "checkbox", name: "also", value: other.id }); box.checked = Boolean(one?.also.includes(other.id)); return make("label", { class: "tick" }, box, other.name); });
    const form = make("form", { class: "own" }, make("div", { class: "row" }, make("label", {}, "Name", name), make("label", {}, "What to do", detail), make("label", {}, "Grade", grade), one ? make("label", {}, "Done on", done) : null),
      make("div", { class: "tick-row" }, "Types: ", ...typeBoxes(Object.keys(one?.types ?? {}))), others.length ? make("div", { class: "tick-row" }, "Also ticks off: ", ...also) : null, make("div", { class: "row" }, make("button", {}, one ? "Save" : "Add"), cancel ? button("Cancel", cancel) : null));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const all = new FormData(form);
      save({ ...(one ? { id: one.id } : {}), name: name.value, detail: detail.value, grade: grade.value === "" ? null : Number(grade.value), types: all.getAll("types"), done: one ? done.value : "", also: all.getAll("also").map(Number) });
    });
    return form;
  },
  async show(key, place, late, changed) {
    const answer = await read("goals.json", { key });
    if (late() || answer.problem || answer.key !== key) return;
    const game = answer.games[0] ?? { work: key, trophies: [] }, again = () => { MyList.show(key, place, late, changed); changed?.(); }, wrong = make("p", { class: "problem", role: "status" }), sum = MyList.sum(game.trophies), open = place.querySelector("details")?.open;
    const form = MyList.form(game.trophies.filter((one) => !one.list), null, async (trophy) => { const said = await send("own-trophy", { key, trophy }); if (said.problem) wrong.textContent = said.problem; else again(); });
    const add = make("details", { class: "add", ...(open ? { open: "" } : {}) }, make("summary", {}, "Write a trophy of your own"), make("div", { class: "inside" }, form, wrong));
    place.replaceChildren(make("h3", {}, "My trophy list", ...(sum.of ? [" ", make("span", { class: "facts" }, `${count(sum.got)} of ${count(sum.of)}, ${MyList.words(sum)}`)] : [])), ...(sum.of ? MyList.lines(game, again) : [make("p", { class: "hint" }, "Empty. Only what you put here counts for it: trophies you pick below, or ones you write yourself.")]), sum.unknown ? make("p", { class: "hint" }, "Which real trophies you have is only known after your PlayStation accounts are read, under ", make("a", { href: "#achievements" }, "Achievements"), ".") : "", add);
  },
};
