/* hardstuck.gg: League of Legends champion browser on Riot Data Dragon (no API key).
   Routes: #/  ·  #/champions?role=&diff=&sort=&q=  ·  #/champion/<id>?skin=<n>
   All text from the CDN is escaped (esc) or set with textContent; ability descriptions are
   converted from Riot's HTML to plain text (plain). */
(() => {
  "use strict";

  const DD = "https://ddragon.leagueoflegends.com";
  const ROLES = ["Assassin", "Fighter", "Mage", "Marksman", "Support", "Tank"];
  // role -> the champion on its card (home page)
  const ROLE_FACE = { Fighter: "Aatrox", Tank: "Leona", Mage: "Ahri", Assassin: "Akali", Marksman: "Jinx", Support: "Thresh" };
  const PLURAL = { Marksman: "Marksmen" };
  const plural = (r) => PLURAL[r] || r + "s";
  // how players write names in chat -> champion id
  const NICK = {"mf": "MissFortune", "j4": "JarvanIV", "jarvan4": "JarvanIV", "tf": "TwistedFate", "gp": "Gangplank", "lb": "Leblanc", "asol": "AurelionSol", "ww": "Warwick", "mundo": "DrMundo", "yi": "MasterYi", "tk": "TahmKench", "donger": "Heimerdinger", "k6": "Khazix", "wk": "MonkeyKing", "raka": "Soraka"};
  const DIFF = { low: [1, 3], moderate: [4, 7], high: [8, 10] };
  // 3D models: Khada's official free embed (https://modelviewer.lol/embed-a-model). Its ids are Riot's skin ids.
  // Terms: never cover or hide its watermark and bottom bar, load on request only.
  const KHADA = "https://modelviewer.lol";
  const app = document.getElementById("app");

  const state = { version: null, champs: null, list: [], details: new Map() };

  /* ---------- helpers ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const plain = (html) => {
    const withBreaks = String(html ?? "").replace(/<br\s*\/?>/gi, "\n");
    const doc = new DOMParser().parseFromString(withBreaks, "text/html");
    return (doc.body.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
  };
  const norm = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const diffLabel = (d) => (d <= 3 ? "Low" : d <= 7 ? "Medium" : "High");
  const img = {
    icon: (c) => `${DD}/cdn/${state.version}/img/champion/${c.image.full}`,
    splash: (id, n = 0) => `${DD}/cdn/img/champion/splash/${id}_${n}.jpg`,
    centered: (id, n = 0) => `${DD}/cdn/img/champion/centered/${id}_${n}.jpg`,
    tile: (id, n = 0) => `${DD}/cdn/img/champion/tiles/${id}_${n}.jpg`,
    spell: (f) => `${DD}/cdn/${state.version}/img/spell/${f}`,
    passive: (f) => `${DD}/cdn/${state.version}/img/passive/${f}`,
  };
  const shortPatch = (v) => v.split(".").slice(0, 2).join(".");
  const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(n < 10 ? 2 : 1).replace(/\.?0+$/, ""));

  async function getJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return res.json();
  }

  /* ---------- data ---------- */
  async function loadCore() {
    const versions = await getJSON(`${DD}/api/versions.json`);
    state.version = versions[0];
    const cacheKey = `hs:champions:${state.version}`;
    let data = null;
    try { data = JSON.parse(sessionStorage.getItem(cacheKey) || "null"); } catch { /* storage unavailable */ }
    if (!data) {
      data = (await getJSON(`${DD}/cdn/${state.version}/data/en_US/champion.json`)).data;
      try { sessionStorage.setItem(cacheKey, JSON.stringify(data)); } catch { /* quota: fine */ }
    }
    state.champs = data;
    state.list = Object.values(data).sort((a, b) => a.name.localeCompare(b.name));
    document.getElementById("footer-patch").textContent = `Patch ${state.version}.`;
  }

  async function loadDetail(id) {
    if (state.details.has(id)) return state.details.get(id);
    const d = (await getJSON(`${DD}/cdn/${state.version}/data/en_US/champion/${id}.json`)).data[id];
    // chroma entries (parentSkin) have no art of their own
    d.skins = d.skins.filter((s) => s.parentSkin === undefined);
    state.details.set(id, d);
    return d;
  }

  function searchChamps(q, limit = 8, nameOnly = false) {
    const n = norm(q);
    if (!n) return [];
    const nick = state.champs[NICK[n]], starts = nick ? [nick] : [], contains = [];
    for (const c of state.list) {
      if (c === nick) continue;
      const name = norm(c.name), id = norm(c.id);
      if (name.startsWith(n) || id.startsWith(n)) starts.push(c);
      else if (name.includes(n) || (!nameOnly && norm(c.title).includes(n))) contains.push(c);
    }
    return starts.concat(contains).slice(0, limit);
  }

  /* ---------- routing ---------- */
  function parseHash() {
    const raw = location.hash.replace(/^#/, "") || "/";
    const [path, query = ""] = raw.split("?");
    return { parts: path.split("/").filter(Boolean), params: new URLSearchParams(query) };
  }
  const go = (hash) => { location.hash = hash; };
  function setHashQuiet(hash) { history.replaceState(null, "", hash); }

  let firstRoute = true;
  let viewAbort = new AbortController(); // listeners on window/app are dropped when the view changes
  let lastRoute = null, lastRouteAt = 0; // null, so the first render is never taken for a repeat
  async function route() {
    // hashchange and popstate can both fire for one Back press: render once
    if (location.hash === lastRoute && performance.now() - lastRouteAt < 100) return;
    lastRoute = location.hash; lastRouteAt = performance.now();
    viewAbort.abort();
    viewAbort = new AbortController();
    const { parts, params } = parseHash();
    const view = parts[0] || "home";
    document.body.classList.toggle("is-home", view === "home");
    document.querySelectorAll("[data-nav]").forEach((a) => {
      if (a.dataset.nav === view || (view === "champion" && a.dataset.nav === "champions")) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    if (!state.champs) return;
    if (view === "home") renderHome();
    else if (view === "champions") renderGrid(params);
    else if (view === "champion" && parts[1]) await renderChampion(parts[1], params);
    else if (state.champs[parts[0]]) return setHashQuiet(`#/champion/${parts[0]}`), route(); // old #/Ahri links
    else renderNotFound(parts.join("/"));
    if (!firstRoute) {
      const h1 = app.querySelector("h1");
      if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
    }
    firstRoute = false;
  }

  /* ---------- combobox (hero + dialog) ---------- */
  let comboSeq = 0;
  function mountCombo(host, { floating = false, autofocus = false, onPick } = {}) {
    const uid = `combo-${++comboSeq}`;
    host.innerHTML = `
      <div class="combo ${floating ? "combo--floating" : ""}">
        <label class="visually-hidden" for="${uid}-input">Search champions by name</label>
        <div class="combo__field">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input class="combo__input" id="${uid}-input" type="search" autocomplete="off" spellcheck="false"
            placeholder="Type a champion's name" role="combobox" aria-autocomplete="list"
            aria-expanded="false" aria-controls="${uid}-list">
        </div>
        <ul class="combo__list" id="${uid}-list" role="listbox" aria-label="Matching champions" hidden></ul>
        <p class="visually-hidden" aria-live="polite" id="${uid}-status"></p>
      </div>`;
    const input = host.querySelector("input"), list = host.querySelector("ul"), status = host.querySelector("[aria-live]");
    let matches = [], active = -1;
    const pick = (c) => { onPick && onPick(c); go(`#/champion/${c.id}`); };
    const close = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); };
    const draw = () => {
      const q = input.value.trim();
      if (!q) { close(); status.textContent = ""; return; }
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
      if (!matches.length) {
        list.innerHTML = `<li class="combo__empty" role="presentation">No champion matches "${esc(q)}". Check the spelling or <a href="#/champions">browse all</a>.</li>`;
        input.removeAttribute("aria-activedescendant");
        status.textContent = "No matches";
        return;
      }
      list.innerHTML = matches.map((c, i) => `
        <li class="combo__option" role="option" id="${uid}-opt-${i}" aria-selected="${i === active}" data-id="${esc(c.id)}">
          <img src="${img.icon(c)}" alt="" width="36" height="36" loading="lazy">
          <span><span class="name">${esc(c.name)}</span></span>
          <span class="meta">${esc(c.tags.join(", "))}</span>
        </li>`).join("");
      if (active >= 0) input.setAttribute("aria-activedescendant", `${uid}-opt-${active}`);
      else input.removeAttribute("aria-activedescendant");
      status.textContent = `${matches.length} ${matches.length === 1 ? "champion" : "champions"} found`;
    };
    input.addEventListener("input", () => { matches = searchChamps(input.value); active = matches.length ? 0 : -1; draw(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && matches.length) { active = (active + 1) % matches.length; draw(); e.preventDefault(); }
      else if (e.key === "ArrowUp" && matches.length) { active = (active - 1 + matches.length) % matches.length; draw(); e.preventDefault(); }
      else if (e.key === "Enter" && active >= 0) { e.preventDefault(); pick(matches[active]); }
      else if (e.key === "Escape" && !list.hidden) { e.stopPropagation(); input.value = ""; close(); }
    });
    list.addEventListener("mousedown", (e) => e.preventDefault()); // keep focus in the input
    list.addEventListener("click", (e) => { const o = e.target.closest("[data-id]"); if (o) pick(state.champs[o.dataset.id]); });
    if (floating) input.addEventListener("blur", () => setTimeout(close, 120));
    input.addEventListener("focus", () => { if (input.value.trim()) draw(); });
    if (autofocus) setTimeout(() => input.focus(), 50);
    return input;
  }

  /* search dialog, opened by the header button or "/" */
  let dialog;
  function openSearch() {
    const el = document.getElementById("search-dialog");
    if (!window.bootstrap) return go("#/champions");
    dialog = dialog || new bootstrap.Modal(el);
    const input = mountCombo(document.getElementById("search-dialog-body"), { onPick: () => dialog.hide() });
    const hint = document.createElement("div");
    hint.className = "combo__hint";
    hint.innerHTML = `<span><kbd>↑</kbd> <kbd>↓</kbd> to move</span><span><kbd>Enter</kbd> to open</span><span><kbd>Esc</kbd> to close</span>`;
    document.getElementById("search-dialog-body").appendChild(hint);
    el.addEventListener("shown.bs.modal", () => input.focus(), { once: true });
    dialog.show();
    input.focus();
  }
  document.getElementById("search-trigger").addEventListener("click", openSearch);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t.closest("input, textarea, select, [contenteditable]")) return;
    e.preventDefault();
    const hero = document.querySelector("#front-search input"); // the home page has its own search field
    if (hero) hero.focus(); else openSearch();
  });

  const kitHTML = (d) => d.spells.map((s, i) => `<li><img src="${img.spell(s.image.full)}" alt="${esc("QWER"[i] + ": " + s.name)}" width="64" height="64"><b aria-hidden="true">${"QWER"[i]}</b></li>`).join("");
  const kitEmpty = "<li></li><li></li><li></li><li></li>";
  const roleCount = (r) => state.list.filter((c) => c.tags.includes(r)).length;
  const isPhone = () => matchMedia("(max-width: 767.98px)").matches;
  function swapArt(el, url, stillWanted) {
    el.classList.add("is-swapping");
    const pre = new Image();
    pre.onload = pre.onerror = () => { if (stillWanted()) { el.src = url; el.classList.remove("is-swapping"); } };
    pre.src = url;
  }

  /* ---------- home: search on top, one tall card per role ---------- */
  function renderHome() {
    document.title = "hardstuck.gg · League of Legends champion browser";
    app.innerHTML = `
      <section class="front on-dark" aria-labelledby="front-title">
        <div class="wrap front__top">
          <h1 id="front-title">Who are you up against?</h1>
          <div class="front__search" id="front-search"></div>
        </div>
        <h2 class="visually-hidden">Champions by role</h2>
        <div class="lineup">
          ${Object.entries(ROLE_FACE).map(([r, id]) => `
            <a class="lineup__card" href="#/champions?role=${r}">
              <img src="${img.centered(id)}" alt="" width="1280" height="720">
              <span class="lineup__label"><strong>${plural(r)}</strong> <span class="num">${roleCount(r)} champions</span></span>
            </a>`).join("")}
        </div>
      </section>`;
    mountCombo(document.getElementById("front-search"), { floating: true });
    window.scrollTo(0, 0);
  }

  /* ---------- champions grid ---------- */
  function readFilters(params) {
    return {
      role: ROLES.includes(params.get("role")) ? params.get("role") : "",
      diff: DIFF[params.get("diff")] ? params.get("diff") : "",
      sort: ["name", "diff-asc", "diff-desc"].includes(params.get("sort")) ? params.get("sort") : "name",
      q: params.get("q") || "",
    };
  }
  function filtersHash(f) {
    const p = new URLSearchParams();
    if (f.role) p.set("role", f.role);
    if (f.diff) p.set("diff", f.diff);
    if (f.sort !== "name") p.set("sort", f.sort);
    if (f.q) p.set("q", f.q);
    const s = p.toString();
    return `#/champions${s ? "?" + s : ""}`;
  }
  function applyFilters(f) {
    const n = norm(f.q);
    let list = state.list.filter((c) =>
      (!f.role || c.tags.includes(f.role)) &&
      (!f.diff || (c.info.difficulty >= DIFF[f.diff][0] && c.info.difficulty <= DIFF[f.diff][1])) &&
      (!n || norm(c.name).includes(n) || norm(c.id).includes(n) || c.id === NICK[n]));
    if (f.sort === "diff-asc") list = list.sort((a, b) => a.info.difficulty - b.info.difficulty || a.name.localeCompare(b.name));
    if (f.sort === "diff-desc") list = list.sort((a, b) => b.info.difficulty - a.info.difficulty || a.name.localeCompare(b.name));
    return list;
  }

  function renderGrid(params) {
    const f = readFilters(params);
    state.roster = filtersHash(f); // the champion page links back to this
    const heading = () => (f.role ? plural(f.role) : "All champions");
    document.title = `${heading()} · hardstuck.gg`;
    app.innerHTML = `
      <div class="select">
        <div class="select__main">
          <div class="select__head"><h1 id="grid-title">${esc(heading())}</h1><p id="result-count" class="num" role="status"></p><button type="button" class="linkish" id="clear-filters" hidden>Clear filters</button></div>
          <form id="filters" class="filters" role="search" onsubmit="return false">
            <label class="visually-hidden" for="grid-q">Name</label>
            <input class="field" id="grid-q" type="search" autocomplete="off" placeholder="Type a champion's name" value="${esc(f.q)}">
            <label class="visually-hidden" for="grid-diff">Difficulty</label>
            <select class="field" id="grid-diff">
              ${[["", "Any difficulty"], ["low", "Low difficulty"], ["moderate", "Medium difficulty"], ["high", "High difficulty"]].map(([v, t]) => `<option value="${v}" ${f.diff === v ? "selected" : ""}>${t}</option>`).join("")}
            </select>
            <label class="visually-hidden" for="grid-sort">Sort</label>
            <select class="field" id="grid-sort">
              ${[["name", "Name A to Z"], ["diff-asc", "Easiest first"], ["diff-desc", "Hardest first"]].map(([v, t]) => `<option value="${v}" ${f.sort === v ? "selected" : ""}>${t}</option>`).join("")}
            </select>
            <div class="roles" id="roles" role="group" aria-label="Role">
              ${["", ...Object.keys(ROLE_FACE)].map((r) => `<button type="button" class="role-btn" data-role="${r}" aria-pressed="${f.role === r}">${r ? plural(r) : "All"}</button>`).join("")}
            </div>
          </form>
          <h2 class="visually-hidden">Results</h2>
          <div id="grid"></div>
        </div>
        <aside class="pick on-dark" id="pick" aria-label="Preview"></aside>
      </div>`;
    const grid = document.getElementById("grid"), pick = document.getElementById("pick"), q = document.getElementById("grid-q");

    /* preview: follows the mouse or keyboard focus; a click opens the champion */
    let picked = null, timer;
    const preview = (id) => {
      if (!id || picked === id || getComputedStyle(pick).display === "none") return;
      picked = id;
      const c = state.champs[id];
      grid.querySelectorAll(".face").forEach((a) => a.classList.toggle("is-shown", a.dataset.id === id));
      pick.innerHTML = `<img class="pick__art" src="${img.centered(id)}" alt="" width="1280" height="720">
        <div class="pick__body"><h2>${esc(c.name)}</h2><p>${esc(c.title)}</p><ul class="kit" aria-label="Abilities">${kitEmpty}</ul>
        <a class="btn btn-sun" href="#/champion/${esc(id)}">See the full kit</a></div>`;
      loadDetail(id).then((d) => { if (picked === id && pick.isConnected) pick.querySelector(".kit").innerHTML = kitHTML(d); }).catch(() => {});
    };
    const wait = (e) => { const a = e.target.closest(".face"); clearTimeout(timer); if (a) timer = setTimeout(preview, e.type === "focusin" ? 0 : 200, a.dataset.id); };
    grid.addEventListener("mouseover", wait);
    grid.addEventListener("mouseleave", () => clearTimeout(timer));
    grid.addEventListener("focusin", wait);

    const draw = () => {
      const list = applyFilters(f);
      document.getElementById("clear-filters").hidden = !(f.role || f.diff || f.q);
      document.getElementById("result-count").innerHTML = `${list.length}${list.length < state.list.length ? ` of ${state.list.length}` : ""}<span class="visually-hidden"> champions</span>`;
      grid.innerHTML = list.length
        ? `<ul class="faces">${list.map((c) => `<li><a class="face" data-id="${esc(c.id)}" href="#/champion/${esc(c.id)}"><span class="face__img"><img src="${img.icon(c)}" alt="" width="120" height="120" loading="lazy"></span><span class="face__name">${esc(c.name)}</span></a></li>`).join("")}</ul>`
        : `<div class="empty"><h2>Nobody matches</h2><p>${f.q ? `There's no "${esc(f.q)}"${f.role ? ` among ${esc(plural(f.role).toLowerCase())}` : ""}${f.diff ? " at that difficulty" : ""}. ` : ""}Try another name, or clear the filters.</p><button type="button" class="btn btn-ink" data-clear>Clear filters</button></div>`;
      picked = null;
      if (list.length) preview(list[0].id);
    };
    const update = (patch, push) => {
      Object.assign(f, patch);
      const hash = state.roster = filtersHash(f);
      if (push) history.pushState(null, "", hash); else setHashQuiet(hash);
      document.getElementById("grid-title").textContent = heading();
      document.title = `${heading()} · hardstuck.gg`;
      app.querySelectorAll(".role-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.role === f.role)));
      draw();
    };
    q.addEventListener("input", () => update({ q: q.value.trim() }));
    q.addEventListener("keydown", (e) => { // Enter opens the only match
      const only = grid.querySelectorAll(".face");
      if (e.key === "Enter" && only.length === 1) go(only[0].getAttribute("href"));
    });
    document.getElementById("roles").addEventListener("click", (e) => { const b = e.target.closest("[data-role]"); if (b) update({ role: b.dataset.role }, true); });
    document.getElementById("grid-diff").addEventListener("change", (e) => update({ diff: e.target.value }, true));
    document.getElementById("grid-sort").addEventListener("change", (e) => update({ sort: e.target.value }));
    app.addEventListener("click", (e) => {
      if (!e.target.closest("[data-clear], #clear-filters")) return;
      q.value = ""; document.getElementById("grid-diff").value = "";
      update({ q: "", role: "", diff: "" }, true);
      q.focus();
    }, { signal: viewAbort.signal });
    draw();
    window.scrollTo(0, 0);
  }

  /* ---------- champion page: kit on the left, the whole splash art on the right, skins under it ---------- */
  async function renderChampion(id, params) {
    const base = state.champs[id];
    if (!base) return renderNotFound(id);
    document.title = `${base.name}, ${base.title} · hardstuck.gg`;
    app.innerHTML = `<section class="champ on-dark"><div class="champ__info"><h1>${esc(base.name)}</h1><p class="champ__title">${esc(base.title)}</p><div class="skel" style="height:300px"></div></div><div class="champ__side"><div class="stage"></div></div></section>`;
    app.setAttribute("aria-busy", "true");
    window.scrollTo(0, 0);
    let c;
    try {
      c = await loadDetail(id);
    } catch (err) {
      app.removeAttribute("aria-busy");
      app.innerHTML = `<div class="wrap"><div class="empty" role="alert"><h1>Couldn't load ${esc(base.name)}</h1>
        <p>Riot's data service didn't respond (${esc(err.message)}). Check your connection and try again.</p>
        <button type="button" class="btn btn-ink" id="retry">Try again</button></div></div>`;
      document.getElementById("retry").addEventListener("click", () => renderChampion(id, params));
      return;
    }
    if (parseHash().parts[1] !== id) return; // user navigated away while loading
    app.removeAttribute("aria-busy");

    const idx = state.list.findIndex((x) => x.id === id);
    const prev = state.list[(idx - 1 + state.list.length) % state.list.length];
    const next = state.list[(idx + 1) % state.list.length];
    let skin = c.skins.find((s) => s.num === (+params.get("skin") || 0)) || c.skins[0];
    const skinName = (s) => (s.num ? s.name : `Classic ${c.name}`);
    const abilities = [
      { key: "P", name: c.passive.name, desc: plain(c.passive.description), icon: img.passive(c.passive.image.full) },
      ...c.spells.map((s, i) => ({
        key: "QWER"[i], name: s.name, desc: plain(s.description), icon: img.spell(s.image.full),
        cooldown: s.cooldownBurn, cost: s.costBurn !== "0" ? s.costBurn : "", range: s.rangeBurn,
      })),
    ];
    const st = c.stats;
    const stats = [
      ["Health", st.hp, st.hpperlevel], ["Armor", st.armor, st.armorperlevel],
      ["Magic resist", st.spellblock, st.spellblockperlevel], ["Attack damage", st.attackdamage, st.attackdamageperlevel],
      ["Move speed", st.movespeed, 0], ["Attack range", st.attackrange, 0],
    ];
    const tipList = (list) => `<ul>${list.map((x) => `<li>${esc(plain(x))}</li>`).join("")}</ul>`;
    const cameFrom = readFilters(new URLSearchParams((state.roster || "").split("?")[1]));
    const backLabel = cameFrom.role ? plural(cameFrom.role) : cameFrom.q || cameFrom.diff ? "Back to results" : "All champions";
    const artOf = (s) => (isPhone() ? img.centered(id, s.num) : img.splash(id, s.num));

    app.innerHTML = `
      <section class="champ on-dark" aria-labelledby="champ-name">
        <div class="champ__info">
          <div class="champ__bar">
            <a class="champ__back" href="${esc(state.roster || "#/champions")}"><i class="bi bi-arrow-left" aria-hidden="true"></i>${esc(backLabel)}</a>
            <a class="btn btn-ghost btn-square" href="#/champion/${esc(prev.id)}" aria-label="Previous champion: ${esc(prev.name)}"><i class="bi bi-chevron-left" aria-hidden="true"></i></a>
            <a class="btn btn-ghost btn-square" href="#/champion/${esc(next.id)}" aria-label="Next champion: ${esc(next.name)}"><i class="bi bi-chevron-right" aria-hidden="true"></i></a>
          </div>
          <h1 id="champ-name" class="${c.name.length > 9 ? "is-long" : ""}">${esc(c.name)}</h1>
          <p class="champ__title">${esc(c.title[0].toUpperCase() + c.title.slice(1))}. ${c.tags.map((t) => `<a href="#/champions?role=${esc(t)}">${esc(t)}</a>`).join(" and ")}, ${diffLabel(c.info.difficulty).toLowerCase()} difficulty.</p>
          <h2 class="visually-hidden">Abilities</h2>
          <div class="keycaps" role="tablist" aria-label="Abilities">
            ${abilities.map((a) => `<button class="keycap" type="button" role="tab" id="tab-${a.key}" aria-controls="ability-panel" aria-label="${a.key === "P" ? "Passive" : a.key}: ${esc(a.name)}"><img src="${a.icon}" alt="" width="64" height="64"><span aria-hidden="true">${a.key}</span></button>`).join("")}
          </div>
          <div class="ability" id="ability-panel" role="tabpanel" tabindex="0"></div>
          ${c.enemytips.length ? `<section class="tips tips--against"><h2>Playing against ${esc(c.name)}</h2>${tipList(c.enemytips)}</section>` : `<section class="tips tips--against"><h2>When are their abilities back?</h2>
            <dl class="cooldowns">${abilities.slice(1).filter((a) => a.cooldown !== "0").map((a) => `<div><dt><kbd>${a.key}</kbd></dt><dd>${esc(a.cooldown)} s</dd></div>`).join("")}</dl>
            <p>Riot hasn't written counter tips for ${esc(c.name)}.</p></section>`}
        </div>
        <div class="champ__side">
          <div class="stage" id="stage"><img id="art" src="${artOf(skin)}" alt="" width="1215" height="717" fetchpriority="high"></div>
          <div class="champ__controls">
            <p aria-live="polite"><strong id="skin-name"></strong> <span class="num" id="skin-count"></span></p>
            ${c.skins.length > 1 ? `<div class="champ__step"><button type="button" class="btn btn-ghost btn-square" data-step="-1" aria-label="Previous skin"><i class="bi bi-chevron-left" aria-hidden="true"></i></button><button type="button" class="btn btn-ghost btn-square" data-step="1" aria-label="Next skin"><i class="bi bi-chevron-right" aria-hidden="true"></i></button></div>` : ""}
            <a class="champ__out" id="stage-link" target="_blank" rel="noopener"></a>
            <div class="switch" role="group" aria-label="Show skin as"><button type="button" id="as-art" aria-pressed="true">Splash art</button><button type="button" id="as-3d" aria-pressed="false">3D model</button></div>
          </div>
          <div class="skins" id="skins-track" role="group" aria-label="Skins">
            ${c.skins.map((s) => `<button type="button" class="skin" data-num="${s.num}" aria-pressed="${s === skin}" aria-label="${esc(skinName(s))}" title="${esc(skinName(s))}"><img src="${img.tile(id, s.num)}" alt="" width="76" height="76" loading="lazy"></button>`).join("")}
          </div>
        </div>
      </section>

      <div class="wrap facts">
        <section aria-labelledby="stats-title">
          <h2 id="stats-title">Level 1 stats</h2>
          <dl class="stats">${stats.map(([label, v, per]) => `<div><dt>${label}</dt><dd>${fmt(v)}${per ? ` <small>+${fmt(per)} a level</small>` : ""}</dd></div>`).join("")}</dl>
        </section>
        ${c.allytips.length ? `<section class="tips"><h2>Playing as ${esc(c.name)}</h2>${tipList(c.allytips)}</section>` : ""}
        <section class="lore" aria-labelledby="lore-title"><h2 id="lore-title">Lore</h2><p>${esc(plain(c.lore))}</p></section>
      </div>`;

    /* abilities: roving tabindex tablist */
    const tabs = [...app.querySelectorAll(".keycap")], panel = document.getElementById("ability-panel");
    const showAbility = (i, focus) => {
      const a = abilities[i], facts = [];
      tabs.forEach((t, j) => { t.setAttribute("aria-selected", String(j === i)); t.tabIndex = j === i ? 0 : -1; });
      panel.setAttribute("aria-labelledby", `tab-${a.key}`);
      if (a.cooldown && a.cooldown !== "0") facts.push(["Cooldown", `${a.cooldown} s`]);
      if (a.cost) facts.push(["Cost", `${a.cost} ${c.partype && c.partype !== "None" ? c.partype : ""}`]);
      if (a.range && !/^(0|25000|30000)$/.test(a.range)) facts.push(["Range", a.range]);
      panel.innerHTML = `<h3>${esc(a.name)}</h3>
        <ul class="ability__facts">${a.key === "P" ? "<li>Passive, always on</li>" : ""}${facts.map(([k, v]) => `<li>${k} <strong>${esc(v)}</strong></li>`).join("")}</ul>
        <p class="ability__desc">${esc(a.desc)}</p>`;
      if (focus) tabs[i].focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => showAbility(i));
      t.addEventListener("keydown", (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        const to = step ? (i + step + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
        if (to >= 0) { e.preventDefault(); showAbility(to, true); }
      });
    });
    showAbility(1);

    /* stage: splash art, or the Khada 3D embed */
    const stage = document.getElementById("stage"), track = document.getElementById("skins-track"), link = document.getElementById("stage-link");
    let in3d = false;
    const drawStage = () => {
      const name = skinName(skin);
      document.getElementById("skin-name").textContent = name;
      document.getElementById("skin-count").textContent = c.skins.length > 1 ? `${c.skins.indexOf(skin) + 1} of ${c.skins.length}` : "";
      document.getElementById("as-art").setAttribute("aria-pressed", String(!in3d));
      document.getElementById("as-3d").setAttribute("aria-pressed", String(in3d));
      stage.classList.toggle("is-3d", in3d);
      const out = `<span class="visually-hidden"> (opens in a new tab)</span><i class="bi bi-box-arrow-up-right" aria-hidden="true"></i>`;
      if (in3d) {
        stage.innerHTML = `<img src="${artOf(skin)}" alt="" class="is-behind"><div class="stage__wait"><p class="m-0" role="status">Loading the 3D model. This can take 20 seconds.</p></div>
          <iframe src="${KHADA}/embed?id=${encodeURIComponent(skin.id)}&dark=true&background=0d1a2b" title="${esc(name)}, 3D model. Drag to turn it." allow="fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
        link.href = `${KHADA}/model-viewer?id=${encodeURIComponent(skin.id)}`;
        link.innerHTML = `3D by Khada${out}`;
        const frame = stage.querySelector("iframe"), wait = stage.querySelector(".stage__wait p");
        const slow = setTimeout(() => { if (wait.isConnected) wait.textContent = "Khada isn't answering. Go back to the splash art, or try again later."; }, 25000);
        frame.addEventListener("load", () => clearTimeout(slow), { once: true });
      } else {
        const art = document.getElementById("art"), now = skin;
        if (art) swapArt(art, artOf(skin), () => skin === now && !in3d);
        else stage.innerHTML = `<img id="art" src="${artOf(skin)}" alt="" width="1215" height="717">`;
        document.getElementById("art").alt = `${name} splash art`;
        link.href = img.splash(id, skin.num);
        link.innerHTML = `Full size${out}`;
      }
    };
    // on small screens the stage can be off screen when a skin or 3D is picked
    const showStage = () => { if (stage.getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
    const setMode = (on) => { if (in3d !== on) { in3d = on; drawStage(); showStage(); } };
    document.getElementById("as-art").addEventListener("click", () => setMode(false));
    document.getElementById("as-3d").addEventListener("click", () => setMode(true));
    const pickSkin = (b) => {
      const s = b && c.skins.find((x) => x.num === +b.dataset.num);
      if (!s || s === skin) return;
      skin = s;
      track.querySelectorAll(".skin").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      track.scrollLeft = b.offsetLeft - track.offsetLeft - (track.clientWidth - b.offsetWidth) / 2;
      drawStage();
      showStage();
      setHashQuiet(`#/champion/${id}${s.num ? `?skin=${s.num}` : ""}`);
    };
    track.addEventListener("click", (e) => pickSkin(e.target.closest(".skin")));
    app.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => {
      const all = [...track.querySelectorAll(".skin")], at = all.findIndex((x) => x.getAttribute("aria-pressed") === "true");
      pickSkin(all[(at + +b.dataset.step + all.length) % all.length]);
    }));
    // a skin listed without art: drop its card instead of showing a broken image
    track.querySelectorAll("img").forEach((im) => im.addEventListener("error", () => im.closest(".skin").remove(), { once: true }));
    if (skin.num) { const b = track.querySelector('[aria-pressed="true"]'); track.scrollLeft = b.offsetLeft - track.offsetLeft; }
    drawStage();
  }

  /* ---------- not found / fatal ---------- */
  function renderNotFound(what) {
    const guesses = searchChamps(what.replace(/^champion\//, ""), 4);
    document.title = "Not found · hardstuck.gg";
    app.innerHTML = `<div class="wrap"><div class="empty"><h1>No page for "${esc(what)}"</h1>
      <p>The link may be mistyped.${guesses.length ? ` Did you mean ${guesses.map((g) => `<a href="#/champion/${esc(g.id)}">${esc(g.name)}</a>`).join(", ")}?` : ""}</p>
      <a class="btn btn-ink" href="#/champions">See all champions</a></div></div>`;
  }

  function renderFatal(err) {
    app.innerHTML = `<div class="wrap"><div class="empty" role="alert"><h1>Couldn't reach Riot's champion data</h1>
      <p>Everything here loads live from Riot, so it needs an internet connection (${esc(err.message)}).</p>
      <button type="button" class="btn btn-ink" id="retry-core">Try again</button></div></div>`;
    document.getElementById("retry-core").addEventListener("click", boot);
  }

  function renderBootSkeleton() {
    app.innerHTML = `<div class="on-dark front" aria-busy="true"><div class="wrap front__top"><p role="status">Loading champions…</p><div class="skel" style="height:140px;width:min(560px,100%)"></div></div></div>`;
  }

  /* ---------- boot ---------- */
  async function boot() {
    renderBootSkeleton();
    try {
      await loadCore();
    } catch (err) {
      return renderFatal(err);
    }
    route();
  }
  window.addEventListener("hashchange", route);
  window.addEventListener("popstate", route);
  boot();
})();
