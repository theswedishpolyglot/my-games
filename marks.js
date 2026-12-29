'use strict';
function join(one, two) {
  const books = { ...one };
  for (const [id, b] of Object.entries(two)) {
    const a = books[id] ?? {}, c = { ...a };
    for (const [value, when] of [['q', 'qt']]) if ((b[when] ?? 0) > (a[when] ?? 0)) { c[value] = b[value]; c[when] = b[when]; }
    books[id] = c;
  }
  return books;
}
class Marks {
  constructor({ repo, key, changed, status, old = () => false, file = 'requests' }) {
    Object.assign(this, { repo, key, changed, status, old, file, busy: false, again: false });
    this.books = this.kept('books'); this.unsaved = this.kept('unsaved');
  }
  place(name) { return `games.${name}`; }
  kept(name) { try { return JSON.parse(localStorage[this.place(name)] || '{}'); } catch { return {}; } }
  waiting() { return Object.keys(this.unsaved).length > 0; }
  store(name) { try { localStorage[this.place(name)] = JSON.stringify(this[name]); return true; } catch { return false; } }
  change(values, name) {
    const when = name + 't';
    this.unsaved = join(this.kept('unsaved'), this.unsaved);
    for (const [id, value] of Object.entries(values)) this.unsaved[id] = { [name]: value, [when]: Math.max(Date.now(), (this.books[id]?.[when] ?? 0) + 1, (this.unsaved[id]?.[when] ?? 0) + 1) };
    this.status(this.store('unsaved') ? 'Saving…' : 'Saving… keep this page open');
    clearTimeout(this.timer); this.timer = setTimeout(() => this.sync(), 1200);
  }
  async call(path, type, options = {}) {
    try {
      return await fetch(`https://api.github.com/repos/${this.repo}/contents/${path}`, { cache: 'no-store', ...options,
        headers: { Accept: type, Authorization: `Bearer ${this.key()}`, 'X-GitHub-Api-Version': '2022-11-28' } });
    } catch { return { ok: false, status: 0 }; }
  }
  read(path) { return this.call(path, 'application/vnd.github.raw+json'); }
  async newest() {
    const answer = await this.call(this.file + '.json?ref=main', 'application/vnd.github+json');
    if (answer.status === 404) return { books: {} };
    if (!answer.ok) return { status: answer.status };
    const file = await answer.json();
    let text;
    if (file.content) text = new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
    else { const raw = await this.read(this.file + '.json?ref=main'); if (!raw.ok) return { status: raw.status }; text = await raw.text(); }
    return { sha: file.sha, books: JSON.parse(text).books };
  }
  async sync() {
    if (this.busy) { this.again = true; return; }
    this.busy = true; clearTimeout(this.timer);
    let done = false, elsewhere = false, why = 'Not saved yet, no connection';
    const refused = (status) => { if (status === 401 || status === 403) why = 'Not saved: GitHub does not accept the key'; };
    try {
      this.unsaved = join(this.kept('unsaved'), this.unsaved);
      for (let turn = 0; turn < 6 && !done; turn++) {
        const { status, sha, books: there } = await this.newest();
        if (!there) { refused(status); break; }
        elsewhere ||= JSON.stringify(there) !== JSON.stringify(this.books); this.books = there;
        const mine = { ...this.unsaved };
        if (!Object.keys(mine).length) { done = true; break; }
        const books = Object.fromEntries(Object.entries(join(there, mine)).filter(([id, one]) => id in mine || !this.old(id, one)));
        const text = '{"books":{\n' + Object.keys(books).sort().map((id) => JSON.stringify(id) + ':' + JSON.stringify(books[id])).join(',\n') + '\n}}\n';
        const put = await this.call(this.file + '.json', 'application/vnd.github+json', { method: 'PUT', body: JSON.stringify({
          message: 'Requests', branch: 'main', content: btoa(Array.from(new TextEncoder().encode(text), (n) => String.fromCharCode(n)).join('')), ...(sha ? { sha } : {}) }) });
        if (put.ok) {
          this.books = books; done = true; this.unsaved = join(this.kept('unsaved'), this.unsaved);
          for (const [id, change] of Object.entries(mine)) if (JSON.stringify(this.unsaved[id]) === JSON.stringify(change)) delete this.unsaved[id];
        } else if (put.status === 409 || put.status === 422) await new Promise((r) => setTimeout(r, 200 + Math.random() * 600));
        else { refused(put.status); break; }
      }
    } catch { done = false; why = 'Not saved yet, what is on GitHub could not be read'; }
    this.busy = false; this.store('books'); this.store('unsaved'); this.changed(elsewhere);
    if (!done && !this.waiting()) why = 'Offline: as last seen';
    this.status(done && !this.waiting() ? 'Saved' : done ? 'Saving…' : why);
    if (this.again || (done && this.waiting())) { this.again = false; this.sync(); }
    else if (!done && this.waiting()) this.timer = setTimeout(() => this.sync(), 20000);
  }
}
