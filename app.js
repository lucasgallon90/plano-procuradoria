/* Prumo — app local, sem servidor. Progresso no aparelho. */
(function () {
  "use strict";

  const PLAN_SAVE_KEY = "pp1108.v1.planoSalvo";
  let D = window.PLANO;
  let D_COPIA = false, D_COPIA_DATA = "";
  if (!D || !Array.isArray(D.dias)) {
    try {
      const raw = JSON.parse(localStorage.getItem(PLAN_SAVE_KEY) || "null");
      if (raw && raw.plano && Array.isArray(raw.plano.dias)) { D = raw.plano; D_COPIA = true; D_COPIA_DATA = raw.salvoEm || ""; }
    } catch (e) {}
  }
  if (!D || !Array.isArray(D.dias)) {
    const v = document.getElementById("view");
    if (v) v.innerHTML = '<div class="card" style="padding:20px"><h2>Não consegui carregar o cronograma.</h2>' +
      '<p class="b-text">Verifique a conexão e tente de novo.</p>' +
      '<div class="btn-row"><button class="btn primary" type="button" onclick="location.reload()">Tentar de novo</button></div></div>';
    return;
  }
  try { localStorage.setItem(PLAN_SAVE_KEY, JSON.stringify({ salvoEm: new Date().toISOString().slice(0, 10), plano: D })); } catch (e) {}
  const DAYS = D.dias;
  const META = D.meta;
  const PROVA = new Date(META.prova + "T00:00:00");
  const KEY = "pp1108.v1";
  const CAXIAS = "caxias-procuradoria-2027";
  const ACTIVE_KEY = KEY + ".concurso";
  const CONC = { list: [], active: null };
  const concKey = (slug) => (slug === CAXIAS ? KEY : KEY + ".c." + slug);
  const savedConcurso = () => { try { return localStorage.getItem(ACTIVE_KEY) || ""; } catch (e) { return ""; } };
  const api = (path) => CONC.active ? path + (path.indexOf("?") >= 0 ? "&" : "?") + "concurso=" + encodeURIComponent(CONC.active) : path;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const iso = (d) => {
    const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4);
    return z.toISOString().slice(0, 10);
  };
  const todayISO = () => iso(new Date());
  const parseISO = (s) => new Date(s + "T00:00:00");
  const br = (s) => {
    const d = parseISO(s);
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  };
  const longDate = (s) => {
    const d = parseISO(s);
    return d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
  };
  const DOW = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const dowShort = (s) => DOW[parseISO(s).getDay()];
  const ICON = {
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l6 6L20 6"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
    print: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/></svg>',
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h5v18H6a2 2 0 0 1-2-2z"/><path d="M13 3h5a2 2 0 0 1 2 2v16h-7"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>',
  };

  /* ---------------- state ---------------- */
  const blank = () => ({ done: {}, notes: {}, errors: [], checkin: {}, sim: {}, lessons: {}, simPicks: {}, sugestoes: [], timer: null, ts: { progress: {}, errors: {}, sims: {} } });
  let S = blank();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) S = Object.assign(blank(), JSON.parse(raw));
  } catch (e) {}
  const save = () => {
    try { localStorage.setItem(concKey(CONC.active || CAXIAS), JSON.stringify(S)); } catch (e) {}
  };

  function loadStateFor(slug) {
    try {
      const raw = localStorage.getItem(concKey(slug));
      if (raw) return Object.assign(blank(), JSON.parse(raw));
    } catch (e) {}
    return blank();
  }

  function skeletonHTML() {
    return '<div class="card" style="padding:16px"><div class="skeleton-card"></div><div class="skeleton-card"></div><div class="skeleton-card"></div></div>';
  }

  function emptyHojeHTML() {
    const cur = CONC.list.find((c) => c.slug === CONC.active);
    return '<div class="card hero" style="margin-bottom:16px"><p class="kicker">Concurso</p><h2>' + esc(cur ? cur.name : "Concurso") + "</h2>" +
      '<p class="goals">Sem aula publicada para este concurso.</p>' +
      (CONC.list.length > 1 ? '<div class="btn-row"><button class="btn" type="button" data-conc-open="1">Trocar de concurso</button></div>' : "") + "</div>";
  }

  function renderConcBlock() {
    let el = $("#concBlock");
    if (!CONC.list || CONC.list.length < 2 || !CONC.active) {
      if (el) el.remove();
      const d = $("#concSheet");
      if (d) d.remove();
      return;
    }
    if (!el) {
      const brand = document.querySelector(".brand");
      if (!brand) return;
      brand.insertAdjacentHTML("afterend", '<div class="conc-block" id="concBlock"><span class="conc-label">Concurso</span>' +
        '<button class="conc-btn" type="button" data-conc-open="1"><span class="conc-main"><strong id="concName"></strong><span id="concDate"></span></span>' +
        '<span class="conc-go">Trocar <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span></button></div>');
      el = $("#concBlock");
    }
    if (!document.getElementById("concSheet")) {
      document.querySelector(".app").insertAdjacentHTML("afterend", '<dialog class="sheet conc-sheet" id="concSheet" aria-labelledby="concSheetTitle">' +
        '<div class="sheet-head"><button class="icon-btn" type="button" data-conc-close="1" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '<div><h2 id="concSheetTitle">Trocar de concurso</h2><p class="lesson-sub">Seu progresso fica salvo em cada concurso.</p><p class="mini" id="concCount"></p></div></div>' +
        '<div class="sheet-body"><div id="concList"></div><div class="btn-row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" type="button" data-conc-close="1">Fechar</button></div></div></dialog>');
    }
    const cur = CONC.list.find((c) => c.slug === CONC.active);
    $("#concName").textContent = cur ? cur.name : "Concurso";
    $("#concDate").textContent = cur && cur.exam_date ? "Prova " + br(cur.exam_date) : "";
    el.querySelector("[data-conc-open]").setAttribute("aria-label", "Concurso ativo: " + (cur ? cur.name : "") + ". Trocar de concurso.");
  }

  function concRowsHTML() {
    return CONC.list.map((c) => {
      const cur = c.slug === CONC.active;
      return '<button type="button" class="conc-row' + (cur ? " is-current" : "") + '" data-conc-pick="' + esc(c.slug) + '" data-conc-row="' + esc(c.slug) + '" aria-current="' + (cur ? "true" : "false") + '">' +
        '<span class="conc-main"><strong>' + esc(c.name) + "</strong>" +
        "<span>" + esc([c.orgao, c.banca].filter(Boolean).join(" · ")) + "</span>" +
        "<span>" + (c.status && c.status !== "active" ? "Encerrado" : c.exam_date ? "Prova " + br(c.exam_date) : "") + "</span>" +
        '<span class="conc-flags"></span></span>' + (cur ? '<span class="conc-check">✓</span>' : "") + "</button>";
    }).join("");
  }

  function openConcSheet() {
    const dlg = $("#concSheet");
    if (!dlg) return;
    $("#concCount").textContent = CONC.list.length + " concursos";
    $("#concList").innerHTML = concRowsHTML();
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    CONC.list.forEach(async (c) => {
      if (c.slug === CONC.active) return;
      try {
        const r = await fetch("/api/app?action=lesson&date=" + encodeURIComponent(todayISO()) + "&concurso=" + encodeURIComponent(c.slug), { headers: { accept: "application/json" } });
        const d = r.ok ? await r.json() : null;
        if (d && !d.prepared) {
          const f = document.querySelector('[data-conc-row="' + c.slug + '"] .conc-flags');
          if (f) f.innerHTML = '<span class="conc-badge">Sem aula hoje</span>';
        }
      } catch (e) {}
    });
  }

  function closeConcSheet() {
    const d = $("#concSheet");
    if (d && d.open) d.close();
    const o = document.querySelector("[data-conc-open]");
    if (o) o.focus();
  }

  function hasOpenSim() {
    return !!(S.timer && String(S.timer.k).indexOf("sim:") === 0 && S.simPicks && Object.keys(S.simPicks).length > 0);
  }

  let pendingSwitch = null;

  function requestSwitch(slug) {
    if (!slug || slug === CONC.active) { closeConcSheet(); return; }
    if (hasOpenSim()) {
      closeConcSheet();
      pendingSwitch = slug;
      const d = $("#simSwitch");
      if (d && d.showModal) d.showModal();
      return;
    }
    doSwitch(slug);
  }

  async function doSwitch(slug) {
    const prev = CONC.active;
    closeConcSheet();
    if (sheet.open) closeSheet();
    closeMenu();
    save();
    view.innerHTML = skeletonHTML();
    try {
      const r = await fetch("/api/app?action=state&concurso=" + encodeURIComponent(slug), { headers: { accept: "application/json" } });
      if (!r.ok) throw new Error("switch");
      const data = await r.json();
      CONC.active = slug;
      try { localStorage.setItem(ACTIVE_KEY, slug); } catch (e) {}
      S = loadStateFor(slug);
      applyRemote(data);
      save();
      renderChrome();
      renderConcBlock();
      viewName = "hoje";
      go("hoje");
      setSyncState("Concurso trocado");
    } catch (err) {
      CONC.active = prev;
      try { localStorage.setItem(ACTIVE_KEY, prev); } catch (e) {}
      view.innerHTML = '<div class="card" style="padding:20px"><h2>Não consegui trocar de concurso</h2><p class="b-text">Você continua no concurso atual. Tente de novo em instantes.</p><div class="btn-row"><button class="btn" data-nav="hoje">Voltar</button></div></div>';
    }
  }

  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : "e-" + Date.now() + "-" + Math.random().toString(16).slice(2));
  S.ts = S.ts || { progress: {}, errors: {}, sims: {} };
  S.simPicks = S.simPicks || {};
  S.ts.progress = S.ts.progress || {};
  S.ts.errors = S.ts.errors || {};
  S.ts.sims = S.ts.sims || {};
  let migrated = false;
  S.errors.forEach((e) => {
    if (!e.ts) { e.ts = Date.now(); migrated = true; }
    if (!e.id || !/^[0-9a-f-]{36}$/i.test(e.id)) { e.id = newId(); migrated = true; }
  });
  if (migrated) save();

  const key = (d, i) => d + "#" + i;
  const hms = (secs) => {
    const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
    return h + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  };
  const dayByDate = (isoStr) => DAYS.find((x) => x.data === isoStr);
  const activeDay = () => {
    const t = todayISO();
    return dayByDate(t) || DAYS.find((x) => x.data >= t) || DAYS[DAYS.length - 1];
  };
  const totalBlocks = () => DAYS.reduce((n, d) => n + d.blocks.length, 0);
  const doneCount = (d) => d.blocks.filter((_, i) => S.done[key(d.data, i)]).length;
  const pct = (d) => (S.checkin[d.data] ? 100 : (d.blocks.length ? Math.round((doneCount(d) / d.blocks.length) * 100) : 0));
  const isDayDone = (d) => S.checkin[d.data] || (d.blocks.length > 0 && doneCount(d) === d.blocks.length);
  const overall = () => Math.round((Object.keys(S.done).filter((k) => S.done[k]).length / totalBlocks()) * 100);
  const daysLeft = () => Math.max(0, Math.ceil((PROVA - new Date()) / 864e5));

  /* ---------------- planos do cronograma ---------------- */
  const PLANOS = Array.isArray(META.planos) ? META.planos : [];
  const PLANO_ATIVO = PLANOS.find((p) => p.ativo) || null;
  const PLAN_VIEW_KEY = KEY + ".planoView";
  const planNavegavel = () => PLANOS.filter((p) => p.navegavel !== false);
  const planStorage = () => { try { return localStorage.getItem(PLAN_VIEW_KEY) || "ativo"; } catch (e) { return "ativo"; } };
  let PLAN_VIEW = planStorage();
  if (PLAN_VIEW !== "ativo" && !PLANOS.some((p) => p.id === PLAN_VIEW)) PLAN_VIEW = "ativo";
  const planSave = () => { try { localStorage.setItem(PLAN_VIEW_KEY, PLAN_VIEW); } catch (e) {} };
  const inPlanView = (d) => PLAN_VIEW === "ativo" || d.plano === PLAN_VIEW;
  const planName = (id) => (PLANOS.find((p) => p.id === id) || {}).nome || id;
  const planWeekNow = () => {
    if (!PLANO_ATIVO || !PLANO_ATIVO.semanas || !PLANO_ATIVO.semanas.length) return null;
    const t = todayISO();
    const sem = PLANO_ATIVO.semanas;
    return sem.find((w) => w.de && w.ate && t >= w.de && t <= w.ate) || (t < PLANO_ATIVO.inicio ? sem[0] : sem[sem.length - 1]);
  };
  const planWeekTotal = () => ((PLANO_ATIVO && PLANO_ATIVO.semanas) ? PLANO_ATIVO.semanas.length : 0);
  const planShort = () => {
    if (!PLANO_ATIVO) return "";
    const w = planWeekNow();
    return PLANO_ATIVO.nome + (w ? " · sem. " + String(w.n).padStart(2, "0") + "/" + String(planWeekTotal()).padStart(2, "0") : "");
  };
  const planActiveLabel = () => {
    if (!PLANO_ATIVO) return "";
    const w = planWeekNow();
    return "Cronograma ativo: " + PLANO_ATIVO.nome + (w ? " · Semana " + String(w.n).padStart(2, "0") + " de " + String(planWeekTotal()).padStart(2, "0") : "");
  };
  const weekMeta = (n) => ((PLANO_ATIVO && PLANO_ATIVO.semanas) || []).find((w) => w.n === n) || null;
  const weekDays = (n) => DAYS.filter((d) => d.semana === n && d.plano === (PLANO_ATIVO && PLANO_ATIVO.id));

  const discColors = {};
  const DISC_LIST = [];
  DAYS.forEach((d) => d.foco.forEach((f) => { if (DISC_LIST.indexOf(f) < 0) DISC_LIST.push(f); }));

  /* ---------------- shell ---------------- */
  const app = $("#app");
  const view = $("#view");
  const sheet = $("#sheet");

  function setTitle(t, s) {
    let el = $("#viewTitle");
    const wantTag = viewName === "guia" ? "P" : "H1";
    if (el && el.tagName !== wantTag) {
      const rep = document.createElement(wantTag.toLowerCase());
      rep.id = "viewTitle";
      if (wantTag === "P") rep.className = "topbar-h1";
      el.replaceWith(rep);
      el = rep;
    }
    if (el) el.textContent = t;
    $("#viewSub").textContent = s;
  }
  function renderChrome() {
    const p = overall();
    $("#sidePct").textContent = p + "%";
    $("#sideBar").style.width = p + "%";
    const n = S.errors.length;
    const b = $("#errBadge");
    b.hidden = !n;
    b.textContent = n;
    $("#countdown").innerHTML = "<strong>" + daysLeft() + "</strong><span>dias</span>";
  }

  const NAV = {
    hoje: ["Hoje", "Seu plano do dia"],
    cronograma: ["Cronograma", "28/11 a 25/01 · 59 dias"],
    guia: ["Guia da FUNDATEC", "Procurador · Caxias do Sul/RS"],
    revisao: ["Revisão 15 dias", "O que você viu, para não esquecer"],
    erros: ["Caderno de erros", "Seus tropeços viram revisão"],
    progresso: ["Desempenho", "Onde você está"],
    novidades: ["Novidades", "Backlog e o que já entrou"],
    aula: ["Aula", "Conteúdo do dia"],
    simulado: ["Simulado", "Prova cronometrada"],
  };

  function simMeta(date) {
    const d = dayByDate(date);
    const s = d && d.simulado ? d.simulado : null;
    return { questoes: (s && s.questoes) || 50, tempo: (s && s.tempo) || 150 };
  }

  function go(name) {
    viewName = name;
    const activeNav = name === "guia" ? "cronograma" : name;
    $$(".nav-item").forEach((b) => {
      const on = b.dataset.view === activeNav;
      b.classList.toggle("is-active", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    if (name === "simulado" && SIM_DATE) {
      const m = simMeta(SIM_DATE);
      setTitle(NAV.simulado[0], m.questoes + " questões em " + hmLabel(m.tempo));
    } else if (name === "cronograma" && PLANO_ATIVO && planWeekNow()) {
      setTitle(NAV.cronograma[0], planShort());
    } else {
      setTitle(NAV[name][0], NAV[name][1]);
    }
    view.classList.toggle("is-cal", name === "cronograma" && CAL.mode === "calendar");
    if (name !== "simulado") setSimTopbar(false);
    (VIEWS[name] || VIEWS.hoje)();
    closeMenu();
    view.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    updateAgentFab();
  }

  /* ---------------- components ---------------- */
  function chipsDay(d) {
    const out = [];
    if (d.kind === "simulado") out.push('<span class="pill warn">Simulado</span>');
    if (d.kind === "prova") out.push('<span class="pill warn">Prova</span>');
    if (d.revisao15) out.push('<span class="pill ok">Revisão 15 dias</span>');
    d.foco.slice(0, 3).forEach((f) => out.push('<span class="pill">' + esc(f) + "</span>"));
    return out.join("");
  }

  function dayCard(d, opts) {
    opts = opts || {};
    const p = pct(d);
    const done = isDayDone(d);
    const anterior = d.plano === "anterior" || (PLAN_VIEW !== "ativo" && (!PLANO_ATIVO || d.plano !== PLANO_ATIVO.id));
    const aria = anterior ? ' aria-label="' + esc(longDate(d.data) + ", " + d.titulo + ", plano anterior") + '"' : "";
    return (
      '<button class="day' + (done ? " done" : "") + '" data-open="' + d.data + '"' + aria + ">" +
      '<span class="day-date"><b>' + d.dia + "</b><span>" + dowShort(d.data) + "</span></span>" +
      '<span class="day-main"><strong>' + esc(d.titulo) + "</strong>" +
      (anterior ? '<span class="day-plan-tag">Plano anterior</span>' : "") +
      '<span class="chips">' + chipsDay(d) + "</span></span>" +
      '<span class="day-side">' +
      (d.blocks.length ? '<span class="pct">' + p + "%</span>" : '<span class="pct">' + (done ? "✓" : "—") + "</span>") +
      (opts.chev ? ICON.chev : "") +
      "</span></button>"
    );
  }

  function blocksHTML(d) {
    if (!d.blocks.length) return "";
    return d.blocks
      .map((b, i) => {
        const k = key(d.data, i);
        const on = !!S.done[k];
        return (
          '<article class="block' + (on ? " is-done" : "") + '" data-block="' + k + '">' +
          '<button class="check" data-check="' + k + '" role="checkbox" aria-checked="' + on + '" aria-label="Concluir: ' + esc(b.titulo) + '">' + ICON.check + "</button>" +
          '<div><div class="b-head"><span class="b-title">' + esc(b.titulo) + '</span><span class="b-min">' + b.min + " min</span></div>" +
          '<p class="b-text">' + esc(b.detalhe) + "</p>" +
          '<p class="b-goal"><strong>Como saber que foi bem:</strong> ' + esc(b.meta) + "</p>" +
          '<div class="b-actions"><button class="btn ghost" data-timer="' + k + '" data-min="' + b.min + '">' + ICON.play + ' Cronômetro</button>' +
          '<span class="timer" data-timer-label="' + k + '" hidden></span>' +
          (d.kind === "plano" ? '<button class="btn ghost" data-lesson="' + d.data + '">Abrir a aula</button>' : '') + '</div>' +
          "</div></article>"
        );
      })
      .join("");
  }

  function jurisHTML(d) {
    const list = Array.isArray(d.jurisprudencia) ? d.jurisprudencia : [];
    if (!list.length) return "";
    return '<section class="day-juris" aria-labelledby="jurisTitle">' +
      '<h3 id="jurisTitle">Jurisprudência do dia</h3><ul>' +
      list.map((j) =>
        "<li>" +
        '<p class="j-head"><span class="j-disc">' + esc(j.disciplina || "") + "</span>" + (j.tema ? " · " + esc(j.tema) : "") + "</p>" +
        '<p class="j-fonte">' + esc(j.fonte || "") + "</p>" +
        (j.link ? '<a class="j-link" href="' + esc(j.link) + '" target="_blank" rel="noopener" aria-label="Abrir tese em ' + esc(j.fonte || "fonte") + '">Abrir a tese</a>' : "") +
        (j.status && j.status !== "confirmado" ? '<span class="pill warn j-status">Não confirmado</span>' : "") +
        "</li>"
      ).join("") + "</ul></section>";
  }

  function simHTML(d) {
    const s = d.simulado;
    if (!s) return "";
    const rows = s.distribuicao
      .map((x) => "<tr><td>" + esc(x[0]) + "</td><td>" + x[1] + "</td></tr>")
      .join("");
    const picks = (S.simPicks && S.simPicks[d.data]) || {};
    const answered = Object.keys(picks).length;
    const timer = S.timer && S.timer.k === "sim:" + d.data ? S.timer : null;
    const left = timer ? Math.max(0, timer.end - Date.now()) : 0;
    const started = answered > 0 || !!timer;
    const leftLabel = !timer ? "" : left
      ? Math.floor(left / 3600000) + "h" + String(Math.floor((left % 3600000) / 60000)).padStart(2, "0") + " restante"
      : "tempo esgotado";
    const clock = timer ? hms(Math.ceil(left / 1000)) : hms(s.tempo * 60);
    return (
      '<div class="card hero" style="margin-bottom:12px">' +
      '<div class="sim-head"><div><p class="kicker">Simulado cronometrado</p><div class="sim-clock" data-simclock="' + d.data + '">' + clock + "</div>" +
      (started ? '<p class="mini" style="margin-top:4px">' + answered + " de " + s.questoes + " · " + leftLabel + "</p>" : "") + "</div>" +
      '<div class="btn-row"><button class="btn primary" data-simstart="' + d.data + '" data-min="' + s.tempo + '">' + ICON.play + " " + (started ? "Retomar simulado" : "Iniciar simulado") + "</button></div></div>" +
      '<div class="dist-wrap"><table class="dist"><thead><tr><th>Disciplina</th><th>Questões</th></tr></thead><tbody>' + rows +
      '<tr><th>Total</th><th>' + s.questoes + "</th></tr></tbody></table></div>" +
      "<p class=\"b-text\"><strong>Critérios de aprovação:</strong> " + s.criterios.map(esc).join(" · ") + "</p>" +
      '<div class="btn-row"><button class="btn ghost" data-score="' + d.data + '">Registrar placar</button></div>' +
      "</div>"
    );
  }

  function reviewBanner(d) {
    if (!d.revisao15) return "";
    const r = d.revisao15;
    return (
      '<div class="card" style="padding:16px;margin-bottom:12px;border-color:color-mix(in srgb,var(--ok) 40%,var(--line))">' +
      '<p class="kicker" style="color:var(--ok)">Revisão dos últimos 15 dias</p>' +
      "<h3 style=\"margin:4px 0 6px\">" + r.dias + " dias de estudo desde " + br(r.desde) + "</h3>" +
      '<p class="b-text">Disciplinas do período: ' + r.disciplinas.map(esc).join(" · ") + ".</p>" +
      '<p class="b-goal">Como funciona: 60 min relendo seus resumos e erros dessas disciplinas, 45 min refazendo as questões que você errou, 15 min escrevendo as 3 regras que mais te derrubaram.</p>' +
      '<div class="btn-row"><button class="btn" data-nav="revisao">Abrir a revisão</button></div>' +
      "</div>"
    );
  }

  function statusLine() {
    const t = todayISO();
    const yesterday = iso(new Date(Date.now() - 864e5));
    const y = dayByDate(yesterday);
    if (!y) return "";
    if (isDayDone(y)) return '<span class="pill ok">Ontem concluído</span>';
    return '<span class="pill warn">Ontem sem check-in — o lembrete vai por e-mail</span>';
  }

  /* ---------------- views ---------------- */
  const VIEWS = {};

  /* ---------------- aula do dia ---------------- */
  let LESSON = null;
  let LESSON_DATE = null;
  let LESSON_STARTED = 0;
  let LESSON_UI = { current: null, chosen: null, result: null, mode: "all", ids: [], finished: false };
  const LESSON_CACHE = {};

  function lessonSections(lesson) {
    return (lesson.modules || []).flatMap((m) => m.sections || []);
  }
  function lessonReadCount(lesson) {
    const read = obj(lesson.progress && lesson.progress.sections_read);
    return lessonSections(lesson).filter((s) => read[s.id]).length;
  }
  function lessonAnswered(lesson) {
    return (lesson.questions || []).filter((q) => q.attempt).length;
  }
  function lessonCompleted(lesson) {
    return Boolean(lesson.progress && lesson.progress.completed_at);
  }

  function lessonCardHTML(d) {
    if (d.kind !== "plano") return "";
    return '<div class="card lesson-card" data-lesson-card="' + d.data + '">' +
      '<div class="lesson-card-top"><div><p class="kicker">Aula do dia</p>' +
      '<h2 class="lesson-card-title">Carregando a aula…</h2>' +
      '<p class="lesson-card-sub">Conteúdo e questões do dia</p></div>' +
      '<span class="lesson-badge" hidden></span></div>' +
      '<div class="bar lesson-bar"><i style="width:0%"></i></div></div>';
  }

  function renderLessonCard(date, data) {
    const card = document.querySelector('[data-lesson-card="' + date + '"]');
    if (!card) return;
    const title = card.querySelector(".lesson-card-title");
    const sub = card.querySelector(".lesson-card-sub");
    const bar = card.querySelector(".lesson-bar i");
    const badge = card.querySelector(".lesson-badge");
    const btn = document.querySelector('[data-hero-lesson="' + date + '"]');
    const setBtn = (text, disabled) => { if (btn) { btn.textContent = text; btn.disabled = disabled; } };
    const day = dayByDate(date);
    const sections = lessonSections(data);
    const read = lessonReadCount(data);
    const answered = lessonAnswered(data);
    const totalQ = (data.questions || []).length;

    if (!data.prepared) {
      title.textContent = day ? day.titulo : "Aula do dia";
      sub.textContent = "Aula em preparação — previsão: 20:00 do dia anterior.";
      badge.hidden = true;
      setBtn("Em preparação", true);
      return;
    }
    const titles = (data.modules || []).map((m) => m.title).filter(Boolean);
    const discs = [...new Set((data.modules || []).map((m) => m.discipline).filter(Boolean))];
    title.textContent = titles.join(" + ") || "Aula do dia";
    sub.textContent = discs.join(" · ") + " · " + sections.length + " seções · " + totalQ + " questões";
    bar.style.width = (sections.length ? Math.round((read / sections.length) * 100) : 0) + "%";
    setBtn(read || answered ? "Continuar a aula" : "Começar a aula", false);
    if (lessonCompleted(data)) {
      badge.hidden = false;
      badge.textContent = "Concluída";
      badge.className = "lesson-badge ok";
    } else {
      badge.hidden = false;
      badge.textContent = answered + "/" + totalQ + " questões";
      badge.className = "lesson-badge";
    }
  }

  function loadLessonCard(date) {
    if (!date) return;
    if (LESSON_CACHE[date]) { renderLessonCard(date, LESSON_CACHE[date]); return; }
    fetch(api("/api/app?action=lesson&date=" + encodeURIComponent(date)), { headers: { accept: "application/json" } })
      .then((r) => {
        if (r.status === 401) { location.replace("/login"); return null; }
        return r.ok ? r.json() : null;
      })
      .then((data) => {
        if (!data) return;
        LESSON_CACHE[date] = data;
        renderLessonCard(date, data);
      })
      .catch(() => {
        const card = document.querySelector('[data-lesson-card="' + date + '"]');
        if (!card) return;
        const title = card.querySelector(".lesson-card-title");
        const sub = card.querySelector(".lesson-card-sub");
        const btn = document.querySelector('[data-hero-lesson="' + date + '"]');
    const setBtn = (text, disabled) => { if (btn) { btn.textContent = text; btn.disabled = disabled; } };
        if (title) title.textContent = "Aula indisponível agora";
        if (sub) sub.textContent = "Tente de novo em instantes.";
        if (btn) { btn.disabled = false; btn.textContent = "Tentar de novo"; }
      });
  }

  async function openLesson(date) {
    if (!date) return;
    if (sheet.open) closeSheet();
    setTitle("Aula", "Carregando…");
    view.innerHTML = '<div class="card" style="padding:20px"><p class="b-text">Carregando a aula…</p></div>';
    window.scrollTo({ top: 0, behavior: "auto" });

    let data = LESSON_CACHE[date];
    if (!data) {
      try {
        const r = await fetch(api("/api/app?action=lesson&date=" + encodeURIComponent(date)), { headers: { accept: "application/json" } });
        if (r.status === 401) { location.replace("/login"); return; }
        if (!r.ok) throw new Error("fetch");
        data = await r.json();
        LESSON_CACHE[date] = data;
      } catch (err) {
        view.innerHTML = '<div class="card" style="padding:20px"><h2>Não consegui abrir a aula agora</h2>' +
          '<p class="b-text">Tente de novo em instantes.</p>' +
          '<div class="btn-row"><button class="btn" data-nav="hoje">Voltar para Hoje</button></div></div>';
        return;
      }
    }

    LESSON = data;
    LESSON_DATE = date;
    LESSON_STARTED = Date.now();
    LESSON_UI = { current: null, chosen: null, result: null, mode: "all", ids: [], finished: false };
    const qs = data.questions || [];
    const first = qs.find((q) => !q.attempt);
    LESSON_UI.current = first ? first.id : (qs[0] ? qs[0].id : null);
    LESSON_UI.finished = !first && qs.length > 0;
    viewName = "aula";
    go("aula");
  }

  VIEWS.aula = function () {
    if (!LESSON) {
      view.innerHTML = '<div class="card" style="padding:20px"><p class="b-text">Aula não carregada.</p>' +
        '<button class="btn" data-nav="hoje">Voltar para Hoje</button></div>';
      return;
    }
    if (!LESSON.prepared) {
      const day = dayByDate(LESSON.date);
      view.innerHTML = '<button class="btn ghost lesson-back" data-nav="hoje">← Hoje</button>' +
        '<div class="card lesson-empty"><p class="kicker">Aula em preparação</p>' +
        '<h2>' + esc(day ? day.titulo : "Aula do dia") + '</h2>' +
        '<p class="b-text">A aula deste dia ainda não foi publicada. Previsão: 20:00 do dia anterior.</p>' +
        '<div class="btn-row"><button class="btn" data-nav="hoje">Voltar para Hoje</button></div></div>';
      return;
    }

    const sections = lessonSections(LESSON);
    const read = obj(LESSON.progress && LESSON.progress.sections_read);
    const readCount = sections.filter((s) => read[s.id]).length;
    const answered = lessonAnswered(LESSON);
    const totalQ = LESSON.questions.length;
    const titles = LESSON.modules.map((m) => m.title).join(" + ");
    const discs = [...new Set(LESSON.modules.map((m) => m.discipline))];

    const toc = LESSON.modules.map((m) =>
      '<li><a href="#mod-' + esc(m.slug) + '">' + esc(m.title) + "</a><ol>" +
      m.sections.map((s) => '<li><a href="#sec-' + esc(s.id) + '" class="' + (read[s.id] ? "is-read" : "") + '">' + esc(s.heading) + "</a></li>").join("") +
      "</ol></li>"
    ).join("");

    const modules = LESSON.modules.map((m) => {
      const secs = m.sections.map((s) => {
        const isRead = Boolean(read[s.id]);
        const body = String(s.body || "").split(/\n\n+/).map((p) => "<p>" + esc(p) + "</p>").join("");
        return '<details class="lesson-sec" id="sec-' + esc(s.id) + '"' + (s === m.sections.find((x) => !read[x.id]) ? " open" : "") + ">" +
          '<summary><span>' + esc(s.heading) + '</span><span class="lesson-dot' + (isRead ? " is-read" : "") + '" aria-hidden="true"></span></summary>' +
          '<div class="lesson-sec-body">' + body +
          (s.example ? '<div class="lesson-example"><strong>Exemplo</strong><p>' + esc(s.example) + "</p></div>" : "") +
          (s.law ? '<p class="lesson-law"><strong>Base legal:</strong> ' + esc(s.law) + "</p>" : "") +
          (s.trap ? '<p class="lesson-trap"><strong>Pegadinha:</strong> ' + esc(s.trap) + "</p>" : "") +
          '<button type="button" class="btn ghost lesson-read-btn' + (isRead ? " is-read" : "") + '" data-read-section="' + esc(s.id) + '">' +
          (isRead ? "Lida ✓" : "Marcar como lida") + "</button></div></details>";
      }).join("");

      const juris = (m.jurisprudence || []).length
        ? '<div class="lesson-juris"><h3>Jurisprudência que sustenta o tema</h3><ul>' +
          m.jurisprudence.map((j) => '<li><span class="j-src">' + esc(j.source || "") + "</span>" +
            "<p>" + esc(j.thesis || "") + "</p>" +
            (j.why ? '<p class="j-why">' + esc(j.why) + "</p>" : "") + "</li>").join("") +
          "</ul></div>"
        : "";

      return '<section class="lesson-mod" id="mod-' + esc(m.slug) + '">' +
        '<p class="kicker">' + esc(m.discipline) + "</p><h2>" + esc(m.title) + "</h2>" +
        '<div class="lesson-secs">' + secs + "</div>" + juris + "</section>";
    }).join("");

    view.innerHTML =
      '<div class="lesson-head"><button class="btn ghost lesson-back" data-nav="hoje">← Hoje</button>' +
      '<p class="kicker">Aula · ' + br(LESSON.date) + "</p>" +
      "<h1>" + esc(titles) + "</h1>" +
      '<p class="lesson-sub">' + esc(discs.join(" · ")) + " · " + sections.length + " seções · " + totalQ + " questões</p>" +
      '<div class="lesson-progress"><div class="bar"><i id="lessonBar" style="width:' + (sections.length ? Math.round((readCount / sections.length) * 100) : 0) + '%"></i></div>' +
      '<span id="lessonProgressText">' + readCount + " de " + sections.length + " seções lidas</span></div>" +
      '<div class="btn-row"><button class="btn" type="button" data-lesson-jump="1">Continuar de onde parei</button></div></div>' +
      '<div class="lesson-layout"><details class="lesson-toc"><summary>Índice da aula</summary><ol>' + toc + "</ol></details>" +
      '<div class="lesson-main">' + modules +
      '<div class="lesson-questions" id="lessonQuestions"><div class="section-head"><h2>Questões (' + totalQ + ')</h2>' +
      '<span class="muted" id="lessonScore">' + answered + "/" + totalQ + "</span></div>" +
      '<div id="qBox">' + questionBoxHTML() + "</div></div>" +
      '<div class="btn-row" style="margin-top:20px"><button class="btn ghost" data-nav="hoje">Voltar para Hoje</button></div>' +
      "</div></div>";
  };

  function currentQuestion() {
    if (!LESSON || !LESSON_UI.current) return null;
    return (LESSON.questions || []).find((q) => q.id === LESSON_UI.current) || null;
  }

  function questionBoxHTML() {
    if (!LESSON) return "";
    const qs = LESSON.questions || [];
    if (!qs.length) return '<p class="muted">Questões em preparação.</p>';
    if (LESSON_UI.finished) return resultHTML();
    const q = currentQuestion();
    if (!q) return resultHTML();

    const result = LESSON_UI.result;
    const chosen = result ? result.choice : LESSON_UI.chosen;
    const letters = ["A", "B", "C", "D"];
    const alts = q.alternatives.map((text, i) => {
      let cls = "q-alt";
      if (!result && chosen === i) cls += " is-selected";
      if (result && i === result.answer_index) cls += " is-correct";
      if (result && i === chosen && !result.correct) cls += " is-wrong";
      return '<button type="button" class="' + cls + '" data-q-choice="' + i + '"' + (result ? " disabled" : "") + ">" +
        '<span class="q-letter">' + letters[i] + "</span><span>" + esc(text) + "</span></button>";
    }).join("");

    const feedback = result
      ? '<p class="q-feedback ' + (result.correct ? "ok" : "bad") + '">' +
        (result.correct ? "Acertou." : "Errou. A correta é " + letters[result.answer_index] + ".") + "</p>" +
        '<div class="q-exp"><strong>Por quê:</strong> ' + esc(result.explanation) + "</div>" +
        (result.law ? '<p class="lesson-law"><strong>Base legal:</strong> ' + esc(result.law) + "</p>" : "") +
        '<div class="btn-row" style="margin-top:12px"><button class="btn primary" type="button" data-next-q="1">' +
        (LESSON.questions.filter((x) => !x.attempt).length ? "Próxima questão" : "Ver resultado") + "</button></div>"
      : '<div class="btn-row" style="margin-top:12px"><button class="btn primary" type="button" data-answer="1"' +
        (LESSON_UI.chosen === null ? " disabled" : "") + ">Responder</button></div>";

    return '<div class="q-card"><p class="q-kicker">Questão ' + q.number + " de " + qs.length + " · " + esc(q.discipline) + "</p>" +
      '<p class="q-stem">' + esc(q.stem) + "</p>" +
      '<div class="q-alts">' + alts + "</div>" + feedback + "</div>";
  }

  function resultHTML() {
    const qs = LESSON.questions || [];
    const hits = qs.filter((q) => q.attempt && q.attempt.correct).length;
    const wrong = qs.filter((q) => q.attempt && !q.attempt.correct).length;
    const answered = qs.filter((q) => q.attempt).length;
    const pct = qs.length ? Math.round((hits / qs.length) * 100) : 0;
    return '<div class="q-result"><p class="kicker">Resultado da aula</p>' +
      "<h2>" + hits + " de " + qs.length + " · " + pct + "%</h2>" +
      '<p class="b-text">' + answered + " respondidas · " + wrong + " para revisar.</p>" +
      '<div class="btn-row" style="margin-top:12px">' +
      (wrong ? '<button class="btn primary" type="button" data-retry-wrong="1">Refazer só os erros</button>' : "") +
      '<button class="btn" type="button" data-nav="hoje">Voltar para Hoje</button></div></div>';
  }

  function renderQuestionBox() {
    const box = $("#qBox");
    if (box) box.innerHTML = questionBoxHTML();
    const score = $("#lessonScore");
    if (score && LESSON) score.textContent = lessonAnswered(LESSON) + "/" + (LESSON.questions || []).length;
  }

  async function answerCurrent() {
    if (!LESSON || LESSON_UI.chosen === null) return;
    const q = currentQuestion();
    if (!q || LESSON_UI.result) return;
    try {
      const r = await fetch(api("/api/app?action=answer"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question_id: q.id, choice: LESSON_UI.chosen, seconds: Math.round((Date.now() - LESSON_STARTED) / 1000) }),
      });
      if (r.status === 401) { location.replace("/login"); return; }
      if (!r.ok) { alert("Não foi possível corrigir agora. Tente de novo."); return; }
      const data = await r.json();
      LESSON_UI.result = { ...data, choice: LESSON_UI.chosen };
      q.attempt = { choice: LESSON_UI.chosen, correct: data.correct, attempts: data.attempts };
      q.answer_index = data.answer_index;
      q.explanation = data.explanation;
      q.law = data.law;
      LESSON.session = { hits: data.hits, total: data.total, seconds: Math.round((Date.now() - LESSON_STARTED) / 1000) };
      S.lessons[LESSON_DATE] = Object.assign({}, S.lessons[LESSON_DATE], { hits: data.hits, total: data.total });
      if (data.completed) {
        LESSON.progress = LESSON.progress || {};
        LESSON.progress.completed_at = new Date().toISOString();
        S.lessons[LESSON_DATE].completed = true;
        S.checkin[LESSON_DATE] = true;
        renderChrome();
      }
      save();
      renderQuestionBox();
      renderLessonCard(LESSON_DATE, LESSON);
    } catch (err) {
      alert("Sem conexão. A resposta não foi enviada; tente de novo.");
    }
  }

  function nextQuestion() {
    if (!LESSON) return;
    const pool = LESSON_UI.mode === "wrong" && LESSON_UI.ids.length
      ? LESSON.questions.filter((q) => LESSON_UI.ids.includes(q.id))
      : LESSON.questions;
    const next = pool.find((q) => !q.attempt);
    LESSON_UI.chosen = null;
    LESSON_UI.result = null;
    if (next) { LESSON_UI.current = next.id; LESSON_UI.finished = false; }
    else { LESSON_UI.finished = true; }
    renderQuestionBox();
  }

  function retryWrong() {
    if (!LESSON) return;
    const ids = LESSON.questions.filter((q) => q.attempt && !q.attempt.correct).map((q) => q.id);
    if (!ids.length) return;
    LESSON_UI.mode = "wrong";
    LESSON_UI.ids = ids;
    LESSON_UI.current = ids[0];
    LESSON_UI.chosen = null;
    LESSON_UI.result = null;
    LESSON_UI.finished = false;
    const q = currentQuestion();
    if (q) { q.attempt = null; }
    renderQuestionBox();
    const box = $("#qBox");
    if (box) box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function toggleSection(id) {
    if (!LESSON || !LESSON_DATE) return;
    const read = obj(LESSON.progress && LESSON.progress.sections_read);
    const next = !read[id];
    try {
      const r = await fetch(api("/api/app?action=lesson-progress"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ date: LESSON_DATE, section_id: id, read: next }),
      });
      if (r.status === 401) { location.replace("/login"); return; }
      if (!r.ok) { alert("Não foi possível salvar agora."); return; }
      if (next) read[id] = true; else delete read[id];
      LESSON.progress = LESSON.progress || {};
      LESSON.progress.sections_read = read;
      const btn = document.querySelector('[data-read-section="' + id + '"]');
      if (btn) {
        btn.textContent = next ? "Lida ✓" : "Marcar como lida";
        btn.classList.toggle("is-read", next);
      }
      const summaryDot = document.querySelector("#sec-" + id + " .lesson-dot");
      if (summaryDot) summaryDot.classList.toggle("is-read", next);
      const total = lessonSections(LESSON).length;
      const count = lessonSections(LESSON).filter((s) => read[s.id]).length;
      const bar = $("#lessonBar");
      if (bar) bar.style.width = (total ? Math.round((count / total) * 100) : 0) + "%";
      const txt = $("#lessonProgressText");
      if (txt) txt.textContent = count + " de " + total + " seções lidas";
      renderLessonCard(LESSON_DATE, LESSON);
    } catch (err) {
      alert("Sem conexão. Tente de novo.");
    }
  }

  function jumpFirstUnread() {
    if (!LESSON) return;
    const read = obj(LESSON.progress && LESSON.progress.sections_read);
    const first = lessonSections(LESSON).find((s) => !read[s.id]);
    const target = first ? document.getElementById("sec-" + first.id) : document.getElementById("lessonQuestions");
    if (target) {
      if (target.tagName === "DETAILS") target.open = true;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }



  VIEWS.hoje = function () {
    if (CONC.active && CONC.active !== CAXIAS) { view.innerHTML = emptyHojeHTML(); return; }
    const d = activeDay();
    const p = pct(d);
    const isToday = d.data === todayISO();
    view.innerHTML =
      '<div class="card hero" style="margin-bottom:16px">' +
      '<div class="hero-top"><div><p class="kicker">' + (isToday ? "Hoje · " : "Próximo dia · ") + esc(longDate(d.data)) + "</p>" +
      "<h2>" + esc(d.titulo) + "</h2></div>" +
      '<div class="ring" style="--p:' + p + '"><span>' + p + "%</span></div></div>" +
      '<div class="meta">' + statusLine() + '<span class="pill brand">' + d.blocks.reduce((n, b) => n + b.min, 0) + " min</span>" +
      '<span class="pill">' + d.blocks.length + " blocos</span>" + (d.revisao15 ? '<span class="pill ok">Revisão 15 dias</span>' : "") + "</div>" +
      (d.obs ? '<p class="goals">' + esc(d.obs) + "</p>" : "") +
      '<button class="btn primary" type="button" data-lesson="' + d.data + '" data-hero-lesson="' + d.data + '" disabled>Carregando a aula…</button>' +
      '<div class="hero-actions"><button class="btn" data-complete-day="' + d.data + '">' + ICON.check + " Concluir o dia</button>" +
      '<button class="btn" data-checkin="' + d.data + '">' + ICON.mail + " Enviar check-in</button></div>" +
      '<button class="link-btn" type="button" data-print="' + d.data + '">' + ICON.print + " Imprimir</button></div>" +
      lessonCardHTML(d) +
      reviewBanner(d) +
      simHTML(d) +
      '<div class="section-head"><h2>Blocos de hoje</h2><span class="muted">' + doneCount(d) + "/" + d.blocks.length + "</span></div>" +
      (d.blocks.length ? blocksHTML(d) : '<p class="muted">Dia sem blocos de estudo. ' + esc(d.obs || "") + "</p>") +
      '<div class="section-head"><h2>Próximos dias</h2><button class="btn ghost" data-nav="cronograma">Ver tudo</button></div>' +
      DAYS.filter((x) => x.data > d.data).slice(0, 4).map((x) => dayCard(x, { chev: true })).join("");
    loadLessonCard(d.data);
  };

  let filter = "Todas";

  /* ---------------- cronograma: lista e calendário ---------------- */
  const CAL_KEY = KEY + ".cronograma";
  const CAL_MONTHS = [...new Set(DAYS.map((d) => d.data.slice(0, 7)))].sort();
  const CAL = { mode: "list", month: CAL_MONTHS[0], focus: null, listQuery: "", listScroll: 0, ready: false, today: null };
  const CAL_DOW = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
  const calIc = {
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h5v18H6a2 2 0 0 1-2-2z"/><path d="M13 3h5a2 2 0 0 1 2 2v16h-7"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>',
    target: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg>',
    flag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14a8 8 0 1 1-9-10 6.5 6.5 0 0 0 9 10z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l6 6L20 6"/></svg>',
    dot: '<span class="cal-dot" aria-hidden="true"></span>',
    circle: '<span class="cal-mute-dot" aria-hidden="true"></span>',
    bar: '<span class="cal-bar-demo" aria-hidden="true"></span>',
    today: '<span class="cal-today-demo" aria-hidden="true"></span>',
  };

  const monthOf = (isoStr) => String(isoStr).slice(0, 7);
  const calStored = () => { try { return JSON.parse(localStorage.getItem(CAL_KEY)) || {}; } catch (e) { return {}; } };
  const calSave = () => { try { localStorage.setItem(CAL_KEY, JSON.stringify({ mode: CAL.mode, month: CAL.month, focus: CAL.focus, day: todayISO() })); } catch (e) {} };
  const monthDays = (key) => DAYS.filter((d) => d.data.slice(0, 7) === key);
  const firstContent = (key) => (monthDays(key)[0] || {}).data || null;
  const minTotal = (d) => d.blocks.reduce((n, b) => n + b.min, 0);
  const hmLabel = (mins) => (mins >= 60 ? Math.floor(mins / 60) + "h" + (mins % 60 ? String(mins % 60).padStart(2, "0") : "") : mins + "m");
  const monthLabel = (key) => {
    const [y, m] = key.split("-").map(Number);
    const t = new Date(y, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  const calType = (d) => (d.kind === "simulado" ? "Simulado" : d.kind === "prova" ? "Prova" : d.kind === "descanso" ? "Descanso" : "Aula");
  const calIcon = (d) => (d.kind === "simulado" ? calIc.play : d.kind === "prova" ? calIc.flag : d.kind === "descanso" ? calIc.moon : calIc.book);

  function calDiscsHTML(d) {
    if (d.kind === "simulado") return '<span class="cal-disc-line">Simulado completo</span>';
    if (d.kind === "prova") return '<span class="cal-disc-line">Dia da prova objetiva</span>';
    if (d.kind === "descanso") return '<span class="cal-disc-line">Descanso e balanço</span>';
    const discs = [...new Set((d.foco || []).map(pretty))];
    let html = discs.map((x) => '<span class="cal-disc-line">' + esc(x) + "</span>").join("");
    if (String(d.titulo || "").toLowerCase().includes("revisão da semana")) {
      html += '<span class="cal-disc-extra">+ rev. semana</span>';
    }
    return html;
  }
  function calMetaParts(d) {
    const mins = minTotal(d);
    if (d.kind === "simulado") {
      const m = (d.simulado && d.simulado.tempo) || 150;
      const q = (d.simulado && d.simulado.questoes) || 50;
      const t = hmLabel(m);
      return { short: t + " · " + q + "q", long: t + " · " + q + " questões" };
    }
    if (d.kind === "prova") return { short: "Prova real", long: "Prova real" };
    return { short: d.blocks.length + "b · " + mins + "m", long: d.blocks.length + " blocos · " + mins + " min" };
  }
  function calMetaHTML(d) {
    const p = calMetaParts(d);
    return '<span class="cal-meta-short">' + esc(p.short) + '</span><span class="cal-meta-long">' + esc(p.long) + "</span>";
  }
  function calAria(d) {
    const md = new Date(d.data + "T00:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
    if (d.kind === "prova") return md + ", dia da prova objetiva.";
    if (d.kind === "descanso") return md + ", descanso e balanço, " + d.blocks.length + " blocos, " + minTotal(d) + " minutos.";
    if (d.kind === "simulado") {
      const mins = (d.simulado && d.simulado.tempo) || 150;
      const q = (d.simulado && d.simulado.questoes) || 50;
      const h = Math.floor(mins / 60), m = mins % 60;
      const dur = (h ? h + (h === 1 ? " hora" : " horas") : "") + (m ? (h ? " e " : "") + m + " minutos" : "");
      return md + ", simulado, " + q + " questões, " + dur + (d.revisao15 ? ", com revisão de 15 dias" : "") + ".";
    }
    const discs = [...new Set((d.foco || []).map(pretty))].join(" e ");
    return md + ", aula de " + discs + ", " + d.blocks.length + " blocos, " + minTotal(d) +
      " minutos, " + doneCount(d) + " concluídos" + (d.revisao15 ? ", com revisão de 15 dias" : "") + ".";
  }

  function ensureCal() {
    if (CAL.ready) return;
    const saved = calStored();
    const t = todayISO();
    const first = DAYS[0].data, last = DAYS[DAYS.length - 1].data;
    CAL.mode = saved.mode === "calendar" ? "calendar" : "list";
    let month = monthOf(t);
    if (t < first) month = monthOf(first);
    if (t > last) month = monthOf(last);
    if (saved.day === t && CAL_MONTHS.includes(saved.month)) month = saved.month;
    CAL.month = month;
    CAL.focus = saved.day === t && saved.focus && dayByDate(saved.focus) ? saved.focus : (dayByDate(t) ? t : firstContent(month));
    CAL.today = t;
    CAL.ready = true;
  }

  function calToggleHTML() {
    return '<div class="cal-toggle" role="group" aria-label="Visualização do cronograma">' +
      '<button type="button" data-cal-mode="list" aria-pressed="' + (CAL.mode === "list") + '">Lista</button>' +
      '<button type="button" data-cal-mode="calendar" aria-pressed="' + (CAL.mode === "calendar") + '">Calendário</button></div>';
  }

  function calGridHTML() {
    const [y, m] = CAL.month.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const start = new Date(y, m - 1, 1 - first.getDay());
    let html = '<div class="cal-pan" aria-label="Navegação horizontal do calendário">' +
      '<button class="btn cal-pan-btn" type="button" data-cal-pan="start" aria-label="Mostrar início da semana, domingo a quarta">‹ Início (DOM–QUA)</button>' +
      '<button class="btn cal-pan-btn" type="button" data-cal-pan="end" aria-label="Mostrar fim da semana, quinta a sábado">Fim (QUI–SÁB) ›</button></div>';
    html += '<div class="cal-scroll" id="calScroll">';
    html += '<div class="cal-dows" aria-hidden="true">' + CAL_DOW.map((x) => "<span>" + x + "</span>").join("") + "</div>";
    html += '<div class="cal-grid" id="calGrid" aria-labelledby="calTitle">';
    for (let i = 0; i < 42; i++) {
      const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const key = iso(dt);
      if (dt.getMonth() !== m - 1) { html += '<div class="cal-cell cal-empty" aria-hidden="true"></div>'; continue; }
      const d = dayByDate(key);
      if (!d || !inPlanView(d)) {
        html += '<div class="cal-cell cal-mute" aria-label="Sem aula"><span class="cal-cell-top"><span class="cal-num">' + dt.getDate() + '</span></span><span class="cal-sr">Sem aula</span></div>';
        continue;
      }
      const done = isDayDone(d);
      const partial = !done && doneCount(d) > 0;
      const pct = d.blocks.length ? Math.round((doneCount(d) / d.blocks.length) * 100) : 0;
      const rev = !!d.revisao15;
      const isToday = key === CAL.today;
      const cls = "cal-cell cal-" + d.kind + (rev ? " cal-has-rev" : "") + (done ? " is-done" : "") +
        (partial ? " is-partial" : "") + (isToday ? " is-today" : "");
      html += '<button type="button" class="' + cls + '" data-open="' + key + '" data-cal-date="' + key + '"' +
        ' tabindex="' + (key === CAL.focus ? "0" : "-1") + '" aria-label="' + esc(calAria(d)) + '"' +
        (isToday ? ' aria-current="date"' : "") + ">" +
        '<span class="cal-cell-top"><span class="cal-num">' + dt.getDate() + "</span>" +
        '<span class="cal-flags">' +
        (isToday ? '<span class="cal-hoje" aria-hidden="true">Hoje</span>' : "") +
        (rev ? '<span class="cal-rev" aria-hidden="true">' + calIc.dot + "<em>REV</em></span>" : "") +
        "</span></span>" +
        '<span class="cal-badge">' + calType(d) + "</span>" +
        '<span class="cal-discs">' + calDiscsHTML(d) + "</span>" +
        '<span class="cal-meta">' + calMetaHTML(d) + "</span>" +
        (done ? '<span class="cal-done" aria-hidden="true">' + calIc.check + "</span>" : "") +
        (partial ? '<span class="cal-partial" style="width:' + pct + '%" aria-hidden="true"></span>' : "") +
        "</button>";
    }
    html += "</div></div>";
    return html;
  }

  function calLegendHTML() {
    const item = (icon, text) => '<span class="cal-lg">' + icon + "<span>" + text + "</span></span>";
    return '<div class="cal-legend" aria-label="Legenda do calendário">' +
      item(calIc.book, "Aula") + item(calIc.play, "Simulado") + item(calIc.target, "Revisão 15 dias") +
      item(calIc.flag, "Prova") + item(calIc.moon, "Descanso") + item(calIc.circle, "Sem aula") +
      item(calIc.check, "Concluído") + item(calIc.bar, "Em andamento") + item(calIc.today, "Hoje") + "</div>";
  }

  function calBodyHTML() {
    const key = CAL.month;
    const idx = CAL_MONTHS.indexOf(key);
    const has = monthDays(key).length > 0;
    const prev = idx > 0, next = idx < CAL_MONTHS.length - 1;
    const first = DAYS[0].data, last = DAYS[DAYS.length - 1].data;
    const outside = CAL.today < first || CAL.today > last;
    let html = '<div class="cal-head">' +
      '<button class="icon-btn" type="button" data-cal-prev="1" aria-label="Mês anterior"' + (prev ? "" : ' disabled aria-disabled="true" tabindex="-1"') + ">‹</button>" +
      '<h2 class="cal-title" id="calTitle" tabindex="-1">' + esc(monthLabel(key)) + "</h2>" +
      '<button class="icon-btn" type="button" data-cal-next="1" aria-label="Próximo mês"' + (next ? "" : ' disabled aria-disabled="true" tabindex="-1"') + ">›</button></div>" +
      '<div class="cal-actions"><button class="btn" type="button" data-cal-today="1">Hoje</button>' +
      '<button class="btn" type="button" data-cal-print="1"' + (has ? "" : ' disabled title="Nenhum dia do plano neste mês."') + ">Imprimir este mês</button></div>";
    if (outside) html += '<p class="cal-note">O plano cobre 28/11/2026 a 25/01/2027.</p>';
    if (filter !== "Todas" || String(CAL.listQuery || "").trim()) {
      html += '<p class="cal-note">O calendário mostra o plano completo. Os filtros continuam na lista.</p>';
    }
    if (!has) {
      html += '<div class="cal-empty"><p>Nenhum dia do plano neste mês.</p><button class="btn" type="button" data-cal-today="1">Voltar para hoje</button></div>';
    } else {
      const corte = META.corte || "";
      if (corte && CAL.month === corte.slice(0, 7) && todayISO() <= iso(new Date(parseISO(corte).getTime() + 6 * 864e5))) {
        html += '<p class="cal-plan-note">Novo cronograma PGE Aprovação a partir de ' + br(corte) + ".</p>";
      }
      html += calGridHTML();
      html += calLegendHTML();
      html += '<p class="cal-help">Toque em um dia para ver a meta completa.</p>';
    }
    return html;
  }

  function updateCalPanState() {
    const sc = $("#calScroll");
    if (!sc) return;
    const bStart = document.querySelector('[data-cal-pan="start"]');
    const bEnd = document.querySelector('[data-cal-pan="end"]');
    const max = Math.max(0, sc.scrollWidth - sc.clientWidth);
    if (bStart) bStart.setAttribute("aria-pressed", sc.scrollLeft <= 8 ? "true" : "false");
    if (bEnd) bEnd.setAttribute("aria-pressed", max > 0 && sc.scrollLeft >= max - 8 ? "true" : "false");
  }

  function calPan(dir) {
    const sc = $("#calScroll");
    if (!sc) return;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const left = dir === "end" ? sc.scrollWidth : 0;
    sc.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
    setTimeout(updateCalPanState, reduce ? 0 : 280);
  }

  function centerCalCell(isoStr) {
    if (!isoStr || window.innerWidth >= 768) return;
    const btn = document.querySelector('button[data-cal-date="' + isoStr + '"]');
    if (!btn) return;
    btn.scrollIntoView({ block: "nearest", inline: "center" });
    updateCalPanState();
  }

  function bindCalGrid() {
    const sc = $("#calScroll");
    if (sc) {
      sc.addEventListener("scroll", updateCalPanState, { passive: true });
      updateCalPanState();
    }
    const grid = $("#calGrid");
    if (!grid) return;
    grid.addEventListener("keydown", (e) => {
      const btn = e.target.closest("button[data-cal-date]");
      if (!btn) return;
      const dates = $$("button[data-cal-date]", grid).map((b) => b.dataset.calDate);
      const cur = btn.dataset.calDate;
      const i = dates.indexOf(cur);
      let target = null;
      if (e.key === "ArrowRight") target = dates[i + 1];
      else if (e.key === "ArrowLeft") target = dates[i - 1];
      else if (e.key === "Home") target = dates[0];
      else if (e.key === "End") target = dates[dates.length - 1];
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const step = e.key === "ArrowDown" ? 7 : -7;
        const dt = new Date(cur + "T00:00:00");
        dt.setDate(dt.getDate() + step);
        const want = iso(dt);
        const pool = e.key === "ArrowDown" ? dates.filter((x) => x >= want) : dates.filter((x) => x <= want).reverse();
        target = pool[0] || null;
      } else if (e.key === "PageUp" || e.key === "PageDown") {
        e.preventDefault();
        calChangeMonth(e.key === "PageUp" ? -1 : 1);
        return;
      } else {
        return;
      }
      if (target) { e.preventDefault(); focusCalDay(target); }
    });
  }

  function focusCalDay(isoStr) {
    const btn = document.querySelector('button[data-cal-date="' + isoStr + '"]');
    if (!btn) return;
    $$("button[data-cal-date]").forEach((b) => { b.tabIndex = b === btn ? 0 : -1; });
    CAL.focus = isoStr;
    calSave();
    btn.focus({ preventScroll: true });
    btn.scrollIntoView({ block: "nearest", inline: window.innerWidth < 768 ? "center" : "nearest" });
    updateCalPanState();
  }

  function refreshCalendar(focusIso) {
    const wrap = $("#calWrap");
    if (!wrap) { VIEWS.cronograma(); return; }
    wrap.innerHTML = calBodyHTML();
    bindCalGrid();
    if (focusIso) focusCalDay(focusIso); else { const t = $("#calTitle"); if (t) t.focus(); }
    updateAgentFab();
  }

  function calChangeMonth(delta) {
    const i = CAL_MONTHS.indexOf(CAL.month);
    const j = Math.max(0, Math.min(CAL_MONTHS.length - 1, i + delta));
    if (j === i) return;
    CAL.month = CAL_MONTHS[j];
    CAL.focus = firstContent(CAL.month);
    calSave();
    refreshCalendar(CAL.focus);
  }

  function calGoToday() {
    const t = todayISO();
    const first = DAYS[0].data, last = DAYS[DAYS.length - 1].data;
    const target = t < first ? first : t > last ? last : t;
    CAL.month = monthOf(target);
    CAL.focus = dayByDate(target) ? target : firstContent(CAL.month);
    calSave();
    refreshCalendar(CAL.focus);
  }

  function setCalMode(mode) {
    if (mode !== "list" && mode !== "calendar") return;
    if (mode === CAL.mode) return;
    if (mode === "calendar") {
      const q = $("#q");
      CAL.listQuery = q ? q.value : CAL.listQuery;
      CAL.listScroll = window.scrollY;
    }
    CAL.mode = mode;
    calSave();
    view.classList.toggle("is-cal", viewName === "cronograma" && CAL.mode === "calendar");
    VIEWS.cronograma();
    if (mode === "list") {
      const y = CAL.listScroll;
      setTimeout(() => window.scrollTo(0, y), 0);
    } else {
      window.scrollTo(0, 0);
    }
    updateAgentFab();
  }

  function ensureCalPrint() {
    let el = document.getElementById("calPrint");
    if (!el) {
      el = document.createElement("section");
      el.id = "calPrint";
      el.setAttribute("aria-hidden", "true");
      document.body.appendChild(el);
    }
    return el;
  }

  function calPrintGridHTML() {
    const [y, m] = CAL.month.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const start = new Date(y, m - 1, 1 - first.getDay());
    let html = '<div class="cp-dows">' + CAL_DOW.map((x) => "<span>" + x + "</span>").join("") + "</div><div class=\"cp-grid\">";
    let lastWeek = null;
    for (let i = 0; i < 42; i++) {
      const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      if (dt.getMonth() !== m - 1) { html += '<div class="cp-cell cp-empty"></div>'; continue; }
      const key = iso(dt);
      const d = dayByDate(key);
      if (!d) { html += '<div class="cp-cell cp-mute"><b>' + dt.getDate() + "</b></div>"; continue; }
      if (d.semana && d.semana !== lastWeek) {
        lastWeek = d.semana;
        const w = weekMeta(d.semana);
        html += '<div class="cp-week">Semana ' + String(d.semana).padStart(2, "0") + (w && w.de && w.ate ? " · " + br(w.de) + " a " + br(w.ate) : "") + "</div>";
      }
      let subj = "";
      if (d.kind === "simulado") {
        const q = (d.simulado && d.simulado.questoes) || 50;
        subj = "Simulado " + q + "q";
      } else if (d.kind === "plano") {
        const discs = [...new Set((d.foco || []).map(pretty))];
        subj = discs.join(" · ") + (String(d.titulo || "").toLowerCase().includes("revisão da semana") ? " · rev. semana" : "");
      } else {
        subj = d.titulo;
      }
      html += '<div class="cp-cell"><b>' + dt.getDate() + "</b>" +
        '<strong class="cp-subj">' + esc(subj) + "</strong>" +
        '<span class="cp-meta">' + esc(calMetaParts(d).long) + "</span>" +
        (key === CAL.today ? "<em>Hoje</em>" : "") +
        (d.plano === "anterior" ? "<em>Plano anterior</em>" : "") +
        (d.revisao15 ? "<em>REV 15d</em>" : "") +
        (isDayDone(d) ? "<em>Concluído</em>" : "") + "</div>";
    }
    html += "</div>";
    return html;
  }

  function printCalendar() {
    if (!monthDays(CAL.month).length) return;
    const el = ensureCalPrint();
    el.innerHTML = "<h1>" + esc(monthLabel(CAL.month)) + "</h1>" + calPrintGridHTML() +
      '<p class="cp-legend">Aula · Simulado · Revisão 15 dias · Prova · Descanso · Sem aula · Concluído · Hoje</p>';
    document.body.classList.add("print-calendar");
    const done = () => { document.body.classList.remove("print-calendar"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 80);
  }

  function planLabelHTML() {
    if (!PLANO_ATIVO) return "";
    const diasProva = daysLeft();
    return '<div class="plan-label">' +
      '<div class="plan-label-main"><p class="plan-active">' + esc(planActiveLabel()) + "</p>" +
      '<p class="plan-prova">Prova em ' + br(META.prova) + " · " + diasProva + " dias</p></div>" +
      '<button class="icon-btn plan-info-btn" type="button" data-plan-info="1" aria-label="Sobre este cronograma">' + ICON.info + "</button>" +
      (planNavegavel().length > 1 ? '<button class="btn plan-switch-btn" type="button" data-plan-switch="1">Trocar cronograma</button>' : "") +
      "</div>";
  }

  function openPlanInfo() {
    if (sheet.open) { reopening = true; sheet.close(); }
    const p = PLANO_ATIVO;
    const mat = META.material || {};
    const posCorte = DAYS.filter((d) => d.data >= (META.corte || ""));
    const discs = [...new Set(posCorte.flatMap((d) => d.foco || []))];
    const complementares = ["Municipal", "Previdenciário", "Difusos", "Financeiro"].filter((x) => discs.indexOf(x) >= 0);
    $("#sheetDate").textContent = "Cronograma ativo";
    $("#sheetTitle").textContent = "Sobre este cronograma";
    $("#sheetBody").innerHTML =
      '<dl class="plan-facts">' +
      "<dt>Fonte</dt><dd>" + esc((p && p.fonte) || "Material enviado pela Mariana") + "</dd>" +
      "<dt>Início</dt><dd>" + (p ? br(p.inicio) : "—") + "</dd>" +
      "<dt>Prova</dt><dd>" + br(META.prova) + "</dd>" +
      "<dt>Semanas recebidas</dt><dd>" + (mat.semanasRecebidas || 0) + " de " + (mat.semanas || planWeekTotal()) + "</dd>" +
      "<dt>Cobertura do edital</dt><dd>Disciplinas do cronograma a partir do corte: " + esc(discs.join(", ")) + ". " +
      (complementares.length ? esc(complementares.join(", ")) + " entram como cobertura do plano anterior nos dias de revisão. " : "") +
      "A cobertura completa depende das semanas que ainda vão chegar pelo canal.</dd>" +
      "<dt>Fora do edital</dt><dd>Nenhum item do material foi identificado como fora do edital até agora.</dd>" +
      "<dt>Material ilegível</dt><dd>" + (mat.materiaisIlegiveis ? mat.materiaisIlegiveis + " material não pôde ser lido." : "Nenhum material ficou ilegível.") + "</dd>" +
      "<dt>Português</dt><dd>O material do PGE Aprovação ainda não trouxe Português; por isso ele entra como revisão semanal do plano anterior.</dd>" +
      "<dt>Histórico</dt><dd>Os dias antes de " + br(META.corte || (p && p.inicio) || "") + " ficam guardados com o selo “Plano anterior”. Progresso, notas, erros e simulados não mudam.</dd>" +
      "</dl>" +
      '<div class="btn-row"><button class="btn" type="button" data-close="1">Fechar</button></div>';
    if (typeof sheet.showModal === "function") sheet.showModal(); else sheet.setAttribute("open", "");
  }

  function openPlanSwitch() {
    if (planNavegavel().length < 2) return;
    if (sheet.open) { reopening = true; sheet.close(); }
    $("#sheetDate").textContent = "Cronograma";
    $("#sheetTitle").textContent = "Trocar cronograma";
    const cur = PLAN_VIEW === "ativo" && PLANO_ATIVO ? PLANO_ATIVO.id : PLAN_VIEW;
    $("#sheetBody").innerHTML = '<div class="plan-cards" role="group" aria-label="Escolher cronograma de leitura">' +
      planNavegavel().map((p) =>
        '<div class="plan-card' + (cur === p.id ? " is-active" : "") + '">' +
        "<strong>" + esc(p.nome) + "</strong>" +
        '<span class="mini">' + br(p.inicio) + " a " + br(p.fim) + "</span>" +
        '<span class="plan-card-foot">' + (cur === p.id ? '<span class="pill ok">Ativo</span>' : '<button class="btn" type="button" data-plan-pick="' + esc(p.id) + '">Ver</button>') + "</span></div>"
      ).join("") + "</div>" +
      (cur !== (PLANO_ATIVO && PLANO_ATIVO.id) ? '<div class="btn-row"><button class="btn ghost" type="button" data-plan-pick="ativo">Voltar ao cronograma ativo</button></div>' : "");
    if (typeof sheet.showModal === "function") sheet.showModal(); else sheet.setAttribute("open", "");
  }

  function pickPlan(id) {
    PLAN_VIEW = id === "ativo" ? "ativo" : (PLANOS.some((p) => p.id === id) ? id : "ativo");
    planSave();
    closeSheet();
    VIEWS.cronograma();
    const live = $("#planLive");
    if (live) {
      live.textContent = "";
      setTimeout(() => { live.textContent = PLAN_VIEW === "ativo" ? "Cronograma " + (PLANO_ATIVO ? PLANO_ATIVO.nome : "") + " ativo." : "Cronograma " + planName(PLAN_VIEW) + " ativo."; }, 60);
    }
  }

  function cronHeadHTML() {
    return '<div class="cron-head">' + calToggleHTML() +
      (hasGuide()
        ? '<button class="btn guide-entry-btn" type="button" data-guide-open="1" aria-label="Abrir Guia da FUNDATEC">' +
          ICON.book + '<span class="guide-lbl-short">Guia FUNDATEC</span><span class="guide-lbl-long">Guia da FUNDATEC</span></button>'
        : "") +
      "</div>" + planLabelHTML();
  }

  VIEWS.cronograma = function () {
    if (!PLANO_ATIVO || !DAYS.length) {
      view.classList.remove("is-cal");
      view.innerHTML = '<div class="card"><p class="kicker">Cronograma</p><h2>O cronograma está em preparação.</h2>' +
        '<p class="b-text">Assim que o material chegar, os dias aparecem aqui. Você pode pedir pelo canal Fale com o Prumo.</p></div>';
      updateAgentFab();
      return;
    }
    ensureCal();
    view.classList.toggle("is-cal", viewName === "cronograma" && CAL.mode === "calendar");
    if (CAL.mode === "calendar") {
      view.innerHTML = cronHeadHTML() + '<div id="calWrap">' + calBodyHTML() + "</div>";
      bindCalGrid();
      centerCalCell(CAL.focus);
      updateAgentFab();
      return;
    }
    const disc = ["Todas"].concat(DISC_LIST);
    view.innerHTML = cronHeadHTML() +
      '<div class="field"><label for="q">Buscar disciplina ou assunto</label>' +
      '<input id="q" type="search" placeholder="ex.: tributário, controle de constitucionalidade" autocomplete="off"></div>' +
      '<div class="filters" role="group" aria-label="Filtrar por disciplina">' +
      disc.map((x) => '<button class="chip" data-disc="' + esc(x) + '" aria-pressed="' + (filter === x) + '">' + esc(x) + "</button>").join("") +
      "</div>" +
      '<button class="btn ghost filters-more" type="button" id="filtersMore" aria-label="Mais disciplinas">Mais disciplinas →</button>' +
      '<div id="list"></div>';
    const q = $("#q");
    if (q) q.value = CAL.listQuery || "";
    renderList(CAL.listQuery || "");
    if (q) q.addEventListener("input", (e) => { CAL.listQuery = e.target.value; renderList(e.target.value); });
    const moreBtn = $("#filtersMore");
    if (moreBtn) moreBtn.addEventListener("click", () => {
      const f = $(".filters");
      if (f) f.scrollBy({ left: 240, behavior: "smooth" });
    });
  };

  function weekBandHTML(n) {
    const w = weekMeta(n);
    if (!w) return "";
    const all = weekDays(n);
    const done = all.filter(isDayDone).length;
    const now = planWeekNow();
    const isNow = now && now.n === n;
    return '<h2 class="week-band' + (isNow ? " is-now" : "") + '" aria-label="Semana ' + n + " de " + planWeekTotal() +
      (w.de && w.ate ? ", " + br(w.de) + " a " + br(w.ate) : "") + '">' +
      "<span>Semana " + String(n).padStart(2, "0") + (w.de && w.ate ? " · " + br(w.de) + " a " + br(w.ate) : "") + "</span>" +
      '<span class="week-count">' + done + "/" + all.length + " dias concluídos</span>" +
      (isNow ? '<button class="btn ghost week-today" type="button" data-week-today="1">Ir para hoje</button>' : "") +
      "</h2>";
  }

  function renderList(q) {
    const term = (q || "").toLowerCase();
    const rows = DAYS.filter((d) => {
      if (!inPlanView(d)) return false;
      const okDisc = filter === "Todas" || d.foco.indexOf(filter) >= 0;
      if (!okDisc) return false;
      if (!term) return true;
      const hay = (d.titulo + " " + d.blocks.map((b) => b.titulo + " " + b.detalhe).join(" ")).toLowerCase();
      return hay.indexOf(term) >= 0;
    });
    let html = "";
    let month = "";
    let semana = null;
    let grupo = false;
    rows.forEach((d) => {
      let faixa = "";
      if (d.plano === (PLANO_ATIVO && PLANO_ATIVO.id)) {
        if (d.semana && d.semana !== semana) {
          semana = d.semana;
          month = "";
          faixa = weekBandHTML(d.semana);
        }
      } else {
        semana = null;
        if (d.mes !== month) {
          month = d.mes;
          faixa = '<div class="sticky-month">' + month.charAt(0).toUpperCase() + month.slice(1) + "</div>";
        }
      }
      if (faixa) {
        if (grupo) html += "</section>";
        html += '<section class="list-group">' + faixa;
        grupo = true;
      }
      html += dayCard(d, { chev: true });
    });
    if (grupo) html += "</section>";
    if (rows.length && PLANO_ATIVO && PLAN_VIEW === "ativo") {
      const prox = Math.max(0, ...((PLANO_ATIVO.semanas || []).map((s) => s.n))) + 1;
      html += '<div class="week-pending" role="note"><strong>Semana ' + String(prox).padStart(2, "0") + " · aguardando o material</strong>" +
        "<span>Chega quando a Mariana enviar os PDFs restantes.</span></div>";
    }
    $("#list").innerHTML = html || '<p class="muted">Nada encontrado com esse filtro.</p>';
  }

  /* ---------------- guia da FUNDATEC ---------------- */
  const GUIDE_SLUGS = new Set([CAXIAS]);
  const GUIDE_CACHE = {};
  const GUIDE_UI = { q: "", disc: "Todas", returnMode: "list", calScroll: 0, timer: null };
  const hasGuide = () => GUIDE_SLUGS.has(CONC.active || CAXIAS);
  const normText = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const isGuideDesktop = () => window.matchMedia && window.matchMedia("(min-width: 768px)").matches;

  function openGuide() {
    if (viewName === "cronograma") {
      GUIDE_UI.returnMode = CAL.mode;
      if (CAL.mode === "list") {
        const q = $("#q");
        if (q) CAL.listQuery = q.value;
        CAL.listScroll = window.scrollY;
      } else {
        GUIDE_UI.calScroll = window.scrollY;
      }
    }
    go("guia");
  }

  function backToCronograma() {
    const mode = GUIDE_UI.returnMode || CAL.mode;
    const scrollPos = mode === "calendar" ? GUIDE_UI.calScroll : CAL.listScroll;
    CAL.mode = mode;
    calSave();
    go("cronograma");
    setTimeout(() => window.scrollTo(0, scrollPos || 0), 0);
  }

  function guideProvaBadge(uso) {
    const u = normText(uso);
    if (u.indexOf("amostra oficial") >= 0) return "Amostra oficial";
    if (u.indexOf("excluida") >= 0) return "Excluída";
    if (u.indexOf("incidencia") >= 0 || u.indexOf("secundario") >= 0) return "Secundária";
    if (u.indexOf("nao baixada") >= 0) return "Não baixada";
    return uso;
  }

  function guideEmptySection(msg, showClear) {
    return '<div class="g-empty-sec"><p>' + esc(msg) + "</p>" +
      (showClear ? '<button class="btn g-clear-btn" type="button" data-guide-clear="1">Limpar filtros</button>' : "") + "</div>";
  }

  function guideEmptyForFilter(isFiltered) {
    return guideEmptySection("Nenhum item para este filtro nesta seção.", isFiltered);
  }

  function guideFilterMatch(data) {
    const term = normText(GUIDE_UI.q.trim());
    const sel = GUIDE_UI.disc;
    const selNorm = sel === "Todas" ? "" : normText(sel);
    const matchDisc = (d) => !selNorm || normText(d) === selNorm;
    const matchText = (...parts) => !term || normText(parts.join(" ")).indexOf(term) >= 0;

    const top15 = data.top15.filter((x) => matchDisc(x.disciplina) && matchText(x.disciplina, x.assunto, x.artigos, x.sumulaTema || "Sem tese confirmada", x.fonte));
    const disciplinas = data.disciplinas.filter((x) => matchDisc(x.disciplina) && matchText(x.disciplina, x.questoes, x.amostraPct, x.pesoEdital));
    const subtemas = data.subtemas.filter((x) => matchDisc(x.disciplina) && matchText(x.disciplina, x.subtema, x.fonte));
    const leiSeca = data.leiSeca.itens.filter((x) => matchDisc(x.disciplina) && matchText(x.disciplina, x.disciplinaCurta, x.artigos, x.fonte));
    const jurForDisc = selNorm
      ? data.jurisprudencia.itens.filter((x) => (x.disciplinas || []).some((d) => normText(d) === selNorm))
      : data.jurisprudencia.itens;
    const jurisprudencia = jurForDisc.filter((x) => matchText(x.sumulaTema, x.resumo, x.fonte, (x.disciplinas || []).join(" ")));
    const mapa = data.mapa.filter((x) => matchDisc(x.disciplina) && matchText(x.prova, "Q" + x.q, x.disciplina, x.subtema));
    const provas = data.provas.filter((x) => matchText(x.prova, x.cargo, x.uso, x.fonteLabel));
    const foraMatch = (!selNorm || selNorm === normText("Fora do edital")) && matchText("Fora do edital", data.foraEdital.texto, "Lajeado Q11-Q15 Q21-Q22 Q25 Soledade Q14-Q18 Q21-Q30");
    const tangaraMatch = (!selNorm || normText(data.tangara.texto).indexOf(selNorm.replace(/^direito\s+/, "")) >= 0) && matchText(data.tangara.titulo, data.tangara.texto, "Não confirmado");
    const fontes = data.fontes.filter((x) => matchText(x.label, x.url));
    const ficouDeFora = data.ficouDeFora.filter((x) => matchText(x.titulo, x.texto));

    return {
      isFiltered: !!(term || selNorm),
      term, sel, selNorm,
      top15, disciplinas, subtemas, leiSeca, jurForDisc, jurisprudencia, mapa, provas, foraMatch, tangaraMatch, fontes, ficouDeFora,
    };
  }

  function guideTop15HTML(rows, desktop, isFiltered) {
    if (!rows.length) return guideEmptyForFilter(isFiltered);
    if (desktop) {
      return '<div class="g-table-wrap"><table class="g-table g-table-top15">' +
        '<caption>Top 15 assuntos de maior retorno</caption>' +
        '<thead><tr><th scope="col" class="col-prio">Prioridade</th><th scope="col" class="col-assunto">Assunto</th><th scope="col" class="col-art">Artigos para ler</th><th scope="col" class="col-sum">Súmula/Tema</th></tr></thead><tbody>' +
        rows.map((r) =>
          "<tr>" +
          '<th scope="row"><span class="g-rank">#' + r.rank + '</span> <span class="g-t-disc">' + esc(r.disciplina) + "</span></th>" +
          "<td><strong>" + esc(r.assunto) + '</strong><span class="g-subline">Fonte: ' + esc(r.fonte) + "</span></td>" +
          "<td>" + esc(r.artigos) + "</td>" +
          "<td>" + (r.sumulaTema ? '<span class="g-badge">' + esc(r.sumulaTema) + "</span>" : '<span class="g-muted-lbl">Sem tese confirmada</span>') + "</td>" +
          "</tr>"
        ).join("") + "</tbody></table></div>";
    }
    return '<div class="g-cards">' + rows.map((r) =>
      '<article class="g-card">' +
      '<div class="g-card-top"><span class="g-rank-circle">#' + r.rank + '</span><span class="g-disc-kicker">' + esc(r.disciplina) + "</span></div>" +
      '<h3 class="g-card-title">' + esc(r.assunto) + "</h3>" +
      '<dl class="g-dl">' +
      "<div><dt>Artigos</dt><dd>" + esc(r.artigos) + "</dd></div>" +
      "<div><dt>Súmula/Tema</dt><dd>" + (r.sumulaTema ? '<span class="g-badge">' + esc(r.sumulaTema) + "</span>" : '<span class="g-muted-lbl">Sem tese confirmada</span>') + "</dd></div>" +
      "<div><dt>Fonte</dt><dd>" + esc(r.fonte) + "</dd></div>" +
      "</dl></article>"
    ).join("") + "</div>";
  }

  function guideIncidenciaHTML(data, rows, desktop, isFiltered) {
    if (!rows.length) return guideEmptyForFilter(isFiltered);
    const notes = (data.leituraNotas || []).map((n) => '<p class="g-note-p">' + esc(n) + "</p>").join("");
    const totalLine = '<p class="g-total-line"><strong>Total:</strong> ' + data.disciplinasTotal.questoes + " questões (" +
      data.resumo.dentroEdital + " dentro do edital · " + data.resumo.foraEdital + " fora do edital) · " + esc(data.disciplinasTotal.amostraPct) + "</p>";
    if (desktop) {
      return '<div class="g-table-wrap"><table class="g-table g-table-inc">' +
        '<caption>Incidência por disciplina na amostra oficial e peso no edital de Caxias</caption>' +
        '<thead><tr><th scope="col" class="col-disc">Disciplina</th><th scope="col" class="col-q">Questões</th><th scope="col" class="col-pct">% da amostra</th><th scope="col" class="col-peso">Peso no edital</th></tr></thead><tbody>' +
        rows.map((r) => {
          const pesoCell = r.foraEdital ? '<span class="g-muted-lbl">Sem peso</span>' : esc(r.pesoEdital);
          const discCell = r.foraEdital ? '<span class="g-badge g-badge-neutral">Fora do edital</span>' : esc(r.disciplina);
          return "<tr><th scope=\"row\">" + discCell + "</th><td>" + r.questoes + "</td><td>" + esc(r.amostraPct) + "</td><td>" + pesoCell + "</td></tr>";
        }).join("") +
        (!isFiltered ? '<tr class="g-total-row"><th scope="row">Total</th><td>' + data.disciplinasTotal.questoes + "</td><td>" + esc(data.disciplinasTotal.amostraPct) + "</td><td>" + esc(data.disciplinasTotal.pesoEdital) + "</td></tr>" : "") +
        "</tbody></table></div>" + (!isFiltered ? totalLine + notes : "");
    }
    return '<div class="g-cards">' + rows.map((r) => {
      const pesoVal = parseInt(String(r.pesoEdital || "0"), 10) || 0;
      const barW = Math.min(100, Math.round((pesoVal / 25) * 100));
      return '<article class="g-card">' +
        '<div class="g-card-top">' +
        (r.foraEdital ? '<span class="g-badge g-badge-neutral">Fora do edital</span>' : '<h3 class="g-card-disc">' + esc(r.disciplina) + "</h3>") +
        "</div>" +
        '<dl class="g-dl g-dl-inline">' +
        "<div><dt>Questões</dt><dd>" + r.questoes + " " + (r.questoes === 1 ? "questão" : "questões") + "</dd></div>" +
        "<div><dt>% da amostra</dt><dd>" + esc(r.amostraPct) + "</dd></div>" +
        (r.foraEdital
          ? '<div><dt>Peso no edital</dt><dd><span class="g-muted-lbl">Sem peso no edital de Caxias</span></dd></div>'
          : '<div><dt>Peso no edital</dt><dd class="g-peso-dd"><span>' + esc(r.pesoEdital) + '</span><span class="g-peso-bar" aria-hidden="true"><i style="width:' + barW + '%"></i></span></dd></div>') +
        "</dl></article>";
    }).join("") + "</div>" + (!isFiltered ? totalLine + notes : "");
  }

  function guideSubtemasHTML(rows, desktop, isFiltered) {
    if (!rows.length) return guideEmptyForFilter(isFiltered);
    if (desktop) {
      return '<div class="g-table-wrap"><table class="g-table g-table-sub">' +
        '<caption>Subtemas mais cobrados por disciplina</caption>' +
        '<thead><tr><th scope="col">Disciplina</th><th scope="col">Subtema</th><th scope="col">Questões</th><th scope="col">Fonte</th></tr></thead><tbody>' +
        rows.map((r) =>
          "<tr><th scope=\"row\">" + esc(r.disciplina) + "</th><td>" + esc(r.subtema) + "</td><td>" + r.questoes + "</td><td>" + esc(r.fonte) + "</td></tr>"
        ).join("") + "</tbody></table></div>";
    }
    const groups = new Map();
    rows.forEach((r) => {
      if (!groups.has(r.disciplina)) groups.set(r.disciplina, []);
      groups.get(r.disciplina).push(r);
    });
    let html = "";
    groups.forEach((items, disc) => {
      html += '<div class="g-group"><h3>' + esc(disc) + " · " + items.length + (items.length === 1 ? " subtema" : " subtemas") + "</h3>" +
        '<div class="g-cards">' + items.map((r) =>
          '<article class="g-card">' +
          '<div class="g-card-head"><strong>' + esc(r.subtema) + '</strong><span class="g-badge">' + r.questoes + (r.questoes === 1 ? " questão" : " questões") + "</span></div>" +
          '<p class="g-card-src"><span class="g-lbl">Fonte:</span> ' + esc(r.fonte) + "</p></article>"
        ).join("") + "</div></div>";
    });
    return html;
  }

  function guideLeiSecaHTML(data, rows, desktop, isFiltered) {
    const intro = '<p class="g-draft-note">A versão completa, com artigo por questão e padrão de pegadinha, chega até ' + esc(data.parte2Prazo) + ".</p>";
    if (!rows.length) return intro + guideEmptyForFilter(isFiltered);
    const body = desktop
      ? '<div class="g-table-wrap"><table class="g-table g-table-ls">' +
        '<caption>Lei seca citada na amostra (em elaboração)</caption>' +
        '<thead><tr><th scope="col">Disciplina</th><th scope="col">Leis e artigos para ler</th><th scope="col">Fonte na amostra</th></tr></thead><tbody>' +
        rows.map((r) =>
          '<tr><th scope="row">' + esc(r.disciplina) + "</th><td>" + esc(r.artigos) + "</td><td>" + esc(r.fonte) + "</td></tr>"
        ).join("") + "</tbody></table></div>"
      : '<div class="g-cards">' + rows.map((r) =>
          '<article class="g-card"><h3 class="g-card-disc">' + esc(r.disciplina) + "</h3>" +
          '<dl class="g-dl"><div><dt>Artigos</dt><dd>' + esc(r.artigos) + "</dd></div>" +
          "<div><dt>Fonte</dt><dd>" + esc(r.fonte) + "</dd></div></dl></article>"
        ).join("") + "</div>";
    const traps = !isFiltered && data.leiSeca.pegadinhas
      ? '<div class="g-neutral-box"><p>' + esc(data.leiSeca.pegadinhas) + "</p></div>"
      : "";
    return intro + body + traps;
  }

  function guideJurisHTML(data, f, desktop) {
    const intro = '<p class="g-draft-note">A versão completa, com artigo por questão e padrão de pegadinha, chega até ' + esc(data.parte2Prazo) + ".</p>";
    if (f.sel !== "Todas" && !f.jurForDisc.length) {
      return intro + guideEmptySection("Nenhuma tese confirmada para " + f.sel + " ainda. A varredura final chega até " + data.parte2Prazo + ".", f.isFiltered);
    }
    if (!f.jurisprudencia.length) return intro + guideEmptyForFilter(f.isFiltered);
    if (desktop) {
      return intro + '<div class="g-table-wrap"><table class="g-table g-table-jur">' +
        '<caption>Jurisprudência identificada na amostra (em elaboração)</caption>' +
        '<thead><tr><th scope="col">Súmula/Tema</th><th scope="col">Resumo de uma linha</th><th scope="col">Fonte na amostra</th></tr></thead><tbody>' +
        f.jurisprudencia.map((r) =>
          '<tr><th scope="row"><span class="g-badge">' + esc(r.sumulaTema) + "</span></th><td>" + esc(r.resumo) + "</td><td>" + esc(r.fonte) + "</td></tr>"
        ).join("") + "</tbody></table></div>";
    }
    return intro + '<div class="g-cards">' + f.jurisprudencia.map((r) =>
      '<article class="g-card">' +
      '<div class="g-card-top"><span class="g-badge">' + esc(r.sumulaTema) + "</span></div>" +
      '<p class="g-card-resumo">' + esc(r.resumo) + "</p>" +
      '<p class="g-card-src"><span class="g-lbl">Fonte:</span> ' + esc(r.fonte) + "</p></article>"
    ).join("") + "</div>";
  }

  function guideMapaHTML(rows, desktop, isFiltered) {
    if (!rows.length) return guideEmptyForFilter(isFiltered);
    if (desktop) {
      return '<div class="g-table-wrap"><table class="g-table g-table-mapa">' +
        '<caption>Mapa questão a questão das provas oficiais</caption>' +
        '<thead><tr><th scope="col">Prova</th><th scope="col">Q</th><th scope="col">Disciplina</th><th scope="col">Subtema</th></tr></thead><tbody>' +
        rows.map((r) =>
          "<tr><th scope=\"row\">" + esc(r.prova) + "</th><td>Q" + r.q + "</td><td>" + esc(r.disciplina) + "</td><td>" + esc(r.subtema) + "</td></tr>"
        ).join("") + "</tbody></table></div>";
    }
    const byProva = new Map();
    rows.forEach((r) => {
      if (!byProva.has(r.prova)) byProva.set(r.prova, []);
      byProva.get(r.prova).push(r);
    });
    let groupsHtml = "";
    byProva.forEach((items, prova) => {
      groupsHtml += '<div class="g-mapa-group"><h3>' + esc(prova) + " · " + items.length + (items.length === 1 ? " questão" : " questões") + "</h3>" +
        '<ul class="g-mapa-list">' + items.map((r) =>
          '<li class="g-mapa-row"><span class="g-q-badge">Q' + r.q + '</span><span class="g-mapa-info"><span class="g-mapa-disc">' + esc(r.disciplina) + '</span><span class="g-mapa-sub">' + esc(r.subtema) + "</span></span></li>"
        ).join("") + "</ul></div>";
    });
    return '<details class="g-mapa-details"' + (isFiltered ? " open" : "") + ">" +
      "<summary>Mapa questão a questão · " + rows.length + (rows.length === 1 ? " questão" : " questões") + "</summary>" +
      '<div class="g-mapa-body">' + groupsHtml + "</div></details>";
  }

  function guideProvasHTML(data, f, desktop) {
    const any = f.provas.length || f.foraMatch || f.tangaraMatch || f.fontes.length || f.ficouDeFora.length;
    if (!any) return guideEmptyForFilter(f.isFiltered);
    let html = "";
    if (f.provas.length) {
      if (desktop) {
        html += '<div class="g-table-wrap"><table class="g-table g-table-provas">' +
          '<caption>Provas analisadas e critérios de inclusão</caption>' +
          '<thead><tr><th scope="col">Prova</th><th scope="col">Cargo</th><th scope="col">Questões</th><th scope="col">Uso</th><th scope="col">Fonte</th></tr></thead><tbody>' +
          f.provas.map((p) => {
            const badge = guideProvaBadge(p.uso);
            const acc = p.fonteLabel + " de " + p.prova + " — Abre em nova aba";
            return "<tr><th scope=\"row\">" + esc(p.prova) + "</th><td>" + esc(p.cargo) + "</td><td>" + p.questoes + "</td><td>" +
              '<span class="g-badge g-badge-neutral">' + esc(badge) + "</span>" +
              (p.uso !== badge ? '<span class="g-subline">' + esc(p.uso) + "</span>" : "") +
              "</td><td>" + (p.fonteUrl ? '<a class="g-ext-link" href="' + esc(p.fonteUrl) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(acc) + '">' + esc(p.fonteLabel) + "</a>" : esc(p.fonteLabel)) + "</td></tr>";
          }).join("") + "</tbody></table></div>";
      } else {
        html += '<div class="g-cards">' + f.provas.map((p) => {
          const badge = guideProvaBadge(p.uso);
          const acc = p.fonteLabel + " de " + p.prova + " — Abre em nova aba";
          return '<article class="g-card">' +
            '<div class="g-card-head"><h3>' + esc(p.prova) + '</h3><span class="g-badge g-badge-neutral">' + esc(badge) + "</span></div>" +
            '<p class="g-card-src">' + esc(p.cargo) + " · " + p.questoes + (p.questoes === 1 ? " questão" : " questões") + "</p>" +
            (p.uso !== badge ? '<p class="g-card-src">' + esc(p.uso) + "</p>" : "") +
            (p.fonteUrl ? '<a class="btn ghost g-ext-btn" href="' + esc(p.fonteUrl) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(acc) + '">' + esc(p.fonteLabel) + "</a>" : "") +
            "</article>";
        }).join("") + "</div>";
      }
    }
    if (f.foraMatch) {
      html += '<div class="g-neutral-box"><h3>Fora do edital</h3>' +
        '<p><strong>23 questões · Lajeado Q11-Q15, Q21-Q22, Q25; Soledade Q14-Q18, Q21-Q30.</strong></p>' +
        "<p>" + esc(data.foraEdital.texto) + "</p></div>";
    }
    if (f.tangaraMatch) {
      html += '<div class="g-neutral-box"><div class="g-card-head"><h3>' + esc(data.tangara.titulo) + '</h3><span class="g-badge g-badge-neutral">' + esc(data.tangara.badge) + "</span></div>" +
        '<p><strong>Levantamento secundário; não entra na contagem oficial.</strong></p>' +
        "<p>" + esc(data.tangara.texto) + "</p></div>";
    }
    if (f.ficouDeFora.length) {
      html += '<div class="g-neutral-box"><h3>O que ficou de fora</h3><ul class="g-plain-list">' +
        f.ficouDeFora.map((x) => "<li>" + (x.titulo ? "<strong>" + esc(x.titulo) + ":</strong> " : "") + esc(x.texto) + "</li>").join("") +
        "</ul></div>";
    }
    if (f.fontes.length) {
      html += '<div class="g-sources"><h3>Fontes oficiais e referências</h3><ul class="g-source-list">' +
        f.fontes.map((x) =>
          '<li><a class="g-ext-link" href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(x.label + " — Abre em nova aba") + '">' +
          '<span class="g-src-lbl">' + esc(x.label) + '</span><span class="g-src-url">' + esc(x.url) + "</span></a></li>"
        ).join("") + "</ul></div>";
    }
    return html;
  }

  function renderGuideSections(data) {
    const container = $("#guiaSections");
    if (!container) return;
    const f = guideFilterMatch(data);
    const desktop = isGuideDesktop();
    const editalTotal = data.disciplinas.filter((d) => !d.foraEdital).length;
    const editalShown = f.disciplinas.filter((d) => !d.foraEdital).length;

    const counter = $("#guiaCounter");
    if (counter) {
      counter.textContent = "Mostrando " + f.top15.length + " de " + data.top15.length + " assuntos · " +
        editalShown + " de " + editalTotal + " disciplinas" + (f.sel === "Fora do edital" ? " (Fora do edital)" : "");
    }
    const clearBtn = $("#guiaClear");
    if (clearBtn) clearBtn.hidden = !f.isFiltered;
    const pNote = $("#guidePrintNote");
    if (pNote) pNote.hidden = !f.isFiltered;

    container.innerHTML =
      '<section class="g-sec" id="sec-top15">' +
      '<h2 id="guia-top15" tabindex="-1">1. Top 15 assuntos</h2>' +
      (data.top15Nota ? '<p class="g-sec-sub">' + esc(data.top15Nota) + "</p>" : "") +
      guideTop15HTML(f.top15, desktop, f.isFiltered) + "</section>" +

      '<section class="g-sec" id="sec-incidencia">' +
      '<h2 id="guia-incidencia" tabindex="-1">2. Incidência por disciplina</h2>' +
      guideIncidenciaHTML(data, f.disciplinas, desktop, f.isFiltered) + "</section>" +

      '<section class="g-sec" id="sec-subtemas">' +
      '<h2 id="guia-subtemas" tabindex="-1">3. Subtemas mais cobrados</h2>' +
      guideSubtemasHTML(f.subtemas, desktop, f.isFiltered) + "</section>" +

      '<section class="g-sec" id="sec-leiseca">' +
      '<div class="g-sec-head"><h2 id="guia-leiseca" tabindex="-1">4. Lei seca</h2><span class="g-badge g-badge-neutral">Rascunho</span></div>' +
      guideLeiSecaHTML(data, f.leiSeca, desktop, f.isFiltered) + "</section>" +

      '<section class="g-sec" id="sec-jurisprudencia">' +
      '<div class="g-sec-head"><h2 id="guia-jurisprudencia" tabindex="-1">5. Jurisprudência</h2><span class="g-badge g-badge-neutral">Rascunho</span></div>' +
      guideJurisHTML(data, f, desktop) + "</section>" +

      '<section class="g-sec" id="sec-mapa">' +
      '<h2 id="guia-mapa" tabindex="-1">6. Mapa questão a questão</h2>' +
      guideMapaHTML(f.mapa, desktop, f.isFiltered) + "</section>" +

      '<section class="g-sec" id="sec-provas">' +
      '<h2 id="guia-provas" tabindex="-1">7. Provas usadas, fora do edital e fontes</h2>' +
      guideProvasHTML(data, f, desktop) + "</section>";
  }

  function renderGuidePage(data) {
    const discOpts = ["Todas"].concat(data.disciplinas.map((d) => d.disciplina));
    view.innerHTML =
      '<div class="g-page">' +
      '<a class="g-skip" href="#guiaBody">Pular para o conteúdo</a>' +
      '<div class="g-top-bar"><button class="btn ghost g-back" type="button" data-guide-back="1">← Cronograma</button></div>' +
      '<div class="card hero g-hero">' +
      '<p class="kicker">' + esc(data.kicker) + "</p>" +
      '<h1 id="guiaH1">Guia de estudo prioritário — FUNDATEC</h1>' +
      '<p class="goals">' + data.resumo.provasOficiais + " provas de Procurador · " + data.resumo.questoes + " questões (" +
      data.resumo.dentroEdital + " dentro e " + data.resumo.foraEdital + " fora do edital) · atualizado em " + esc(data.atualizadoEm) + "</p>" +
      '<div class="btn-row">' +
      '<a class="btn primary g-hero-btn" href="#guia-top15" data-guide-jump="guia-top15">Ir para o Top 15</a>' +
      '<button class="btn g-hero-btn" type="button" data-guide-print="1">' + ICON.print + " Imprimir guia</button>" +
      "</div>" +
      '<p class="g-print-note" id="guidePrintNote" hidden>A impressão sai completa.</p>' +
      "</div>" +

      '<div class="g-status-strip" role="status">' +
      '<span class="g-badge g-badge-neutral">Em elaboração</span>' +
      '<span class="g-status-txt">Parte 1 concluída · Parte 2 até ' + esc(data.parte2Prazo) + " · Lei seca e jurisprudência em elaboração.</span>" +
      '<span class="g-status-date">Atualizado em ' + esc(data.atualizadoEm) + "</span>" +
      "</div>" +

      '<div class="g-sample-warn">' +
      '<span class="g-warn-ico">' + ICON.info + "</span>" +
      "<div><strong>Amostra pequena:</strong> 2 provas de Procurador (Lajeado/RS 2025 e Soledade/RS 2025), 80 questões. Não são provas de PGM: 23 questões (28,8%) ficaram fora das 11 disciplinas do edital. A incidência é indicativa, não uma previsão da prova de Caxias.</div>" +
      "</div>" +

      '<div class="card g-how">' +
      "<h2>Como usar</h2>" +
      "<ul><li>Peso no edital decide quanto tempo estudar.</li><li>A amostra ajuda a escolher subtemas; não somar as duas porcentagens.</li></ul>" +
      "</div>" +

      '<nav class="g-toc" aria-label="Nesta página">' +
      '<a class="btn ghost g-toc-link" href="#guia-top15" data-guide-jump="guia-top15">Top 15</a>' +
      '<a class="btn ghost g-toc-link" href="#guia-incidencia" data-guide-jump="guia-incidencia">Incidência</a>' +
      '<a class="btn ghost g-toc-link" href="#guia-subtemas" data-guide-jump="guia-subtemas">Subtemas</a>' +
      '<a class="btn ghost g-toc-link" href="#guia-leiseca" data-guide-jump="guia-leiseca">Lei seca</a>' +
      '<a class="btn ghost g-toc-link" href="#guia-jurisprudencia" data-guide-jump="guia-jurisprudencia">Jurisprudência</a>' +
      '<a class="btn ghost g-toc-link" href="#guia-mapa" data-guide-jump="guia-mapa">Mapa</a>' +
      '<a class="btn ghost g-toc-link" href="#guia-provas" data-guide-jump="guia-provas">Provas e fontes</a>' +
      "</nav>" +

      '<div id="guiaBody" tabindex="-1">' +
      '<div class="g-filter-bar">' +
      '<div class="field g-filter-q"><label for="guiaSearch">Buscar disciplina ou assunto</label>' +
      '<input id="guiaSearch" type="search" placeholder="ex.: improbidade, crase, licitação" autocomplete="off"></div>' +
      '<div class="field g-filter-d"><label for="guiaDisc">Disciplina</label>' +
      '<select id="guiaDisc">' + discOpts.map((x) => '<option value="' + esc(x) + '">' + esc(x) + "</option>").join("") + "</select></div>" +
      '<button class="btn ghost g-clear-btn" type="button" id="guiaClear" data-guide-clear="1" hidden>Limpar filtros</button>' +
      "</div>" +
      '<p class="g-counter" id="guiaCounter" aria-live="polite"></p>' +
      '<div id="guiaSections"></div>' +
      "</div></div>";

    const qEl = $("#guiaSearch");
    const dEl = $("#guiaDisc");
    if (qEl) {
      qEl.value = GUIDE_UI.q;
      qEl.addEventListener("input", (e) => {
        GUIDE_UI.q = e.target.value;
        if (GUIDE_UI.timer) clearTimeout(GUIDE_UI.timer);
        GUIDE_UI.timer = setTimeout(() => renderGuideSections(data), 150);
      });
    }
    if (dEl) {
      dEl.value = GUIDE_UI.disc;
      dEl.addEventListener("change", (e) => {
        GUIDE_UI.disc = e.target.value;
        renderGuideSections(data);
      });
    }
    renderGuideSections(data);
    updateAgentFab();
  }

  function ensureGuidePrint() {
    let el = document.getElementById("guidePrint");
    if (!el) {
      el = document.createElement("section");
      el.id = "guidePrint";
      el.setAttribute("aria-hidden", "true");
      document.body.appendChild(el);
    }
    return el;
  }

  function printGuide() {
    const slug = CONC.active || CAXIAS;
    const data = GUIDE_CACHE[slug];
    if (!data) return;
    const pNote = $("#guidePrintNote");
    if (pNote) pNote.hidden = !(GUIDE_UI.q.trim() || GUIDE_UI.disc !== "Todas");
    const el = ensureGuidePrint();
    const un = { isFiltered: false, sel: "Todas", selNorm: "", jurForDisc: data.jurisprudencia.itens, jurisprudencia: data.jurisprudencia.itens, provas: data.provas, foraMatch: true, tangaraMatch: true, fontes: data.fontes, ficouDeFora: data.ficouDeFora };
    el.innerHTML =
      '<div class="gp-head"><p class="gp-kicker">' + esc(data.kicker) + "</p>" +
      "<h1>Guia de estudo prioritário — FUNDATEC</h1>" +
      "<p>" + data.resumo.provasOficiais + " provas de Procurador · " + data.resumo.questoes + " questões (" + data.resumo.dentroEdital + " dentro e " + data.resumo.foraEdital + " fora do edital) · atualizado em " + esc(data.atualizadoEm) + "</p>" +
      "<p>Parte 1 concluída · Parte 2 até " + esc(data.parte2Prazo) + " · Lei seca e jurisprudência em elaboração.</p>" +
      '<div class="gp-warn"><strong>Amostra pequena:</strong> 2 provas de Procurador (Lajeado/RS 2025 e Soledade/RS 2025), 80 questões. Não são provas de PGM: 23 questões (28,8%) ficaram fora das 11 disciplinas do edital. A incidência é indicativa, não uma previsão da prova de Caxias.</div>' +
      "</div>" +
      '<section class="gp-sec gp-break"><h2>1. Top 15 assuntos</h2>' + guideTop15HTML(data.top15, true, false) + "</section>" +
      '<section class="gp-sec gp-break"><h2>2. Incidência por disciplina</h2>' + guideIncidenciaHTML(data, data.disciplinas, true, false) + "</section>" +
      '<section class="gp-sec"><h2>3. Subtemas mais cobrados</h2>' + guideSubtemasHTML(data.subtemas, true, false) + "</section>" +
      '<section class="gp-sec gp-break"><h2>4. Lei seca (Rascunho)</h2>' + guideLeiSecaHTML(data, data.leiSeca.itens, true, false) + "</section>" +
      '<section class="gp-sec gp-break"><h2>5. Jurisprudência (Rascunho)</h2>' + guideJurisHTML(data, un, true) + "</section>" +
      '<section class="gp-sec gp-break"><h2>6. Mapa questão a questão</h2>' + guideMapaHTML(data.mapa, true, false) + "</section>" +
      '<section class="gp-sec"><h2>7. Provas usadas, fora do edital e fontes</h2>' + guideProvasHTML(data, un, true) + "</section>";
    document.body.classList.add("print-guide");
    const done = () => { document.body.classList.remove("print-guide"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 80);
  }

  VIEWS.guia = async function () {
    const slug = CONC.active || CAXIAS;
    if (!hasGuide()) {
      view.innerHTML =
        '<div class="g-page"><div class="g-top-bar"><button class="btn ghost g-back" type="button" data-guide-back="1">← Cronograma</button></div>' +
        '<div class="card g-state-card"><p class="kicker">Guia de estudo</p><h1>Guia de estudo prioritário — FUNDATEC</h1>' +
        '<p class="b-text">Guia em preparação para este concurso.</p></div></div>';
      return;
    }
    if (GUIDE_CACHE[slug]) { renderGuidePage(GUIDE_CACHE[slug]); return; }
    view.innerHTML =
      '<div class="g-page"><div class="g-top-bar"><button class="btn ghost g-back" type="button" data-guide-back="1">← Cronograma</button></div>' +
      '<div class="card g-state-card"><p class="b-text">Carregando o guia…</p></div></div>';
    try {
      const r = await fetch("/guides/" + encodeURIComponent(slug) + ".json", { headers: { accept: "application/json" } });
      if (r.status === 401) { location.replace("/login"); return; }
      if (r.status === 404) {
        if (viewName === "guia") {
          view.innerHTML =
            '<div class="g-page"><div class="g-top-bar"><button class="btn ghost g-back" type="button" data-guide-back="1">← Cronograma</button></div>' +
            '<div class="card g-state-card"><p class="kicker">Guia de estudo</p><h1>Guia de estudo prioritário — FUNDATEC</h1>' +
            '<p class="b-text">Guia em preparação para este concurso.</p></div></div>';
        }
        return;
      }
      if (!r.ok) throw new Error("fetch");
      const data = await r.json();
      GUIDE_CACHE[slug] = data;
      if (viewName === "guia") renderGuidePage(data);
    } catch (err) {
      if (viewName === "guia") {
        view.innerHTML =
          '<div class="g-page"><div class="g-top-bar"><button class="btn ghost g-back" type="button" data-guide-back="1">← Cronograma</button></div>' +
          '<div class="card g-state-card"><p class="b-text">Não foi possível carregar o guia.</p>' +
          '<div class="btn-row"><button class="btn primary" type="button" data-guide-retry="1">Tentar de novo</button></div></div></div>';
      }
    }
  };

  if (window.matchMedia) {
    const gmq = window.matchMedia("(min-width: 768px)");
    const onGmq = () => {
      const slug = CONC.active || CAXIAS;
      if (viewName === "guia" && GUIDE_CACHE[slug]) renderGuideSections(GUIDE_CACHE[slug]);
    };
    if (gmq.addEventListener) gmq.addEventListener("change", onGmq);
  }

  VIEWS.revisao = function () {
    const wins = DAYS.filter((d) => d.revisao15);
    const since = iso(new Date(Date.now() - 15 * 864e5));
    const errs = S.errors.filter((e) => e.data >= since);
    const byDisc = {};
    errs.forEach((e) => { (byDisc[e.disc] = byDisc[e.disc] || []).push(e); });

    let html =
      '<div class="card hero"><p class="kicker">A cada 15 dias</p><h2>Revisar o que já foi visto</h2>' +
      '<p class="goals">A revisão pega as disciplinas do período e as questões que você errou, e monta uma bateria curta: 60 min de resumo, 45 min de questões erradas, 15 min de regras.</p></div>' +
      '<div class="section-head"><h2>Marcos no cronograma</h2></div>' +
      wins.map((d) => {
        const r = d.revisao15;
        const left = Math.ceil((parseISO(r.ate) - parseISO(todayISO())) / 864e5);
        const when = left === 0 ? "hoje" : left > 0 ? "em " + left + " dias" : "há " + Math.abs(left) + " dias";
        return '<div class="card" style="padding:16px;margin-bottom:10px"><div class="b-head"><strong>' + br(r.ate) + "</strong>" +
          '<span class="pill">' + when + "</span></div>" +
          '<p class="b-text">' + r.disciplinas.map(esc).join(" · ") + "</p>" +
          '<div class="btn-row" style="margin-top:10px"><button class="btn" data-open="' + d.data + '">Abrir o dia</button></div></div>';
      }).join("") +
      '<div class="section-head"><h2>Seus erros nos últimos 15 dias</h2><span class="muted">' + errs.length + "</span></div>";

    if (!errs.length) {
      html += '<p class="muted">Nenhum erro registrado nos últimos 15 dias. Registre no Caderno de erros assim que errar — é isso que vira a sua revisão.</p>';
    } else {
      html += Object.keys(byDisc).map((disc) => {
        const list = byDisc[disc];
        return '<div class="card" style="padding:16px;margin-bottom:10px"><div class="b-head"><strong>' + esc(disc) + '</strong><span class="pill warn">' + list.length + " erros</span></div>" +
          '<p class="b-text">Refaça 2 questões de cada tema abaixo e releia a regra antes.</p>' +
          "<ul>" + list.slice(0, 6).map((e) => "<li>" + esc(e.tema || "(sem tema)") + " — " + esc(e.motivo) + "</li>").join("") + "</ul>" +
          "</div>";
      }).join("");
      html += '<div class="btn-row"><button class="btn primary" data-print-review="1">' + ICON.print + " Imprimir bateria de revisão</button></div>";
    }
    view.innerHTML = html;
  };

  VIEWS.erros = function () {
    const formHTML =
      '<form id="errForm"><div class="field"><label for="e-disc">Disciplina</label><select id="e-disc">' +
      DISC_LIST.map((x) => '<option>' + esc(x) + "</option>").join("") + "</select></div>" +
      '<div class="field"><label for="e-tema">Tema ou questão</label><input id="e-tema" type="text" placeholder="ex.: reserva de plenário" required></div>' +
      '<div class="field"><label for="e-motivo">Por que errou</label><select id="e-motivo"><option>Lei seca</option><option>Jurisprudência</option><option>Interpretação</option><option>Desatenção</option><option>Não vi o assunto</option></select></div>' +
      '<div class="field"><label for="e-obs">O que aprendi (opcional)</label><textarea id="e-obs" placeholder="A regra em uma frase."></textarea></div>' +
      '<div class="btn-row"><button class="btn primary" type="submit">Salvar erro</button><button class="btn ghost" type="button" id="expBtn">Exportar</button><button class="btn danger" type="button" id="clrBtn">Limpar tudo</button></div></form>';

    const listHTML = S.errors.length
      ? S.errors.slice().sort((a, b) => b.data.localeCompare(a.data)).map((e) =>
          '<div class="err-item"><div class="top"><strong>' + esc(e.disc) + " · " + esc(e.tema) + '</strong><button class="btn ghost" data-del="' + e.id + '" aria-label="Apagar erro">✕</button></div>' +
          "<p>" + esc(e.motivo) + (e.obs ? " — " + esc(e.obs) : "") + '</p><p class="mini">' + br(e.data) + "</p></div>").join("")
      : '<p class="muted">Nada ainda. Cada erro salvo aqui alimenta a revisão de 15 dias.</p>';

    const hasErrors = S.errors.length > 0;
    const headHTML = '<div class="section-head"><h2>Registrados</h2><span class="muted">' + S.errors.length + "</span></div>";
    view.innerHTML = hasErrors
      ? headHTML + listHTML + '<details class="err-form"><summary>Adicionar erro</summary><div class="card" style="padding:16px;margin-top:10px">' + formHTML + "</div></details>"
      : '<div class="card" style="padding:16px">' + formHTML + "</div>" + headHTML + listHTML;

    $("#errForm").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const item = {
        id: newId(),
        ts: Date.now(),
        data: todayISO(),
        disc: $("#e-disc").value,
        tema: $("#e-tema").value.trim(),
        motivo: $("#e-motivo").value,
        obs: $("#e-obs").value.trim(),
      };
      S.errors.push(item);
      save(); renderChrome(); queueError(item); VIEWS.erros();
    });
    $("#expBtn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(S.errors, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "caderno-de-erros.json";
      a.click();
      URL.revokeObjectURL(a.href);
    });
    $("#clrBtn").addEventListener("click", () => {
      if (confirm("Apagar todos os erros? Não dá para desfazer.")) {
        S.errors.forEach((e) => queueErrorDelete(e.id));
        S.errors = []; save(); renderChrome(); VIEWS.erros();
      }
    });
  };

  VIEWS.progresso = function () {
    const blocks = totalBlocks();
    const done = Object.keys(S.done).filter((k) => S.done[k]).length;
    let streak = 0;
    for (let i = 0; i < 400; i++) {
      const d = dayByDate(iso(new Date(Date.now() - i * 864e5)));
      if (!d) continue;
      if (isDayDone(d)) streak++;
      else if (i > 0) break;
    }
    const perDisc = {};
    DAYS.forEach((d) => d.blocks.forEach((b, i) => {
      const ds = b.disc ? [b.disc] : b.discs || [];
      ds.forEach((raw) => {
        const name = raw.indexOf("DIREITO") === 0 || raw === "LÍNGUA PORTUGUESA" ? pretty(raw) : raw;
        perDisc[name] = perDisc[name] || { t: 0, d: 0 };
        perDisc[name].t++;
        if (S.done[key(d.data, i)]) perDisc[name].d++;
      });
    }));
    const sims = DAYS.filter((d) => d.kind === "simulado" && S.sim[d.data]);
    const lessonRows = Object.keys(S.lessons || {}).sort().reverse();

    view.innerHTML =
      '<div class="grid">' +
      '<div class="stat"><b>' + overall() + '%</b><span>do plano concluído</span></div>' +
      '<div class="stat"><b>' + done + "/" + blocks + '</b><span>blocos feitos</span></div>' +
      '<div class="stat"><b>' + streak + '</b><span>dias seguidos</span></div>' +
      '<div class="stat"><b>' + S.errors.length + '</b><span>erros no caderno</span></div></div>' +
      '<div class="section-head"><h2>Por disciplina</h2></div>' +
      Object.keys(perDisc).sort((a, b) => perDisc[b].t - perDisc[a].t).map((n) => {
        const x = perDisc[n];
        const p = Math.round((x.d / x.t) * 100);
        return '<div class="disc-row"><div><div class="name">' + esc(n) + '</div><div class="bar"><i style="width:' + p + '%"></i></div></div><div class="num">' + p + "%</div></div>";
      }).join("") +
      '<div class="section-head"><h2>Simulados</h2></div>' +
      (sims.length ? sims.map((d) => '<div class="err-item"><div class="top"><strong>' + br(d.data) + '</strong><span class="pill brand">' + S.sim[d.data] + "/" + ((d.simulado && d.simulado.questoes) || 50) + "</span></div></div>").join("")
        : '<p class="muted">Nenhum placar registrado. Nos domingos, abra o dia e clique em “Registrar placar”.</p>') +
      '<div class="section-head"><h2>Aulas</h2></div>' +
      (lessonRows.length ? lessonRows.map((date) => {
        const l = S.lessons[date];
        return '<div class="err-item"><div class="top"><strong>' + br(date) + '</strong><span class="pill ' + (l.completed ? "ok" : "brand") + '">' + (l.hits || 0) + "/" + (l.total || 20) + '</span></div>' +
          '<p class="mini">' + (l.completed ? "Aula concluída" : (!(l.hits || 0) && !(l.seconds || 0) ? "Não iniciada" : "Em andamento")) + (l.seconds ? " · " + Math.max(1, Math.round(l.seconds / 60)) + " min" : "") + '</p></div>';
      }).join("") : '<p class="muted">Nenhuma aula respondida ainda. Abra a aula do dia em Hoje.</p>');
  };

const BACKLOG = [
    { s: "done", w: "Hoje", t: "Cronograma PGE reiniciado com o material novo", d: "A partir de 18/12, o dia 1 recomeça na ordem das semanas do material PGE Aprovação, agora com os conteúdos de Processo nos tribunais e Controle de constitucionalidade. Simulados, aulas, progresso, notas e check-in da Mariana ficam intactos." },
    { s: "done", w: "Hoje", t: "Ajustes de acessibilidade e tela", d: "Folha do dia ocupando a largura toda no celular, menu lateral prendendo o foco com Esc para fechar, aulas não iniciadas identificadas no Desempenho e botão Sair com alvo de 48 px." },
    { s: "done", w: "Hoje", t: "Cronograma na ordem do material PGE Aprovação", d: "A partir de 14/12, os dias seguem as semanas do material enviado pela Mariana, com Português e jurisprudência dentro do dia, faixa de semana na lista e o histórico anterior preservado com o selo Plano anterior." },
    { s: "done", w: "Hoje", t: "Observações do dia com salvamento automático", d: "Anote no próprio dia com contador, estados de salvamento, rascunho no aparelho, aviso de erro e impressão como texto. Só você vê, por conta e concurso." },
    { s: "done", w: "Hoje", t: "Cronograma recomeça na segunda 07/12", d: "Todas as matérias voltam ao primeiro tópico em 07/12; 04/12 e 05/12 ficam como histórico e o simulado de 06/12 não muda." },
    { s: "done", w: "Hoje", t: "Calendário maior com matérias visíveis", d: "Células ampliadas no celular, tablet e desktop mostrando as matérias do dia sem cortar, selos sem sobreposição e impressão mensal completa." },
    { s: "done", w: "Hoje", t: "Simulado de 100 questões e matérias do início", d: "A partir de 06/12, os simulados seguem a prova real (100 questões em 5h); de 04/12 em diante, todas as disciplinas recomeçam pelo tópico inicial." },
    { s: "done", w: "Hoje", t: "Guia de estudo prioritário da FUNDATEC", d: "Top 15 assuntos, incidência por disciplina, subtemas, lei seca e jurisprudência em rascunho, mapa das 80 questões e impressão completa." },
    { s: "done", w: "Hoje", t: "Acompanhe o andamento dos pedidos", d: "Cada pedido mostra as etapas com data e hora na folha, do pedido recebido ao no ar." },
    { s: "done", w: "Hoje", t: "Cronograma em calendário", d: "Veja o mês inteiro, com a meta de cada dia, navegação por teclado e impressão do mês; a lista continua sendo o padrão." },
    { s: "done", w: "Hoje", t: "Ajustes de tela do estudo", d: "Começar a aula sem rolar, simulado com um relógio e título inteiro, filtros com sinal de rolagem, revisão com distância em dias e nada escondido atrás do botão do Prumo." },
    { s: "done", w: "Hoje", t: "Login e progresso no banco", d: "E-mail e senha, sessão de 30 dias. Progresso, erros, aulas e simulados no Postgres e de volta em qualquer aparelho." },
    { s: "done", w: "Hoje", t: "Aula completa por dia", d: "Leitor com módulos, seções recolhíveis, exemplos, jurisprudência conferida e progresso por seção." },
    { s: "done", w: "Hoje", t: "20 questões com correção imediata", d: "Uma por vez, alternativas destacadas, explicação, base legal, placar e refazer só os erros." },
    { s: "done", w: "Hoje", t: "Importação de aula por JSON", d: "Endpoint autenticado por IMPORT_TOKEN, idempotente por data e módulo, sem editar o site." },
    { s: "done", w: "Hoje", t: "Painel de aulas", d: "Acertos, erros e tempo da aula no painel, no histórico e no Caderno de Erros." },
    { s: "done", w: "Hoje", t: "Backup diário e semanal", d: "Dump com SHA-256 no Blob privado, retenção de 7 e 28 dias e teste de restauração mensal." },
    { s: "done", w: "Hoje", t: "Cronograma completo até 25/01", d: "59 dias, 214 blocos, 8 simulados de domingo e 3 marcos de revisão de 15 dias." },
    { s: "done", w: "Hoje", t: "Menu lateral recolhível", d: "No desktop recolhe para ícones; no celular abre como gaveta." },
    { s: "done", w: "Hoje", t: "Progresso, caderno de erros e exportação", d: "Blocos, anotações, erros por disciplina e motivo; exportação completa em JSON." },
    { s: "done", w: "Hoje", t: "Check-in e lembrete", d: "Botão envia o check-in do dia por e-mail. Sem check-in, o agente lembra no dia seguinte." },
    { s: "done", w: "Hoje", t: "Revisão de 15 dias", d: "Três datas no calendário e a bateria com as disciplinas do período e os erros." },
    { s: "next", w: "Pr\u00f3ximo", t: "Anexo de PDF no chat", d: "Envie um PDF de até 10 MB no Fale com o Prumo; o texto é lido no servidor e o arquivo fica privado na sua conta." },
    { s: "next", w: "Pr\u00f3ximo", t: "Publicar as aulas dos próximos dias", d: "28/11 já está no ar; os demais dias mostram “em preparação” até o JSON chegar." },
    { s: "done", w: "Hoje", t: "Simulado de domingo com 50 questões", d: "50 questões conferidas, uma por vez, 2h30, correção com base legal, placar por disciplina, erros no caderno e retomada após recarregar." },
    { s: "done", w: "Hoje", t: "Relógio fixo e fim automático do simulado", d: "O tempo fica na barra do topo enquanto você rola; ao zerar, a prova encerra sozinha, bloqueia as alternativas e abre o resultado." },
    { s: "done", w: "Hoje", t: "Multi-concurso", d: "Seletor só para quem tem 2 ou mais vínculos; cada concurso guarda o próprio progresso, erros e simulados." },
    { s: "done", w: "Hoje", t: "Retomar simulado com o tempo certo", d: "O cartão mostra quantas questões já foram respondidas e quanto resta, e o botão vira “Retomar simulado”." },
    { s: "done", w: "Hoje", t: "Tema claro, escuro e do sistema", d: "Seletor no menu, preferência guardada no aparelho, sem piscada ao carregar e barra do navegador combinando." },
    { s: "done", w: "Hoje", t: "Caderno atualiza ao encerrar o simulado", d: "Os erros do simulado aparecem no Caderno e no selo assim que a correção termina, sem recarregar." },
    { s: "next", w: "Pr\u00f3ximo", t: "Flashcards com repetição espaçada", d: "Cartões gerados dos erros, voltando em 1, 3, 7, 15 e 30 dias." },
    { s: "next", w: "Pr\u00f3ximo", t: "Placar por tópico", d: "Acerto por assunto, para achar o buraco antes da prova." },
    { s: "idea", w: "Depois", t: "Histórico de simulados", d: "Evolução por disciplina e gráfico simples em SVG." },
    { s: "idea", w: "Depois", t: "Modo offline (PWA) com login", d: "Abrir sem rede; login e fila precisam funcionar offline." },
    { s: "idea", w: "Depois", t: "Metas semanais e notificações", d: "Lembrete no horário que ela escolher, sem e-mail." },
    { s: "idea", w: "Depois", t: "Ajuste de fonte e exportar PDF", d: "Tamanho de letra e o dia ou a semana em PDF." },
    { s: "idea", w: "Depois", t: "Redação e peça processual", d: "Treino corrigido da Prova Prática, com estrutura e critérios." },
    { s: "idea", w: "Depois", t: "Plano B e comparador de nota de corte", d: "Redistribuir blocos perdidos e comparar o desempenho com a nota de corte estimada." },
  ];
  const LABEL = { done: "No ar", next: "Em seguida", idea: "Ideia" };

  VIEWS.novidades = function () {
    view.innerHTML =
      '<div class="card hero"><p class="kicker">Versão 1.0</p><h2>O que já entrou e o que vem</h2>' +
      '<p class="goals">Backlog vivo da plataforma. Cada item entra só depois de testado no celular.</p></div>' +
      '<div class="section-head"><h2>Seus dados</h2></div>' +
      '<div class="card" style="padding:16px;margin-bottom:12px">' +
      '<p class="b-text">Login, progresso, erros e simulados ficam no seu banco, no servidor. O aparelho guarda uma cópia para abrir sem sinal; a fila sobe quando a rede volta.</p>' +
      '<div class="btn-row" style="margin-top:10px"><a class="btn ghost" href="/api/app?action=export">Baixar meus dados</a><a class="btn ghost" href="/senha.html">Trocar senha</a><label class="btn ghost" for="importFile">Importar progresso</label><input id="importFile" type="file" accept=".json,application/json" hidden><button class="btn danger" type="button" id="eraseBtn">Apagar conta</button></div></div>' +
      '<div class="section-head"><h2>Sugestões</h2></div>' +
      '<div class="card" style="padding:16px;margin-bottom:12px">' +
      '<p class="b-text">Sua ideia vai por e-mail para o assistente. Ele analisa todo dia se dá para implementar com segurança e qualidade, e responde.</p>' +
      '<form id="sugForm" style="margin-top:12px">' +
      '<div class="field"><label for="s-titulo">O que você quer melhorar?</label>' +
      '<input id="s-titulo" type="text" required placeholder="ex.: quero um resumo do dia em uma tela só"></div>' +
      '<div class="field"><label for="s-detalhe">Como seria ideal para você</label>' +
      '<textarea id="s-detalhe" placeholder="O que te atrapalha hoje e como ficaria melhor no celular."></textarea></div>' +
      '<div class="field"><label for="s-tipo">Tipo</label><select id="s-tipo">' +
      '<option>Meu estudo</option><option>Interface</option><option>Conteúdo</option><option>Outro</option></select></div>' +
      '<div class="btn-row"><button class="btn primary" type="submit">' + ICON.mail + ' Enviar sugestão</button></div></form></div>' +
      '<div id="sugList">' + sugListHTML() + "</div>" +
      '<div class="section-head"><h2>Backlog</h2></div>' +
      '<ul class="log">' + BACKLOG.map((x) =>
        '<li><span class="st ' + x.s + '"></span><div><span class="when">' + LABEL[x.s] + " · " + esc(x.w) + "</span><h3>" + esc(x.t) + "</h3><p>" + esc(x.d) + "</p></div></li>").join("") +
      "</ul>";

    $("#sugForm").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const titulo = $("#s-titulo").value.trim();
      if (!titulo) return;
      const item = {
        id: String(Date.now()),
        data: todayISO(),
        titulo: titulo,
        detalhe: $("#s-detalhe").value.trim(),
        tipo: $("#s-tipo").value,
        status: "enviada",
      };
      S.sugestoes.push(item);
      save();
      const body =
        "Sugestão para a plataforma Prumo\n\n" +
        "Título: " + item.titulo + "\n" +
        "Tipo: " + item.tipo + "\n" +
        "Data: " + br(item.data) + "\n\n" +
        (item.detalhe ? "Como seria ideal: " + item.detalhe + "\n\n" : "") +
        "Enviada pela aba Novidades.\n";
      location.href =
        "mailto:lucasgallon90@gmail.com?subject=" +
        encodeURIComponent("SUGESTAO " + item.data + " " + item.id.slice(-4)) +
        "&body=" + encodeURIComponent(body);
      $("#sugList").innerHTML = sugListHTML();
      ev.target.reset();
    });

    $("#importFile").addEventListener("change", async (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (!data || typeof data !== "object") throw new Error("formato");
        if (!confirm("Importar este progresso para a sua conta? Ele entra como o mais recente.")) return;
        Object.assign(S.done, data.done || {});
        Object.assign(S.notes, data.notes || {});
        Object.assign(S.checkin, data.checkin || {});
        Object.assign(S.sim, data.sim || {});
        (data.errors || []).forEach((e) => {
          const id = e.id && /^[0-9a-f-]{36}$/i.test(e.id) ? e.id : newId();
          if (!S.errors.some((x) => x.id === id)) S.errors.push(Object.assign({}, e, { id: id, ts: e.ts || Date.now() }));
        });
        const dates = new Set();
        Object.keys(data.done || {}).forEach((k) => { if (data.done[k]) dates.add(k.split("#")[0]); });
        Object.keys(data.notes || {}).forEach((d) => { if (data.notes[d]) dates.add(d); });
        Object.keys(data.checkin || {}).forEach((d) => { if (data.checkin[d]) dates.add(d); });
        save();
        dates.forEach((d) => queueProgress(d));
        S.errors.forEach((e) => queueError(e));
        Object.keys(S.sim).forEach((d) => queueSim(d));
        go(currentView());
        alert("Progresso importado. Sincronizando com o servidor.");
      } catch (err) {
        alert("Arquivo inválido. Use o JSON baixado na página antiga.");
      }
      ev.target.value = "";
    });

    $("#eraseBtn").addEventListener("click", async () => {
      const v = prompt("Isso apaga conta, progresso, erros e simulados. Digite APAGAR para confirmar:");
      if (v !== "APAGAR") return;
      try {
        const r = await fetch("/api/app?action=account", {
          method: "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ confirm: "APAGAR" }),
        });
        if (r.ok) location.replace("/login"); else alert("Não foi possível apagar agora.");
      } catch (e) { alert("Sem conexão. Tente de novo."); }
    });
  };

  function sugListHTML() {
    if (!S.sugestoes.length) return '<p class="muted">Nenhuma sugestão sua ainda.</p>';
    return S.sugestoes.slice().reverse().map((s) =>
      '<div class="err-item"><div class="top"><strong>' + esc(s.titulo) + '</strong><span class="pill">' + esc(s.tipo) + "</span></div>" +
      (s.detalhe ? "<p>" + esc(s.detalhe) + "</p>" : "") +
      '<p class="mini">' + br(s.data) + " · " + esc(s.status || "enviada") + "</p></div>").join("");
  }

  function pretty(raw) {
    const map = {
      "LÍNGUA PORTUGUESA": "Português", "DIREITO CONSTITUCIONAL": "Constitucional", "DIREITO ADMINISTRATIVO": "Administrativo",
      "DIREITO TRIBUTÁRIO": "Tributário", "DIREITO PROCESSUAL CIVIL": "Processual Civil", "DIREITO MUNICIPAL": "Municipal",
      "DIREITO CIVIL": "Civil", "DIREITO AMBIENTAL E URBANÍSTICO": "Ambiental", "DIREITO PREVIDENCIÁRIO E SEGURIDADE SOCIAL": "Previdenciário",
      "DIREITO E PROCESSO DO TRABALHO": "Trabalho", "DIREITOS DIFUSOS E COLETIVOS": "Difusos", "DIREITO FINANCEIRO-ORÇAMENTÁRIO": "Financeiro",
    };
    return map[raw] || raw;
  }

  /* ---------------- observações do dia ---------------- */
  let dayNoteFlush = null;
  let dayNoteOnline = null;
  const NOTE_LIMIT = 2000;
  const noteCP = (s) => Array.from(s).length;
  const noteFmt = (n) => n.toLocaleString("pt-BR");
  const NOTE_ICON = {
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l6 6L20 6"/></svg>',
    off: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M7 17h9a4 4 0 0 0 1.5-7.7A5.5 5.5 0 0 0 7.2 9.3M5.6 12.3A3.5 3.5 0 0 0 7 17"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 17H3zM12 9v5M12 17h.01"/></svg>',
  };
  const NOTE_STATES = {
    vazio: "", digitando: "Salvando…", salvo: "Salvo agora", offline: "Salvo neste aparelho",
    auth: "Entre para salvar na sua conta", error: "Não foi possível salvar",
  };

  function mountDayNote(d) {
    const date = d.data;
    const ta = $("#dayNote");
    if (!ta) return;
    const count = $("#dayNoteCount");
    const live = $("#dayNoteLive");
    const stateEl = $("#dayNoteState");
    const retry = $("#dayNoteRetry");
    const extra = $("#dayNoteExtra");
    const authLine = $("#dayNoteAuth");
    const printBox = $("#dayNotePrint");
    const printText = $("#dayNotePrintText");
    const draftKey = KEY + ".draft.note." + (CONC.active || CAXIAS) + "." + date;
    const pendingKey = () => "progress:" + (CONC.active || CAXIAS) + ":" + date;
    const readDraft = () => { try { return localStorage.getItem(draftKey); } catch (e) { return null; } };
    const writeDraft = (v) => { try { v ? localStorage.setItem(draftKey, v) : localStorage.removeItem(draftKey); } catch (e) {} };
    let timer = null;
    let kind = "vazio";
    let announced = 0;
    let transient = "";
    let transientUntil = 0;

    const isPending = () => readQueue().some((x) => x.key === pendingKey());
    const hasText = () => ta.value.trim().length > 0;

    function paintPrint() {
      if (!printBox) return;
      printBox.hidden = !hasText();
      if (printText) printText.textContent = ta.value;
    }
    function paintExtra() {
      if (!extra) return;
      const n = noteCP(ta.value);
      let msg = "";
      if (Date.now() < transientUntil) msg = transient;
      else if (n >= NOTE_LIMIT) msg = "Limite de 2.000 caracteres atingido.";
      else if (n >= 1800) msg = "Faltam " + (NOTE_LIMIT - n) + " caracteres.";
      else if (kind === "offline") msg = "Envio quando a conexão voltar.";
      extra.textContent = msg;
      extra.hidden = !msg;
    }
    function paintCount() {
      const n = noteCP(ta.value);
      if (count) {
        count.textContent = noteFmt(n) + "/2.000 caracteres";
        count.classList.toggle("warn", n >= 1800);
      }
      const marks = [500, 1000, 1500, 1800, 2000];
      let mark = 0;
      marks.forEach((m) => { if (n >= m) mark = m; });
      if (mark > announced && live) { live.textContent = noteFmt(n) + " de 2.000 caracteres"; announced = mark; }
      if (n < announced) announced = 0;
      paintExtra();
      paintPrint();
    }
    function setState(k) {
      kind = k;
      if (stateEl) {
        const icon = k === "salvo" ? NOTE_ICON.ok : k === "offline" ? NOTE_ICON.off : (k === "error" || k === "auth") ? NOTE_ICON.warn : "";
        stateEl.className = "note-state" + (k === "vazio" || k === "digitando" ? "" : " note-state--" + k);
        stateEl.innerHTML = icon + (NOTE_STATES[k] ? "<span>" + NOTE_STATES[k] + "</span>" : "");
      }
      if (retry) retry.hidden = k !== "error";
      if (authLine) authLine.hidden = k !== "auth";
      paintExtra();
    }
    function showTransient(msg) { transient = msg; transientUntil = Date.now() + 4000; paintExtra(); }
    function afterFlush(res) {
      if (!ta.isConnected) return;
      if (res && res.status === "auth") return setState("auth");
      if (isPending()) return setState((!navigator.onLine || (res && res.status === "offline")) ? "offline" : "error");
      writeDraft(hasText() ? ta.value : "");
      setState(hasText() ? "salvo" : "vazio");
    }
    async function saveNow() {
      if (timer) { clearTimeout(timer); timer = null; }
      const v = ta.value;
      const t = v.trim() ? v : "";
      if (t) S.notes[date] = t; else delete S.notes[date];
      writeDraft(t);
      save();
      if (ta.isConnected) setState("digitando");
      queueProgress(date, true);
      const res = await flushQueue({ on401: () => { if (ta.isConnected) setState("auth"); } });
      afterFlush(res);
    }

    const pending0 = isPending();
    const draft = readDraft();
    if (draft !== null && !pending0 && draft !== (S.notes[date] || "")) writeDraft("");
    ta.value = pending0 && draft !== null ? draft : (S.notes[date] || "");
    if (noteCP(ta.value) > NOTE_LIMIT) ta.value = Array.from(ta.value).slice(0, NOTE_LIMIT).join("");
    paintCount();
    if (pending0) {
      setState(navigator.onLine ? "digitando" : "offline");
      if (navigator.onLine) flushQueue({ on401: () => { if (ta.isConnected) setState("auth"); } }).then(afterFlush);
    } else {
      setState(hasText() ? "salvo" : "vazio");
    }

    ta.addEventListener("input", () => {
      let v = ta.value;
      if (noteCP(v) > NOTE_LIMIT) { v = Array.from(v).slice(0, NOTE_LIMIT).join(""); ta.value = v; showTransient("Limite de 2.000 caracteres atingido."); }
      writeDraft(v);
      paintCount();
      setState("digitando");
      if (timer) clearTimeout(timer);
      timer = setTimeout(saveNow, 800);
    });
    ta.addEventListener("blur", () => { if (timer) saveNow(); });
    ta.addEventListener("focus", () => { try { ta.scrollIntoView({ block: "nearest" }); } catch (e) {} });
    ta.addEventListener("paste", (e) => {
      const cd = e.clipboardData || window.clipboardData;
      if (!cd) return;
      const text = cd.getData("text");
      if (!text) return;
      const start = ta.selectionStart || 0;
      const end = ta.selectionEnd || 0;
      const before = ta.value.slice(0, start);
      const after = ta.value.slice(end);
      if (noteCP(before + text + after) <= NOTE_LIMIT) return;
      e.preventDefault();
      const room = Math.max(0, NOTE_LIMIT - noteCP(before) - noteCP(after));
      const insert = Array.from(text).slice(0, room).join("");
      ta.value = before + insert + after;
      const pos = (before + insert).length;
      try { ta.setSelectionRange(pos, pos); } catch (err) {}
      showTransient("Colei só os primeiros 2.000 caracteres.");
      ta.dispatchEvent(new Event("input"));
    });
    if (retry) retry.addEventListener("click", () => saveNow());

    dayNoteFlush = () => { if (timer) saveNow(); };
    dayNoteOnline = () => {
      if (!ta.isConnected) return;
      if (isPending()) {
        if (timer) saveNow();
        else flushQueue({ on401: () => setState("auth") }).then(afterFlush);
      } else if (kind === "offline" || kind === "error") setState(hasText() ? "salvo" : "vazio");
    };
  }

  /* ---------------- sheet ---------------- */
  function openDay(isoStr) {
    const d = dayByDate(isoStr);
    if (!d) return;
    if (sheet.open) { reopening = true; sheet.close(); }
    $("#sheetDate").textContent = longDate(d.data);
    $("#sheetTitle").textContent = d.titulo;
    $("#sheetBody").innerHTML =
      '<div class="meta" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">' + chipsDay(d) +
      (d.plano === "anterior" ? '<span class="pill plan-pill">Plano anterior</span>' : "") +
      '<span class="pill brand">' + d.blocks.reduce((n, b) => n + b.min, 0) + " min</span></div>" +
      (d.kind === "plano" && d.semana && weekMeta(d.semana)
        ? '<div class="sheet-week">Semana ' + String(d.semana).padStart(2, "0") + " de " + String(planWeekTotal()).padStart(2, "0") +
          " · " + br(weekMeta(d.semana).de) + " a " + br(weekMeta(d.semana).ate) + "</div>"
        : "") +
      reviewBanner(d) + simHTML(d) +
      (d.remarcado ? '<p class="day-remarcado">' + ICON.info + " Aula remarcada do material: o simulado deste dia venceu a data e esta aula passou para o dia seguinte.</p>" : "") +
      (d.obs ? '<p class="b-text" style="margin-bottom:12px">' + esc(d.obs) + "</p>" : "") +
      blocksHTML(d) +
      jurisHTML(d) +
      '<div class="day-note">' +
      '<div class="day-note-editor">' +
      '<label for="dayNote">Observações do dia</label>' +
      '<textarea id="dayNote" maxlength="2000" aria-describedby="dayNoteHint dayNoteCount" placeholder="O que travou, o que ficou claro, o que revisar amanhã."></textarea>' +
      '<p class="day-note-hint" id="dayNoteHint">Só você vê. Fica salvo neste aparelho e na sua conta.</p>' +
      '<p class="day-note-support"><span class="day-note-count" id="dayNoteCount">0/2.000 caracteres</span>' +
      '<span class="note-state" id="dayNoteState" role="status"></span>' +
      '<button type="button" class="note-retry" id="dayNoteRetry" hidden>Tentar de novo</button></p>' +
      '<p class="day-note-extra" id="dayNoteExtra" hidden></p>' +
      '<p class="day-note-auth" id="dayNoteAuth" hidden>Entre para salvar na sua conta. <a href="/login">Entrar</a></p>' +
      '<span class="visually-hidden" id="dayNoteLive" aria-live="polite"></span>' +
      "</div>" +
      '<div class="day-note-print" id="dayNotePrint" hidden><p class="day-note-print-title">Observações do dia</p><p class="day-note-print-text" id="dayNotePrintText"></p></div>' +
      "</div>" +
      '<div class="btn-row"><button class="btn primary" data-complete-day="' + d.data + '">' + ICON.check + " Concluir o dia</button>" +
      '<button class="btn" data-checkin="' + d.data + '">' + ICON.mail + " Enviar check-in</button>" +
      '<button class="btn ghost" data-print="' + d.data + '">' + ICON.print + " Imprimir</button></div>";
    if (typeof sheet.showModal === "function") sheet.showModal(); else sheet.setAttribute("open", "");
    mountDayNote(d);
  }

  function closeSheet() {
    if (sheet.open) sheet.close(); else sheet.removeAttribute("open");
  }

  let reopening = false;
  function printNode(isoStr) {
    if (!sheet.open) openDay(isoStr);
    document.body.classList.add("print-sheet");
    const done = () => { document.body.classList.remove("print-sheet"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 80);
  }

  function checkinMail(isoStr) {
    const d = dayByDate(isoStr);
    const done = d ? doneCount(d) : 0;
    const total = d ? d.blocks.length : 0;
    const errs = S.errors.filter((e) => e.data === isoStr).length;
    const body =
      "Check-in do plano — " + br(isoStr) + "\n\n" +
      "Blocos concluídos: " + done + " de " + total + "\n" +
      "Erros registrados hoje: " + errs + "\n" +
      (S.notes[isoStr] ? "\nAnotação: " + S.notes[isoStr] + "\n" : "") +
      "\nEnviado pela plataforma Prumo.";
    location.href = "mailto:lucasgallon90@gmail.com?subject=" + encodeURIComponent("CHECKIN " + isoStr) + "&body=" + encodeURIComponent(body);
  }

  /* ---------------- timers ---------------- */
  function startTimer(k, minutes) {
    S.timer = { k, end: Date.now() + minutes * 60000, min: minutes, start: Date.now() };
    save();
    paintTimers();
  }
  function paintTimers() {
    const t = S.timer;
    $$("[data-timer-label]").forEach((el) => {
      const k = el.dataset.timerLabel;
      if (t && t.k === k) {
        el.hidden = false;
        const left = Math.max(0, t.end - Date.now());
        const m = Math.floor(left / 60000);
        const s = Math.floor((left % 60000) / 1000);
        el.textContent = left ? m + ":" + String(s).padStart(2, "0") : "tempo!";
      } else el.hidden = true;
    });
    $$("[data-simclock]").forEach((el) => {
      if (t && t.k === "sim:" + el.dataset.simclock) {
        const left = Math.max(0, t.end - Date.now());
        const prefix = el.dataset.simRestante ? "Restam " : "";
        el.textContent = prefix + (left ? hms(Math.ceil(left / 1000)) : "00:00:00");
        if (!left && el.dataset.simRestante && viewName === "simulado" && SIM && !SIM.finished && !SIM_UI.finishing && !SIM_UI.autoFailed) finishSimulado(true);
      }
    });
  }
  setInterval(paintTimers, 1000);

  /* ---------------- simulado ---------------- */
  let SIM = null;
  let SIM_DATE = null;
  const SIM_UI = { index: 0, saving: false, finishing: false, autoFailed: false };
  const SIM_CACHE = {};
  const LETTERS = ["A", "B", "C", "D"];

  function simRemaining() {
    if (!S.timer || S.timer.k !== "sim:" + SIM_DATE) return simMeta(SIM_DATE).tempo * 60;
    return Math.max(0, Math.ceil((S.timer.end - Date.now()) / 1000));
  }

  function simTimeUp() {
    return Boolean(S.timer && S.timer.k === "sim:" + SIM_DATE && S.timer.end - Date.now() <= 0);
  }

  function setSimTopbar(on) {
    const cd = $("#countdown");
    const clock = $("#topbarClock");
    if (!clock) return;
    if (on && SIM_DATE) {
      cd.hidden = true;
      clock.hidden = false;
      clock.dataset.simclock = SIM_DATE;
      clock.dataset.simRestante = "1";
      clock.textContent = "Restam " + hms(simRemaining());
    } else {
      cd.hidden = false;
      clock.hidden = true;
      delete clock.dataset.simclock;
      delete clock.dataset.simRestante;
    }
  }

  async function openSimulado(date) {
    if (!date) return;
    if (sheet.open) closeSheet();
    setTitle("Simulado", "Carregando…");
    view.innerHTML = '<div class="card" style="padding:20px"><p class="b-text">Carregando o simulado…</p></div>';
    window.scrollTo({ top: 0, behavior: "auto" });

    let data = SIM_CACHE[date];
    if (!data) {
      try {
        const r = await fetch(api("/api/app?action=simulado&date=" + encodeURIComponent(date)), { headers: { accept: "application/json" } });
        if (r.status === 401) { location.replace("/login"); return; }
        if (!r.ok) throw new Error("fetch");
        data = await r.json();
        SIM_CACHE[date] = data;
      } catch (err) {
        view.innerHTML = '<div class="card" style="padding:20px"><h2>Não consegui abrir o simulado agora</h2>' +
          '<p class="b-text">Tente de novo em instantes.</p><button class="btn" data-nav="hoje">Voltar para Hoje</button></div>';
        return;
      }
    }
    if (!data.finished) {
      const picks = (S.simPicks && S.simPicks[date]) || {};
      (data.questions || []).forEach((q) => {
        if (Object.prototype.hasOwnProperty.call(picks, q.id)) { q.choice = picks[q.id]; q.answered = true; }
      });
    }
    SIM = data;
    SIM_DATE = date;
    SIM_UI.index = 0;
    SIM_UI.saving = false;
    SIM_UI.autoFailed = false;

    if (!data.prepared) {
      viewName = "simulado";
      go("simulado");
      return;
    }

    if (!data.finished) {
      const timer = S.timer;
      if (!timer || timer.k !== "sim:" + date) startTimer("sim:" + date, simMeta(date).tempo);
      const first = data.questions.findIndex((q) => !q.answered);
      SIM_UI.index = first >= 0 ? first : 0;
    }
    viewName = "simulado";
    go("simulado");
    if (!data.finished && simTimeUp()) finishSimulado(true);
  }

  function simQuestionHTML() {
    if (!SIM) return "";
    if (!SIM.questions.length) return '<p class="muted">Simulado em preparação.</p>';
    const q = SIM.questions[SIM_UI.index];
    if (!q) return "";
    const selected = q.choice;
    const expired = simTimeUp();
    const isLast = SIM_UI.index === SIM.questions.length - 1;
    const alts = q.alternatives.map((text, i) =>
      '<button type="button" class="q-alt' + (selected === i ? " is-selected" : "") + '" data-sim-choice="' + i + '"' +
      ' aria-pressed="' + (selected === i ? "true" : "false") + '"' + (expired ? " disabled" : "") + ">" +
      '<span class="q-letter">' + LETTERS[i] + "</span><span>" + esc(text) + "</span>" +
      (selected === i ? '<span class="q-pick" aria-hidden="true">✓</span>' : "") + "</button>"
    ).join("");
    return '<div class="q-card sim-q"><p class="q-kicker">Questão ' + q.number + " de " + SIM.questions.length + " · " + esc(q.discipline) + "</p>" +
      '<p class="q-stem">' + esc(q.stem) + "</p>" +
      '<div class="q-alts">' + alts + "</div>" +
      '<div class="btn-row sim-actions"><button class="btn" type="button" data-sim-prev="1"' + (SIM_UI.index === 0 || expired ? " disabled" : "") + ">Anterior</button>" +
      (isLast
        ? '<button class="btn primary" type="button" data-sim-finish="1">Encerrar</button>'
        : '<button class="btn primary" type="button" data-sim-next="1"' + (expired ? " disabled" : "") + ">Próxima</button>") + "</div>" +
      '<p class="mini" id="simSaveState">' + (expired ? "Tempo esgotado — encerrando o simulado." : selected !== null ? "Resposta salva." : "Escolha uma alternativa.") + "</p></div>";
  }

  function simNavHTML() {
    if (!SIM) return "";
    return '<details class="sim-nav"><summary>Mapa das questões · ' + SIM.questions.filter((q) => q.answered).length + "/" + SIM.questions.length + "</summary>" +
      '<div class="sim-grid">' + SIM.questions.map((q, i) =>
        '<button type="button" class="sim-cell' + (q.answered ? " is-answered" : "") + (i === SIM_UI.index ? " is-current" : "") + '" data-sim-jump="' + i + '" aria-label="Ir para questão ' + q.number + '">' + q.number + "</button>"
      ).join("") + "</div>" +
      '<div class="btn-row sim-finish-row"><button class="btn danger" type="button" data-sim-finish="1">Encerrar simulado</button></div></details>';
  }

  function renderSimQuestion() {
    const box = $("#simQBox");
    if (box) box.innerHTML = simQuestionHTML();
    const nav = $("#simNav");
    if (nav) nav.innerHTML = simNavHTML();
    const count = $("#simCount");
    if (count) count.textContent = SIM.questions.filter((q) => q.answered).length + "/" + SIM.questions.length;
  }

  function saveSimChoice(choice) {
    if (!SIM || SIM.finished || simTimeUp()) return;
    const q = SIM.questions[SIM_UI.index];
    if (!q) return;
    q.choice = choice;
    q.answered = true;
    S.simPicks[SIM_DATE] = S.simPicks[SIM_DATE] || {};
    S.simPicks[SIM_DATE][q.id] = choice;
    save();
    renderSimQuestion();
    const state = $("#simSaveState");
    if (state) state.textContent = "Resposta salva neste aparelho.";
  }

  function goSimQuestion(index) {
    if (!SIM) return;
    SIM_UI.index = Math.max(0, Math.min(SIM.questions.length - 1, index));
    renderSimQuestion();
    const box = $("#simQBox");
    if (box) box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function finishSimulado(auto) {
    if (!SIM || SIM.finished || SIM_UI.finishing) return;
    const answered = SIM.questions.filter((q) => q.answered).length;
    const blanks = SIM.questions.length - answered;
    if (!auto) {
      const msg = "Encerrar o simulado e corrigir? " + answered + " respondidas, " + blanks + " em branco.";
      if (!confirm(msg)) return;
    }
    SIM_UI.finishing = true;
    const start = S.timer && S.timer.k === "sim:" + SIM_DATE && S.timer.start ? S.timer.start : Date.now();
    const maxSec = simMeta(SIM_DATE).tempo * 60;
    const seconds = Math.max(0, Math.min(maxSec, Math.round((Date.now() - start) / 1000)));
    try {
      const r = await fetch(api("/api/app?action=sim-finish"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
        date: SIM_DATE,
        seconds: seconds,
        answers: SIM.questions.filter((q) => q.choice !== null && q.choice !== undefined).map((q) => ({ question_id: q.id, choice: q.choice })),
      }),
      });
      if (r.status === 401) { location.replace("/login"); return; }
      if (!r.ok) { SIM_UI.finishing = false; if (auto) SIM_UI.autoFailed = true; alert("Não foi possível corrigir agora. Tente de novo."); return; }
      const result = await r.json();
      SIM.finished = true;
      SIM.autoFinished = Boolean(auto);
      SIM.session = { hits: result.hits, total: result.total, seconds: result.seconds, breakdown: result.breakdown, finished_at: result.finished_at };
      SIM.questions = result.questions;
      SIM.finish = result;
      SIM_CACHE[SIM_DATE] = SIM;
      S.sim[SIM_DATE] = result.hits;
      delete S.simPicks[SIM_DATE];
      S.timer = null;
      /* O encerramento grava os erros no servidor; espelha agora para o Caderno e o selo */
      const justWrong = (result.questions || []).filter((q) => q.choice !== null && q.choice !== undefined && !q.correct);
      if (justWrong.length) {
        S.errors = S.errors.filter((e) => !justWrong.some((w) => w.id === e.id));
        const now = Date.now();
        justWrong.forEach((q) => S.errors.push({
          id: q.id, data: SIM_DATE, disc: q.discipline, tema: q.stem, motivo: "Simulado",
          obs: q.explanation + (q.law ? "\n\nBase legal: " + q.law : ""), ts: now,
        }));
      }
      save();
      renderChrome();
      SIM_UI.finishing = false;
      viewName = "simulado";
      go("simulado");
    } catch (err) {
      SIM_UI.finishing = false;
      if (auto) SIM_UI.autoFailed = true;
      alert("Sem conexão. A correção não foi enviada; tente de novo.");
    }
  }

  function simResultHTML() {
    if (!SIM) return "";
    const session = SIM.session || {};
    const questions = SIM.questions || [];
    const total = session.total || questions.length;
    const hits = session.hits || questions.filter((q) => q.correct).length;
    const pct = total ? Math.round((hits / total) * 100) : 0;
    const breakdown = session.breakdown || {};
    const criteria = (dayByDate(SIM_DATE) && dayByDate(SIM_DATE).simulado && dayByDate(SIM_DATE).simulado.criterios) || [];

    const rows = Object.keys(breakdown).map((disc) => {
      const b = breakdown[disc];
      return "<tr><td>" + esc(disc) + "</td><td>" + b.hits + "/" + b.total + "</td></tr>";
    }).join("");

    const corrections = questions.map((q) => {
      const correct = Boolean(q.correct);
      const chosen = q.choice === null || q.choice === undefined ? "—" : LETTERS[q.choice];
      return '<details class="sim-correction ' + (correct ? "ok" : "bad") + '">' +
        "<summary><strong>Questão " + q.number + "</strong><span>" + esc(q.discipline) + "</span><span>" + (correct ? "Acertou" : "Errou") + "</span></summary>" +
        '<p class="q-stem">' + esc(q.stem) + "</p>" +
        '<p class="mini">Sua resposta: ' + chosen + " · Correta: " + LETTERS[q.answer_index] + "</p>" +
        '<div class="q-exp"><strong>Por quê:</strong> ' + esc(q.explanation) + "</div>" +
        (q.law ? '<p class="lesson-law"><strong>Base legal:</strong> ' + esc(q.law) + "</p>" : "") +
        "</details>";
    }).join("");

    const expected = simMeta(SIM_DATE).questoes;
    return '<div class="sim-result"><p class="kicker">Resultado do simulado · ' + br(SIM_DATE) + "</p>" +
      "<h1>" + hits + " de " + total + " · " + pct + "%</h1>" +
      '<p class="lesson-sub">' + (SIM.questions.length < expected ? "Parcial: " + SIM.questions.length + " de " + expected + " questões publicadas. " : "") +
      (SIM.autoFinished ? "Tempo esgotado — corrigido automaticamente. " : "") +
      "Placar por disciplina e correção abaixo.</p>" +
      (rows ? '<div class="dist-wrap sim-breakdown"><table class="dist"><thead><tr><th>Disciplina</th><th>Acertos</th></tr></thead><tbody>' + rows + "</tbody></table></div>" : "") +
      (criteria.length ? '<p class="b-text"><strong>Critérios do edital:</strong> ' + criteria.map(esc).join(" · ") + "</p>" : "") +
      '<div class="section-head"><h2>Correção</h2><span class="muted">' + total + " questões</span></div>" +
      '<div class="sim-corrections">' + corrections + "</div>" +
      '<div class="btn-row" style="margin-top:16px"><button class="btn" data-nav="hoje">Voltar para Hoje</button></div></div>';
  }

  VIEWS.simulado = function () {
    if (!SIM) {
      view.innerHTML = '<div class="card" style="padding:20px"><p class="b-text">Simulado não carregado.</p><button class="btn" data-nav="hoje">Voltar para Hoje</button></div>';
      return;
    }
    if (!SIM.prepared) {
      setSimTopbar(false);
      const day = dayByDate(SIM.date);
      const expected = simMeta(SIM.date).questoes;
      view.innerHTML = '<button class="btn ghost lesson-back" data-nav="hoje">← Hoje</button>' +
        '<div class="card lesson-empty"><p class="kicker">Simulado em preparação</p>' +
        "<h2>" + esc(day ? day.titulo : "Simulado de domingo") + "</h2>" +
        '<p class="b-text">As ' + expected + ' questões ainda não foram publicadas.' +
        (SIM.date === "2026-11-29" ? " Previsão: até 29/11, 07:30 (BRT)." : "") + "</p>" +
        '<button class="btn" data-nav="hoje">Voltar para Hoje</button></div>';
      return;
    }
    if (SIM.finished) {
      setSimTopbar(false);
      view.innerHTML = '<button class="btn ghost lesson-back" data-nav="hoje">← Hoje</button>' + simResultHTML();
      return;
    }

    const day = dayByDate(SIM_DATE);
    const expected = simMeta(SIM_DATE).questoes;
    const answered = SIM.questions.filter((q) => q.answered).length;
    const remaining = simRemaining();
    setSimTopbar(true);
    view.innerHTML = '<div class="sim-head-view"><button class="btn ghost lesson-back" data-nav="hoje">← Hoje</button>' +
      '<div class="sim-top"><div><p class="kicker">Simulado · ' + br(SIM_DATE) + "</p>" +
      "<h1>" + esc(day ? day.titulo : "Simulado de domingo") + "</h1>" +
      '<p class="lesson-sub">' + (SIM.questions.length < expected ? "Parcial: " + SIM.questions.length + " de " + expected + " questões. " : "") +
      "Uma por vez. A resposta é salva ao tocar na alternativa.</p></div>" +
      '<div class="sim-timer"><span id="simCount">' + answered + "/" + SIM.questions.length + "</span></div></div></div>" +
      '<div id="simNav">' + simNavHTML() + "</div>" +
      '<div id="simQBox">' + simQuestionHTML() + "</div>";
  };

  /* ---------------- sync com o servidor ---------------- */
  /* ---------------- sync com o servidor ---------------- */
  const QUEUE_KEY = KEY + ".queue.v1";
  const IMPORT_KEY = KEY + ".imported";
  const syncEl = $("#syncState");
  const setSyncState = (text) => { if (syncEl) syncEl.textContent = text; };

  function readQueue() {
    try { return JSON.parse(localStorage.getItem(QUEUE_KEY)) || []; } catch (e) { return []; }
  }
  function writeQueue(queue) {
    try { localStorage.setItem(QUEUE_KEY, JSON.stringify(queue)); } catch (e) {}
  }
  function enqueue(op, defer) {
    op.id = op.id || (Date.now() + "-" + Math.random().toString(16).slice(2));
    const queue = readQueue();
    const i = queue.findIndex((x) => x.key === op.key);
    if (i >= 0) queue[i] = op; else queue.push(op);
    writeQueue(queue);
    if (!defer) flushQueue();
  }

  function progressBody(date, ts) {
    const d = dayByDate(date);
    const blocks = {};
    let minutes = 0;
    if (d) d.blocks.forEach((b, i) => {
      const k = key(date, i);
      if (S.done[k]) { blocks[k] = true; minutes += b.min; }
    });
    return {
      date: date,
      blocks_done: blocks,
      minutes: minutes,
      notes: S.notes[date] || "",
      checkin: !!S.checkin[date],
      updated_at: new Date(ts).toISOString(),
    };
  }

  function queueProgress(date, defer=false) {
    if (!date) return;
    const ts = Date.now();
    S.ts.progress[date] = ts;
    save();
    enqueue({ key: "progress:" + (CONC.active || CAXIAS) + ":" + date, url: api("/api/app?action=progress"), method: "POST", body: progressBody(date, ts) }, defer);
  }

  function queueError(e, defer=false) {
    if (!e || !e.id) return;
    e.ts = e.ts || Date.now();
    S.ts.errors[e.id] = e.ts;
    save();
    enqueue({
      key: "error:" + (CONC.active || CAXIAS) + ":" + e.id, url: api("/api/app?action=errors"), method: "POST",
      body: {
        client_id: e.id, date: e.data, discipline: e.disc, question: e.tema,
        reason: e.motivo || "", note: e.obs || "",
        updated_at: new Date(e.ts).toISOString(),
      },
    }, defer);
  }

  function queueErrorDelete(id, defer=false) {
    if (!id) return;
    enqueue({ key: "error-del:" + (CONC.active || CAXIAS) + ":" + id, url: api("/api/app?action=errors&client_id=" + encodeURIComponent(id)), method: "DELETE" }, defer);
  }

  function queueSim(date, defer=false) {
    if (!date || typeof S.sim[date] !== "number") return;
    const ts = Date.now();
    const expected = simMeta(date).questoes;
    S.ts.sims[date] = ts;
    save();
    enqueue({
      key: "sim:" + (CONC.active || CAXIAS) + ":" + date, url: api("/api/app?action=sims"), method: "POST",
      body: { date: date, hits: S.sim[date], total: expected, seconds: 0, updated_at: new Date(ts).toISOString() },
    }, defer);
  }

  let flushing = false;
  let flushPromise = null;
  function flushQueue(opts) {
    opts = opts || {};
    if (flushing) return flushPromise || Promise.resolve({ status: "busy" });
    if (!navigator.onLine) { setSyncState("Sem conexão — salvo no aparelho"); return Promise.resolve({ status: "offline" }); }
    flushing = true;
    const run = (async () => {
      let status = "ok";
      if (readQueue().length) setSyncState("Sincronizando…");
      while (true) {
        const queue = readQueue();
        if (!queue.length) break;
        const op = queue[0];
        let response;
        try {
          response = await fetch(op.url, {
            method: op.method,
            headers: { "content-type": "application/json" },
            body: op.method === "DELETE" ? undefined : JSON.stringify(op.body || {}),
          });
        } catch (err) {
          status = "offline";
          setSyncState("Sem conexão — salvo no aparelho");
          break;
        }
        if (response.status === 401) {
          status = "auth";
          if (opts.on401) opts.on401(); else location.replace("/login");
          break;
        }
        if (!response.ok && response.status >= 500) {
          status = "error";
          setSyncState("Servidor indisponível — tento de novo");
          break;
        }
        writeQueue(readQueue().filter((x) => (op.id ? x.id !== op.id : x.key !== op.key)));
      }
      if (status === "ok") setSyncState("Salvo na nuvem");
      return { status };
    })();
    flushPromise = run.finally(() => { flushing = false; flushPromise = null; });
    return flushPromise;
  }

  function applyRemote(data) {
    (data.progress || []).forEach((r) => {
      const localTs = S.ts.progress[r.date] || 0;
      if (localTs > r.updated_ms) return;
      Object.keys(S.done).forEach((k) => { if (k.indexOf(r.date + "#") === 0) delete S.done[k]; });
      Object.assign(S.done, r.blocks_done || {});
      if (r.notes) S.notes[r.date] = r.notes; else delete S.notes[r.date];
      if (r.checkin) S.checkin[r.date] = true; else delete S.checkin[r.date];
      S.ts.progress[r.date] = r.updated_ms;
    });

    const remoteErrors = new Map((data.errors || []).map((e) => [e.client_id, e]));
    const localErrors = new Map(S.errors.map((e) => [e.id, e]));
    const merged = [];
    remoteErrors.forEach((r, id) => {
      const local = localErrors.get(id);
      if (local && (local.ts || 0) > r.updated_ms) { merged.push(local); return; }
      merged.push({
        id: id, data: r.date, disc: r.discipline, tema: r.question,
        motivo: r.reason || "", obs: r.note || r.explanation || "",
        ts: r.updated_ms,
      });
    });
    localErrors.forEach((local, id) => { if (!remoteErrors.has(id)) merged.push(local); });
    S.errors = merged;

    (data.sims || []).forEach((r) => {
      if ((S.ts.sims[r.date] || 0) > r.updated_ms) return;
      S.sim[r.date] = r.hits;
      S.ts.sims[r.date] = r.updated_ms;
    });

    S.lessons = S.lessons || {};
    (data.lessons || []).forEach((r) => {
      S.lessons[r.date] = Object.assign({}, S.lessons[r.date], { hits: r.hits, total: r.total, seconds: r.seconds });
    });
    (data.lessonDays || []).forEach((r) => {
      S.lessons[r.date] = Object.assign({}, S.lessons[r.date], { completed: r.completed, sections_read: r.sections_read });
    });
  }

  async function hydrate() {
    let response;
    const want = CONC.active || savedConcurso();
    try {
      response = await fetch("/api/app?action=state" + (want ? "&concurso=" + encodeURIComponent(want) : ""), { headers: { accept: "application/json" } });
    } catch (err) {
      setSyncState("Sem conexão — salvo no aparelho");
      setAgentAdmin(false);
      return null;
    }
    if (response.status === 401) { location.replace("/login"); return null; }
    if (response.status === 403 && want) {
      try { localStorage.removeItem(ACTIVE_KEY); } catch (e) {}
      CONC.active = null;
      return hydrate();
    }
    if (!response.ok) { setSyncState("Servidor indisponível — usando o aparelho"); setAgentAdmin(false); return null; }
    const data = await response.json();
    setAgentAdmin(!!data.admin);
    if (data.concurso && data.concurso.slug) {
      CONC.active = data.concurso.slug;
      CONC.list = Array.isArray(data.concursos) ? data.concursos : [];
      try { localStorage.setItem(ACTIVE_KEY, CONC.active); } catch (e) {}
      if (CONC.active !== CAXIAS) S = loadStateFor(CONC.active);
      renderConcBlock();
    }
    applyRemote(data);
    save();
    go(currentView());
    return data;
  }

  async function firstImport(remote) {
    if (localStorage.getItem(IMPORT_KEY) === "1") return;
    const hasLocal = Object.keys(S.done).some((k) => S.done[k]) ||
      Object.keys(S.notes).some((k) => S.notes[k]) ||
      Object.keys(S.checkin).some((k) => S.checkin[k]) ||
      S.errors.length > 0 || Object.keys(S.sim).length > 0;
    if (!hasLocal) { localStorage.setItem(IMPORT_KEY, "1"); return; }

    const remoteDates = new Set((remote.progress || []).map((r) => r.date));
    const remoteErrors = new Set((remote.errors || []).map((e) => e.client_id));
    const remoteSims = new Set((remote.sims || []).map((s) => s.date));

    const dates = new Set();
    Object.keys(S.done).forEach((k) => { if (S.done[k]) dates.add(k.split("#")[0]); });
    Object.keys(S.notes).forEach((d) => { if (S.notes[d]) dates.add(d); });
    Object.keys(S.checkin).forEach((d) => { if (S.checkin[d]) dates.add(d); });

    dates.forEach((date) => { if (!remoteDates.has(date)) queueProgress(date, true); });
    S.errors.forEach((e) => { if (!remoteErrors.has(e.id)) queueError(e, true); });
    Object.keys(S.sim).forEach((date) => { if (!remoteSims.has(date)) queueSim(date, true); });

    await flushQueue();
    if (!readQueue().length) localStorage.setItem(IMPORT_KEY, "1");
  }

  async function boot() {
    if (D_COPIA) {
      const b = document.createElement("div");
      b.className = "plan-copy-note";
      b.innerHTML = "<span>Mostrando o cronograma salvo de " + (D_COPIA_DATA ? br(D_COPIA_DATA).slice(0, 5) : "hoje") + ".</span>" +
        '<button class="btn" type="button" onclick="location.reload()">Tentar de novo</button>';
      const main = document.querySelector(".main") || document.getElementById("app");
      if (main) main.prepend(b);
    }
    renderChrome();
    go("hoje");
    setSyncState(navigator.onLine ? "Sincronizando…" : "Sem conexão — salvo no aparelho");
    fetch("/api/auth/status", { headers: { accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => { if (me && me.email && $("#who")) $("#who").textContent = me.email; })
      .catch(() => {});
    if (!navigator.onLine) return;
    try {
      await flushQueue();
      const remote = await hydrate();
      if (remote) await firstImport(remote);
    } catch (err) {
      setSyncState("Sem conexão — salvo no aparelho");
    }
  }

  window.addEventListener("offline", () => setSyncState("Sem conexão — salvo no aparelho"));
  window.addEventListener("online", async () => {
    setSyncState("Sincronizando…");
    await flushQueue();
    if (dayNoteOnline) dayNoteOnline();
    try { await hydrate(); } catch (err) {}
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) flushQueue(); });

  /* ---------------- events ---------------- */
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-plan-info],[data-plan-switch],[data-plan-pick],[data-week-today],[data-open],[data-check],[data-nav],[data-complete-day],[data-timer],[data-simstart],[data-checkin],[data-print],[data-del],[data-disc],[data-score],[data-print-review],[data-close],[data-lesson],[data-read-section],[data-lesson-jump],[data-q-choice],[data-answer],[data-next-q],[data-retry-wrong],[data-sim-choice],[data-sim-prev],[data-sim-next],[data-sim-jump],[data-sim-finish],[data-conc-open],[data-conc-close],[data-conc-pick],[data-cal-mode],[data-cal-prev],[data-cal-next],[data-cal-today],[data-cal-print],[data-cal-pan],[data-guide-open],[data-guide-back],[data-guide-retry],[data-guide-clear],[data-guide-print],[data-guide-jump]");
    if (!t) return;

    if (t.dataset.planInfo) return openPlanInfo();
    if (t.dataset.planSwitch) return openPlanSwitch();
    if (t.dataset.planPick) return pickPlan(t.dataset.planPick);
    if (t.dataset.weekToday) {
      const alvo = document.querySelector('.week-band.is-now') || document.querySelector('.sticky-month');
      const hojeCard = document.querySelector('[data-open="' + todayISO() + '"]');
      if (hojeCard) hojeCard.scrollIntoView({ block: "start", behavior: "smooth" });
      else if (alvo) alvo.scrollIntoView({ block: "start", behavior: "smooth" });
      return;
    }
    if (t.dataset.guideOpen) return openGuide();
    if (t.dataset.guideBack) return backToCronograma();
    if (t.dataset.guideRetry) return VIEWS.guia();
    if (t.dataset.guideClear) {
      GUIDE_UI.q = ""; GUIDE_UI.disc = "Todas";
      const qEl = $("#guiaSearch"), dEl = $("#guiaDisc");
      if (qEl) qEl.value = "";
      if (dEl) dEl.value = "Todas";
      const data = GUIDE_CACHE[CONC.active || CAXIAS];
      if (data) renderGuideSections(data);
      if (qEl) qEl.focus();
      return;
    }
    if (t.dataset.guidePrint) return printGuide();
    if (t.dataset.guideJump) {
      e.preventDefault();
      const target = document.getElementById(t.dataset.guideJump);
      if (target) {
        const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
        target.focus({ preventScroll: true });
      }
      return;
    }

    if (t.dataset.calMode) return setCalMode(t.dataset.calMode);
    if (t.dataset.calPrev) return calChangeMonth(-1);
    if (t.dataset.calNext) return calChangeMonth(1);
    if (t.dataset.calToday) return calGoToday();
    if (t.dataset.calPrint) return printCalendar();
    if (t.dataset.calPan) return calPan(t.dataset.calPan);

    if (t.dataset.lesson) return openLesson(t.dataset.lesson);
    if (t.dataset.readSection) return toggleSection(t.dataset.readSection);
    if (t.dataset.lessonJump) return jumpFirstUnread();
    if (t.dataset.qChoice !== undefined) { LESSON_UI.chosen = parseInt(t.dataset.qChoice, 10); renderQuestionBox(); return; }
    if (t.dataset.answer) return answerCurrent();
    if (t.dataset.nextQ) return nextQuestion();
    if (t.dataset.retryWrong) return retryWrong();
    if (t.dataset.simChoice !== undefined) return saveSimChoice(parseInt(t.dataset.simChoice, 10));
    if (t.dataset.simPrev) return goSimQuestion(SIM_UI.index - 1);
    if (t.dataset.simNext) return goSimQuestion(SIM_UI.index + 1);
    if (t.dataset.simJump !== undefined) return goSimQuestion(parseInt(t.dataset.simJump, 10));
    if (t.dataset.simFinish) return finishSimulado();
    if (t.dataset.concOpen) return openConcSheet();
    if (t.dataset.concClose) return closeConcSheet();
    if (t.dataset.concPick) return requestSwitch(t.dataset.concPick);
    if (t.dataset.open) return openDay(t.dataset.open);
    if (t.dataset.nav) return go(t.dataset.nav);
    if (t.dataset.disc) {
      filter = t.dataset.disc;
      $$("[data-disc]").forEach((c) => c.setAttribute("aria-pressed", c.dataset.disc === filter));
      renderList($("#q") ? $("#q").value : "");
      return;
    }
    if (t.dataset.check) {
      const k = t.dataset.check;
      S.done[k] = !S.done[k];
      save();
      const blk = t.closest(".block");
      if (blk) blk.classList.toggle("is-done", S.done[k]);
      t.setAttribute("aria-checked", String(!!S.done[k]));
      renderChrome();
      queueProgress(k.split("#")[0]);
      return;
    }
    if (t.dataset.completeDay) {
      const d = dayByDate(t.dataset.completeDay);
      if (!d) return;
      if (dayNoteFlush) dayNoteFlush();
      const all = d.blocks.every((_, i) => S.done[key(d.data, i)]);
      d.blocks.forEach((_, i) => { S.done[key(d.data, i)] = !all; });
      S.checkin[d.data] = !all;
      save(); renderChrome();
      queueProgress(d.data);
      if (sheet.open) openDay(d.data); else go(currentView());
      return;
    }
    if (t.dataset.checkin) return checkinMail(t.dataset.checkin);
    if (t.dataset.print) return printNode(t.dataset.print);
    if (t.dataset.printReview) return window.print();
    if (t.dataset.timer) return startTimer(t.dataset.timer, parseInt(t.dataset.min, 10));
    if (t.dataset.simstart) return openSimulado(t.dataset.simstart);
    if (t.dataset.score) {
      const expected = simMeta(t.dataset.score).questoes;
      const v = prompt("Acertos de 0 a " + expected + ":");
      if (v === null) return;
      S.sim[t.dataset.score] = Math.max(0, Math.min(expected, parseInt(v, 10) || 0));
      save(); queueSim(t.dataset.score); return;
    }
    if (t.dataset.del) {
      const id = t.dataset.del;
      S.errors = S.errors.filter((x) => x.id !== id);
      save(); renderChrome(); queueErrorDelete(id); VIEWS.erros(); return;
    }
  });

  let viewName = "hoje";
  function currentView() { return viewName; }

  $$(".nav-item").forEach((b) =>
    b.addEventListener("click", () => { viewName = b.dataset.view; go(viewName); if (sidebar.classList.contains("open")) closeMenu(false); })
  );

  const simStayBtn = $("#simStay");
  if (simStayBtn) simStayBtn.addEventListener("click", () => { $("#simSwitch").close(); pendingSwitch = null; });
  const simLeaveBtn = $("#simLeave");
  if (simLeaveBtn) simLeaveBtn.addEventListener("click", () => { $("#simSwitch").close(); const s2 = pendingSwitch; pendingSwitch = null; if (s2) doSwitch(s2); });

  $("#sheetClose").addEventListener("click", closeSheet);
  sheet.addEventListener("click", (e) => { if (e.target === sheet) closeSheet(); });
  sheet.addEventListener("close", () => {
    if (dayNoteFlush) { dayNoteFlush(); dayNoteFlush = null; }
    dayNoteOnline = null;
    $("#sheetBody").innerHTML = "";
    renderChrome();
    if (reopening) { reopening = false; return; }
    if (viewName === "cronograma" && CAL.mode === "calendar") { refreshCalendar(CAL.focus); return; }
    go(viewName);
  });

  /* menu */
  const sidebar = $("#sidebar");
  const scrim = $("#scrim");
  const menuBtn = $("#menuBtn");
  const mainEl = $(".main");
  const menuBehind = () => [$(".agent-fab")].filter(Boolean);
  function openMenu() {
    sidebar.classList.add("open"); scrim.hidden = false; menuBtn.setAttribute("aria-expanded", "true");
    document.body.classList.add("menu-open");
    if (mainEl) mainEl.inert = true;
    menuBehind().forEach((el) => { el.inert = true; });
    const first = sidebar.querySelector(".nav-item");
    if (first) first.focus();
  }
  function closeMenu(restoreFocus = true) {
    const wasOpen = sidebar.classList.contains("open");
    sidebar.classList.remove("open"); scrim.hidden = true; menuBtn.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
    if (mainEl) mainEl.inert = false;
    menuBehind().forEach((el) => { el.inert = false; });
    if (wasOpen && restoreFocus) menuBtn.focus();
  }
  menuBtn.addEventListener("click", () => (sidebar.classList.contains("open") ? closeMenu() : openMenu()));
  scrim.addEventListener("click", () => closeMenu());
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sidebar.classList.contains("open")) { e.preventDefault(); closeMenu(); }
  });
  $("#collapseBtn").addEventListener("click", () => {
    app.classList.toggle("collapsed");
    try { localStorage.setItem(KEY + ".collapsed", app.classList.contains("collapsed") ? "1" : "0"); } catch (e) {}
  });
  try { if (localStorage.getItem(KEY + ".collapsed") === "1") app.classList.add("collapsed"); } catch (e) {}

  /* tema */
  const themeSwitch = $("#themeSwitch");
  if (themeSwitch && window.PrumoTheme) {
    const paintTheme = () => {
      const p = PrumoTheme.pref();
      themeSwitch.querySelectorAll("[data-theme-set]").forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.themeSet === p))
      );
    };
    themeSwitch.addEventListener("click", (e) => {
      const b = e.target.closest("[data-theme-set]");
      if (!b) return;
      PrumoTheme.set(b.dataset.themeSet);
      paintTheme();
    });
    paintTheme();
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });

  /* ---------------- canal da conta admin ---------------- */
  const AGENT_POLL_MS = 5000;
  const AGENT_DRAFT_KEY = KEY + ".agent.draft";
  const AGENT_ROWS = 4;
  let AGENT_ADMIN = false;
  let AGENT_FAB = null;
  let AGENT_DRAWER = null;
  const AGENT = {
    open: false, tab: "chat", messages: [], requests: [], loaded: false, loading: false,
    error: false, polling: null, ctrl: null, hasMore: false, awaiting: false,
    statusTimer: null, statusText: "Aguardando resposta", offline: false, seen: new Set(), attach: null,
  };

  const AGENT_ATTACH_MAX = 10 * 1024 * 1024;
  const agentSizeFmt = (bytes) => {
    const b = bytes || 0;
    if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + " KB";
    return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(b / (1024 * 1024)) + " MB";
  };
  const AGENT_DOC_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h8l4 4v16H6z"/><path d="M14 2v4h4M9 12h6M9 16h6"/></svg>';
  const AGENT_CLIP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 6"/></svg>';

  const agentDraft = () => { try { return localStorage.getItem(AGENT_DRAFT_KEY) || ""; } catch (e) { return ""; } };
  const saveAgentDraft = (v) => { try { v ? localStorage.setItem(AGENT_DRAFT_KEY, v) : localStorage.removeItem(AGENT_DRAFT_KEY); } catch (e) {} };
  const agentTime = (iso) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const agentShort = (iso) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  function agentDayLabel(iso) {
    const d = new Date(iso), t = new Date();
    const z = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((z(t) - z(d)) / 864e5);
    if (diff === 0) return "Hoje";
    if (diff === 1) return "Ontem";
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  }

  function setAgentAdmin(on) {
    if (!on) {
      const was = AGENT_ADMIN;
      AGENT_ADMIN = false;
      closeAgentDrawer(true);
      stopAgentPolling();
      AGENT.messages = []; AGENT.requests = []; AGENT.loaded = false; AGENT.error = false;
      if (AGENT_FAB) { AGENT_FAB.remove(); AGENT_FAB = null; }
      if (was && AGENT_DRAWER) { AGENT_DRAWER.remove(); AGENT_DRAWER = null; }
      return;
    }
    AGENT_ADMIN = true;
    ensureAgentFab();
    updateAgentFab();
  }

  function ensureAgentFab() {
    if (AGENT_FAB) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "agent-fab";
    b.id = "agentFab";
    b.setAttribute("aria-label", "Falar com o Prumo");
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.4 8.6 8.6 0 0 1-3.7-.8L3 21l1.9-5.7A8.4 8.4 0 1 1 21 11.5z"/></svg>';
    b.addEventListener("click", openAgentDrawer);
    document.body.appendChild(b);
    AGENT_FAB = b;
  }

  function agentFabOverCheckin() {
    if (viewName !== "hoje") return false;
    const btns = $$("[data-checkin]").filter((el) => el.offsetParent !== null);
    if (!btns.length) return false;
    const size = 56, margin = window.innerWidth >= 768 ? 24 : 16;
    const fr = { left: window.innerWidth - margin - size, right: window.innerWidth - margin, top: window.innerHeight - margin - size, bottom: window.innerHeight - margin };
    return btns.some((el) => {
      const r = el.getBoundingClientRect();
      return !(r.right <= fr.left || r.left >= fr.right || r.bottom <= fr.top || r.top >= fr.bottom);
    });
  }

  function updateAgentFab() {
    if (!AGENT_FAB) return;
    let show = AGENT_ADMIN && !AGENT.open && viewName !== "simulado";
    if (show && document.querySelector("dialog[open]")) show = false;
    const scrim = $("#scrim");
    if (show && scrim && !scrim.hidden) show = false;
    if (show && agentFabOverCheckin()) show = false;
    const hide = !show;
    if (AGENT_FAB.hidden !== hide) AGENT_FAB.hidden = hide;
  }

  function ensureAgentDrawer() {
    if (AGENT_DRAWER) return;
    const d = document.createElement("dialog");
    d.className = "agent-drawer";
    d.id = "agentDrawer";
    d.setAttribute("aria-labelledby", "agentTitle");
    d.innerHTML =
      '<div class="agent-head"><div><h2 id="agentTitle" tabindex="-1">Fale com o Prumo</h2><p>Resposta em até 10 minutos.</p></div>' +
      '<button class="icon-btn" type="button" data-agent-close="1" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="agent-tabs" role="tablist" aria-label="Seções do canal">' +
      '<button class="agent-tab" type="button" role="tab" id="agentTabChat" data-agent-tab="chat" aria-selected="true" aria-controls="agentPanelChat">Conversa</button>' +
      '<button class="agent-tab" type="button" role="tab" id="agentTabReq" data-agent-tab="requests" aria-selected="false" aria-controls="agentPanelReq" tabindex="-1">Meus pedidos</button></div>' +
      '<section class="agent-panel" id="agentPanelChat" role="tabpanel" aria-labelledby="agentTabChat">' +
      '<div class="agent-log" id="agentLog" role="log" aria-live="polite" aria-label="Conversa"></div>' +
      '<p class="agent-error" id="agentError" role="alert" hidden></p>' +
      '<form class="agent-compose" id="agentForm">' +
      '<button class="agent-attach" id="agentAttach" type="button" aria-label="Anexar PDF">' + AGENT_CLIP_ICON + '</button>' +
      '<input type="file" id="agentFile" accept="application/pdf,.pdf" hidden>' +
      '<div class="agent-field"><textarea id="agentInput" rows="1" placeholder="Escreva seu pedido…" aria-label="Escreva seu pedido" aria-describedby="agentCounter agentError"></textarea>' +
      '<span class="agent-counter" id="agentCounter" hidden></span></div>' +
      '<button class="agent-send" id="agentSend" type="submit" aria-label="Enviar mensagem" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-3-6-7-2z"/></svg></button>' +
      '<div class="agent-attach-slot" id="agentAttachSlot" hidden></div>' +
      '</form></section>' +
      '<section class="agent-panel" id="agentPanelReq" role="tabpanel" aria-labelledby="agentTabReq" hidden><div class="agent-board" id="agentBoard"></div></section>' +
      '<div class="agent-detail" id="agentDetail" role="dialog" aria-modal="true" aria-labelledby="agentDetailTitle" hidden>' +
      '<div class="agent-detail-head"><h3 id="agentDetailTitle" tabindex="-1">Pedido</h3><button class="icon-btn" type="button" data-agent-close-detail="1" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="agent-detail-body" id="agentDetailBody"></div></div>';
    document.body.appendChild(d);
    AGENT_DRAWER = d;

    d.addEventListener("click", (e) => {
      if (e.target === d) { closeAgentDrawer(); return; }
      const t = e.target.closest("[data-agent-close],[data-agent-example],[data-agent-retry],[data-agent-card],[data-agent-older],[data-agent-new],[data-agent-tab],[data-agent-close-detail],[data-agent-go],[data-agent-reload],[data-agent-attach-remove],[data-agent-attach-retry]");
      if (!t) return;
      if (t.dataset.agentAttachRemove !== undefined) return removeAgentAttach(true);
      if (t.dataset.agentAttachRetry !== undefined) return retryAgentUpload();
      if (t.dataset.agentClose) return closeAgentDrawer();
      if (t.dataset.agentReload) { AGENT.loaded = false; AGENT.error = false; return loadAgentThread(true); }
      if (t.dataset.agentTab) return setAgentTab(t.dataset.agentTab, true);
      if (t.dataset.agentCloseDetail) return closeAgentDetail();
      if (t.dataset.agentExample !== undefined) return fillAgentExample(t.dataset.agentExample);
      if (t.dataset.agentRetry) return retryAgentMessage(t.dataset.agentRetry);
      if (t.dataset.agentOlder) return loadOlderMessages();
      if (t.dataset.agentNew) return scrollAgentLog(true);
      if (t.dataset.agentCard) return openAgentDetail(t.dataset.agentCard);
      if (t.dataset.agentGo) return goFromAgent(t.dataset.agentGo);
    });
    d.addEventListener("cancel", (e) => {
      const detail = $("#agentDetail");
      if (detail && !detail.hidden) { e.preventDefault(); closeAgentDetail(); }
    });
    d.addEventListener("close", () => {
      AGENT.open = false;
      stopAgentPolling();
      document.documentElement.classList.remove("agent-lock");
      updateAgentFab();
      if (AGENT_FAB) AGENT_FAB.focus();
    });
    d.querySelectorAll('[role="tab"]').forEach((tab) => {
      tab.addEventListener("keydown", (e) => {
        const tabs = Array.from(d.querySelectorAll('[role="tab"]'));
        const i = tabs.indexOf(tab);
        let next = -1;
        if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
        else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        if (next < 0) return;
        e.preventDefault();
        setAgentTab(tabs[next].dataset.agentTab, true);
        tabs[next].focus();
      });
    });
    const form = $("#agentForm");
    form.addEventListener("submit", (e) => { e.preventDefault(); sendAgentMessage(); });
    const attachBtn = $("#agentAttach");
    const fileInput = $("#agentFile");
    if (attachBtn && fileInput) {
      attachBtn.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", () => {
        const f = fileInput.files && fileInput.files[0];
        if (f) chooseAgentFile(f);
      });
    }
    const input = $("#agentInput");
    input.addEventListener("input", () => { saveAgentDraft(input.value); updateAgentComposer(); autoGrowAgentInput(); });
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
      if (!window.matchMedia("(pointer: fine)").matches) return;
      e.preventDefault();
      sendAgentMessage();
    });
    $("#agentLog").addEventListener("scroll", () => updateAgentNewButton(), { passive: true });
  }

  function setAgentTab(tab, focus) {
    if (tab !== "chat" && tab !== "requests") return;
    AGENT.tab = tab;
    const d = AGENT_DRAWER;
    if (!d) return;
    const chat = tab === "chat";
    const tc = d.querySelector("#agentTabChat"), tr = d.querySelector("#agentTabReq");
    tc.setAttribute("aria-selected", String(chat));
    tr.setAttribute("aria-selected", String(!chat));
    tc.tabIndex = chat ? 0 : -1;
    tr.tabIndex = chat ? -1 : 0;
    d.querySelector("#agentPanelChat").hidden = !chat;
    d.querySelector("#agentPanelReq").hidden = chat;
    if (!chat) renderAgentBoard();
    if (focus) (chat ? tc : tr).focus();
  }

  function openAgentDrawer() {
    if (!AGENT_ADMIN) return;
    ensureAgentDrawer();
    AGENT.open = true;
    updateAgentFab();
    AGENT_DRAWER.showModal();
    document.documentElement.classList.add("agent-lock");
    const title = $("#agentTitle");
    if (title) title.focus();
    const input = $("#agentInput");
    input.value = agentDraft();
    updateAgentComposer();
    autoGrowAgentInput();
    setAgentTab(AGENT.tab, false);
    renderAgentAttach();
    consumeAttachLost();
    loadAgentThread(true);
    startAgentPolling();
  }

  function closeAgentDrawer(fromRole) {
    if (!AGENT_DRAWER || !AGENT_DRAWER.open) { AGENT.open = false; stopAgentPolling(); return; }
    stopAgentPolling();
    if (AGENT.ctrl) { try { AGENT.ctrl.abort(); } catch (e) {} AGENT.ctrl = null; }
    AGENT_DRAWER.close();
    AGENT.open = false;
    document.documentElement.classList.remove("agent-lock");
    if (!fromRole && AGENT_FAB) AGENT_FAB.focus();
    updateAgentFab();
  }

  function startAgentPolling() {
    stopAgentPolling();
    AGENT.polling = setInterval(() => {
      if (AGENT.open && document.visibilityState !== "hidden") loadAgentThread(false);
    }, AGENT_POLL_MS);
  }
  function stopAgentPolling() {
    if (AGENT.polling) clearInterval(AGENT.polling);
    AGENT.polling = null;
    if (AGENT.statusTimer) clearTimeout(AGENT.statusTimer);
    AGENT.statusTimer = null;
  }

  async function loadAgentThread(initial) {
    if (!AGENT.open || AGENT.loading) return;
    AGENT.loading = true;
    if (initial) { AGENT.error = false; renderAgentChat(); }
    const ctrl = new AbortController();
    AGENT.ctrl = ctrl;
    try {
      const r = await fetch("/api/agent/thread", { headers: { accept: "application/json" }, signal: ctrl.signal });
      if (r.status === 401) { location.replace("/login"); return; }
      if (r.status === 403) { setAgentAdmin(false); return; }
      if (!r.ok) throw new Error("thread");
      const data = await r.json();
      const server = Array.isArray(data.messages) ? data.messages : [];
      const locals = AGENT.messages.filter((m) => String(m.id).indexOf("local-") === 0 && m.status === "failed");
      const byClient = new Set(server.map((m) => m.client_id).filter(Boolean));
      const keep = locals.filter((m) => !byClient.has(m.client_id));
      const merged = server.concat(keep).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const newAgent = merged.filter((m) => m.author === "agent" && !AGENT.seen.has(m.id));
      AGENT.messages = merged;
      AGENT.requests = Array.isArray(data.requests) ? data.requests : [];
      AGENT.hasMore = !!data.has_more;
      AGENT.loaded = true;
      AGENT.error = false;
      merged.forEach((m) => AGENT.seen.add(m.id));
      if (newAgent.length) { AGENT.awaiting = false; AGENT.statusText = "Aguardando resposta"; }
      renderAgentChat();
      if (AGENT.tab === "requests") renderAgentBoard();
      if (initial) scrollAgentLog(true);
      else if (newAgent.length) updateAgentNewButton();
    } catch (err) {
      if (err && err.name === "AbortError") return;
      AGENT.error = true;
      if (initial) renderAgentChat();
    } finally {
      AGENT.loading = false;
    }
  }

  async function loadOlderMessages() {
    const first = AGENT.messages.find((m) => String(m.id).indexOf("local-") !== 0);
    if (!first || !AGENT.hasMore) return;
    const log = $("#agentLog");
    const prevHeight = log ? log.scrollHeight : 0;
    try {
      const r = await fetch("/api/agent/thread?before=" + encodeURIComponent(first.created_at), { headers: { accept: "application/json" } });
      if (!r.ok) return;
      const data = await r.json();
      const older = (data.messages || []).filter((m) => !AGENT.seen.has(m.id));
      older.forEach((m) => AGENT.seen.add(m.id));
      AGENT.messages = older.concat(AGENT.messages);
      AGENT.hasMore = !!data.has_more;
      renderAgentChat();
      if (log) log.scrollTop = log.scrollHeight - prevHeight;
    } catch (e) {}
  }

  function renderAgentChat() {
    const log = $("#agentLog");
    if (!log) return;
    const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    let html = "";
    if (AGENT.error && !AGENT.loaded) {
      html = '<div class="agent-empty"><h3>Não consegui carregar a conversa.</h3><button class="btn" type="button" data-agent-reload="1">Tentar de novo</button></div>';
      log.innerHTML = html;
      return;
    }
    if (AGENT.loading && !AGENT.loaded) {
      log.innerHTML = '<div class="card" style="padding:16px"><div class="skeleton-card"></div><div class="skeleton-card"></div></div>';
      return;
    }
    if (AGENT.hasMore) html += '<div class="agent-new" style="position:static;justify-content:flex-start;padding-left:0"><button type="button" data-agent-older="1">Carregar mensagens anteriores</button></div>';
    if (!AGENT.messages.length) {
      html += '<div class="agent-empty"><h3>Conte o que você quer melhorar.</h3>' +
        '<p>Escreva com suas palavras. Eu respondo e, se fizer sentido, transformo em um pedido no quadro.</p>' +
        '<div class="agent-examples">' +
        '<button type="button" class="agent-example" data-agent-example="0">Quero uma lista de leis para imprimir.</button>' +
        '<button type="button" class="agent-example" data-agent-example="1">Quero revisar só as questões que errei.</button>' +
        '<button type="button" class="agent-example" data-agent-example="2">Quero um resumo da aula de hoje.</button></div></div>';
    } else {
      let lastDay = "", lastAuthor = null;
      AGENT.messages.forEach((m) => {
        const day = agentDayLabel(m.created_at);
        if (day !== lastDay) { html += '<div class="agent-day">' + esc(day) + "</div>"; lastDay = day; lastAuthor = null; }
        const own = m.author === "user";
        html += '<div class="agent-msg ' + (own ? "user" : "agent") + '">';
        if (!own && lastAuthor !== "agent") html += '<span class="agent-from">Prumo</span>';
        html += '<div class="agent-bubble">' + esc(m.body) + "</div>" + agentAttachmentHTML(m);
        const meta = own
          ? (m.status === "sending" ? "Enviando…" : m.status === "failed" ? "Não foi enviado" : "Enviado · " + agentTime(m.created_at))
          : agentTime(m.created_at);
        html += '<span class="agent-meta">' + esc(meta) + "</span>";
        if (own && m.status === "failed") {
          html += '<button class="agent-retry" type="button" data-agent-retry="' + esc(m.client_id) + '">Tentar de novo</button>';
        }
        html += "</div>";
        lastAuthor = m.author;
      });
      const last = AGENT.messages[AGENT.messages.length - 1];
      if (AGENT.awaiting && last && last.author === "user") {
        html += '<p class="agent-status" role="status">' + esc(AGENT.statusText) + "</p>";
      }
    }
    log.innerHTML = html;
    if (atBottom) scrollAgentLog(false);
    updateAgentNewButton();
  }

  function updateAgentNewButton() {
    const log = $("#agentLog");
    if (!log) return;
    let btn = log.querySelector("[data-agent-new]");
    const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    if (atBottom) {
      if (btn) btn.parentElement.remove();
      return;
    }
    if (!btn) {
      const wrap = document.createElement("div");
      wrap.className = "agent-new";
      wrap.innerHTML = '<button type="button" data-agent-new="1">Nova mensagem</button>';
      log.appendChild(wrap);
    }
  }

  function scrollAgentLog() {
    const log = $("#agentLog");
    if (log) log.scrollTop = log.scrollHeight;
  }

  function fillAgentExample(i) {
    const examples = ["Quero uma lista de leis para imprimir.", "Quero revisar só as questões que errei.", "Quero um resumo da aula de hoje."];
    const input = $("#agentInput");
    if (!input || examples[i] === undefined) return;
    input.value = examples[i];
    saveAgentDraft(input.value);
    updateAgentComposer();
    autoGrowAgentInput();
    input.focus();
  }

  function autoGrowAgentInput() {
    const input = $("#agentInput");
    if (!input) return;
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
  }

  function setAgentAttach(a) { AGENT.attach = a; renderAgentAttach(); updateAgentComposer(); }

  function renderAgentAttach() {
    const slot = $("#agentAttachSlot");
    if (!slot) return;
    const a = AGENT.attach;
    if (!a) { slot.hidden = true; slot.innerHTML = ""; return; }
    slot.hidden = false;
    let html = "";
    if (a.state === "enviando") {
      html = '<div class="agent-chip" role="status">' + AGENT_DOC_ICON +
        '<span class="agent-chip-name" title="' + esc(a.name) + '">' + esc(a.name) + '</span>' +
        '<span class="agent-chip-state">Enviando PDF… ' + a.progress + '%</span>' +
        '<span class="agent-progress" aria-hidden="true"><span data-agent-progress style="width:' + a.progress + '%"></span></span></div>';
    } else if (a.state === "anexado") {
      html = '<div class="agent-chip is-ok" role="status">' + AGENT_DOC_ICON +
        '<span class="agent-chip-name" title="' + esc(a.name) + '">' + esc(a.name) + '</span>' +
        '<span class="agent-chip-state">PDF anexado · ' + esc(agentSizeFmt(a.bytes)) + '</span>' +
        (a.warn ? '<span class="agent-chip-warn">' + esc(a.warn) + '</span>' : "") +
        '<button type="button" class="agent-chip-x" data-agent-attach-remove="1" aria-label="Remover anexo">×</button></div>';
    } else {
      html = '<div class="agent-chip is-error" role="alert">' + AGENT_DOC_ICON +
        '<span class="agent-chip-name" title="' + esc(a.name || "PDF") + '">' + esc(a.name || "PDF") + '</span>' +
        '<span class="agent-chip-state">' + esc(a.error) + '</span>' +
        (a.canRetry ? '<button type="button" class="agent-chip-retry" data-agent-attach-retry="1">Tentar de novo</button>' : "") +
        '<button type="button" class="agent-chip-x" data-agent-attach-remove="1" aria-label="Remover anexo">×</button></div>';
    }
    slot.innerHTML = html;
  }

  function chooseAgentFile(file) {
    const name = file.name || "documento.pdf";
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(name);
    if (!isPdf) return setAgentAttach({ state: "erro", name, error: "Só aceito PDF." });
    if (file.size > AGENT_ATTACH_MAX) return setAgentAttach({ state: "erro", name, error: "O arquivo tem " + agentSizeFmt(file.size) + ". O limite é 10 MB." });
    setAgentAttach({ state: "enviando", name, file, bytes: file.size, progress: 0, announced: -1 });
    uploadAgentFile(file);
  }

  function agentUploadError(a, file, status) {
    if (status === 401) return agentAttachLost();
    if (status === 413) return setAgentAttach({ state: "erro", name: a.name, error: "O arquivo tem " + agentSizeFmt(a.bytes) + ". O limite é 10 MB." });
    if (status === 429) return setAgentAttach({ state: "erro", name: a.name, error: "Muitos envios em pouco tempo. Tente de novo em alguns minutos." });
    if (status === 400) return setAgentAttach({ state: "erro", name: a.name, error: "Só aceito PDF." });
    setAgentAttach({ state: "erro", name: a.name, file, canRetry: true, error: "Não consegui enviar o PDF." });
  }

  async function completeAgentUpload(a, file, pathname) {
    try {
      const r = await fetch("/api/agent/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "complete", pathname, name: file.name || "documento.pdf", bytes: file.size }),
      });
      if (AGENT.attach !== a) return;
      if (!r.ok) return agentUploadError(a, file, r.status);
      const data = await r.json();
      const extraction = data.extraction || "ok";
      let warn = "";
      if (extraction === "empty") warn = "Não consegui ler o texto deste PDF. Você pode enviar mesmo assim.";
      else if (extraction === "failed") warn = data.extraction_reason === "senha" ? "Este PDF está protegido por senha. Envie sem senha ou cole o texto." : "Não consegui ler o texto deste PDF. Você pode enviar mesmo assim.";
      setAgentAttach({ state: "anexado", id: data.id, name: data.name || a.name, bytes: data.bytes || a.bytes, extraction, warn });
    } catch (e) {
      if (AGENT.attach === a) setAgentAttach({ state: "erro", name: a.name, file, canRetry: true, error: "Não consegui enviar o PDF." });
    }
  }

  function uploadAgentFile(file) {
    const a = AGENT.attach;
    if (!a) return;
    fetch("/api/agent/upload", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "prepare", name: file.name || "documento.pdf", bytes: file.size }),
    })
      .then((r) => {
        if (r.status === 401) { agentAttachLost(); return null; }
        if (!r.ok) { agentUploadError(a, file, r.status); return null; }
        return r.json();
      })
      .then((data) => {
        if (!data || AGENT.attach !== a) return;
        const xhr = new XMLHttpRequest();
        a.xhr = xhr;
        xhr.open("PUT", data.uploadUrl);
        xhr.setRequestHeader("Content-Type", "application/pdf");
        xhr.upload.onprogress = (e) => {
          if (!e.lengthComputable || AGENT.attach !== a) return;
          const pct = Math.min(100, Math.round((e.loaded / e.total) * 100));
          a.progress = pct;
          const bar = $("#agentAttachSlot") && $("#agentAttachSlot").querySelector("[data-agent-progress]");
          if (bar) bar.style.width = pct + "%";
          const step = Math.floor(pct / 10) * 10;
          if (step > a.announced) {
            a.announced = step;
            const txt = $("#agentAttachSlot") && $("#agentAttachSlot").querySelector(".agent-chip-state");
            if (txt) txt.textContent = "Enviando PDF… " + pct + "%";
          }
        };
        xhr.onload = () => {
          if (AGENT.attach !== a) return;
          if (xhr.status < 200 || xhr.status >= 300) return agentUploadError(a, file, xhr.status);
          completeAgentUpload(a, file, data.pathname);
        };
        xhr.onerror = () => {
          if (AGENT.attach !== a) return;
          setAgentAttach({ state: "erro", name: a.name, file, canRetry: true, error: "Não consegui enviar o PDF." });
        };
        xhr.send(file);
      })
      .catch(() => {
        if (AGENT.attach === a) setAgentAttach({ state: "erro", name: a.name, file, canRetry: true, error: "Não consegui enviar o PDF." });
      });
  }

  function retryAgentUpload() {
    const a = AGENT.attach;
    if (!a || !a.file) return;
    setAgentAttach({ state: "enviando", name: a.name, file: a.file, bytes: a.bytes, progress: 0, announced: -1 });
    uploadAgentFile(a.file);
  }

  function removeAgentAttach(focus) {
    const a = AGENT.attach;
    if (a && a.xhr && a.state === "enviando") { try { a.xhr.abort(); } catch (e) {} }
    AGENT.attach = null;
    const f = $("#agentFile");
    if (f) f.value = "";
    renderAgentAttach();
    updateAgentComposer();
    if (focus) { const b = $("#agentAttach"); if (b) b.focus(); }
  }

  function agentAttachLost() {
    const input = $("#agentInput");
    if (input) saveAgentDraft(input.value);
    try { localStorage.setItem(KEY + ".agent.attachLost", "1"); } catch (e) {}
    setAgentAttach(null);
    location.replace("/login");
  }

  function consumeAttachLost() {
    let lost = false;
    try { lost = localStorage.getItem(KEY + ".agent.attachLost") === "1"; if (lost) localStorage.removeItem(KEY + ".agent.attachLost"); } catch (e) {}
    if (!lost) return;
    const err = $("#agentError");
    if (err) { err.textContent = "Escolha o PDF de novo depois de entrar."; err.hidden = false; }
  }

  function agentAttachmentHTML(m) {
    const a = m.attachment;
    if (!a) return "";
    const size = agentSizeFmt(a.bytes);
    const url = "/api/agent/file?id=" + encodeURIComponent(a.id);
    const label = "Abrir PDF " + a.filename + ", " + size;
    return '<div class="agent-file">' + AGENT_DOC_ICON +
      '<div class="agent-file-main"><span class="agent-file-name" title="' + esc(a.filename) + '">' + esc(a.filename) + '</span>' +
      '<span class="agent-file-sub">PDF · ' + esc(size) + '</span></div>' +
      '<a class="agent-file-open" href="' + url + '" target="_blank" rel="noopener" aria-label="' + esc(label) + '">Abrir</a>' +
      '<a class="agent-file-download" href="' + url + '&download=1" aria-label="' + esc("Baixar PDF " + a.filename + ", " + size) + '">Baixar</a>' +
      '<span class="agent-file-print">' + esc(a.filename) + ' (PDF, ' + esc(size) + ')</span>' +
      (a.extraction_status && a.extraction_status !== "ok" ? '<span class="agent-file-warn">Não consegui ler o texto</span>' : "") +
      "</div>";
  }

  function updateAgentComposer() {
    const input = $("#agentInput");
    const send = $("#agentSend");
    const counter = $("#agentCounter");
    const err = $("#agentError");
    if (!input || !send) return;
    const n = input.value.length;
    const over = n > 500;
    input.value = input.value.replace(/\r\n/g, "\n");
    if (counter) { counter.hidden = n < 400; counter.textContent = n + "/500"; counter.style.color = over ? "var(--bad-ink)" : ""; }
    if (err && !AGENT.offline) {
      err.textContent = over ? "Limite de 500 caracteres." : "";
      err.hidden = !over;
    }
    const attached = AGENT.attach && AGENT.attach.state === "anexado";
    const busy = AGENT.attach && AGENT.attach.state === "enviando";
    send.disabled = !AGENT.loaded || over || busy || (input.value.trim().length === 0 && !attached);
  }

  let AGENT_SEQ = 0;
  function agentClientId() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    AGENT_SEQ += 1;
    return "m" + Date.now().toString(36) + "-" + AGENT_SEQ;
  }

  async function sendAgentMessage() {
    const input = $("#agentInput");
    if (!input) return;
    const text = input.value.trim();
    const attach = AGENT.attach && AGENT.attach.state === "anexado" ? AGENT.attach : null;
    if ((!text && !attach) || text.length > 500 || !AGENT.loaded) {
      if (text.length > 500) {
        const err = $("#agentError");
        if (err) { err.textContent = "Limite de 500 caracteres."; err.hidden = false; }
      }
      return;
    }
    const cid = agentClientId();
    const msg = {
      id: "local-" + cid, client_id: cid, author: "user", sendBody: text,
      body: text || "Enviei um PDF: " + attach.name,
      attachment: attach ? { id: attach.id, filename: attach.name, bytes: attach.bytes, extraction_status: attach.extraction } : null,
      created_at: new Date().toISOString(), status: navigator.onLine ? "sending" : "failed",
    };
    AGENT.messages.push(msg);
    input.value = "";
    saveAgentDraft("");
    if (attach) removeAgentAttach(false);
    autoGrowAgentInput();
    updateAgentComposer();
    renderAgentChat();
    scrollAgentLog();
    AGENT.offline = !navigator.onLine;
    if (AGENT.offline) {
      const err = $("#agentError");
      if (err) { err.textContent = "Sem conexão. Sua mensagem ficou aqui; envie quando a conexão voltar."; err.hidden = false; }
      return;
    }
    deliverAgentMessage(msg);
  }

  async function deliverAgentMessage(msg) {
    msg.status = "sending";
    renderAgentChat();
    try {
      const r = await fetch("/api/agent/message", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          body: msg.sendBody !== undefined ? msg.sendBody : msg.body,
          client_id: msg.client_id,
          attachment_id: msg.attachment ? msg.attachment.id : undefined,
        }),
      });
      if (r.status === 401) {
        saveAgentDraft(msg.sendBody !== undefined ? msg.sendBody : msg.body);
        if (msg.attachment) { try { localStorage.setItem(KEY + ".agent.attachLost", "1"); } catch (e) {} }
        location.replace("/login");
        return;
      }
      if (r.status === 403) { setAgentAdmin(false); return; }
      if (r.status === 429) {
        msg.status = "failed";
        const err = $("#agentError");
        if (err) { err.textContent = "Você enviou muitas mensagens em pouco tempo. Tente de novo em alguns minutos."; err.hidden = false; }
        renderAgentChat();
        return;
      }
      if (!r.ok) throw new Error("send");
      const data = await r.json();
      if (data.message) Object.assign(msg, data.message);
      msg.status = "sent";
      AGENT.awaiting = true;
      AGENT.statusText = "Aguardando resposta";
      AGENT.offline = false;
      const err = $("#agentError");
      if (err) { err.hidden = true; err.textContent = ""; }
      renderAgentChat();
      scrollAgentLog();
      if (AGENT.statusTimer) clearTimeout(AGENT.statusTimer);
      AGENT.statusTimer = setTimeout(() => {
        const last = AGENT.messages[AGENT.messages.length - 1];
        if (!AGENT.open || !last || last.author !== "user" || !AGENT.awaiting) return;
        AGENT.statusText = "Ainda estou verificando. Seu pedido está salvo.";
        renderAgentChat();
      }, 30000);
    } catch (e) {
      msg.status = "failed";
      renderAgentChat();
    }
  }

  function retryAgentMessage(clientId) {
    const msg = AGENT.messages.find((m) => m.client_id === clientId);
    if (!msg) return;
    if (!navigator.onLine) {
      const err = $("#agentError");
      if (err) { err.textContent = "Sem conexão. Sua mensagem ficou aqui; envie quando a conexão voltar."; err.hidden = false; }
      return;
    }
    const err = $("#agentError");
    if (err) { err.hidden = true; err.textContent = ""; }
    deliverAgentMessage(msg);
  }

  const AGENT_BADGE = { todo: "Vai ser feito", doing: "Está sendo feito", done: "Já está no ar", deferred: "Adiado", rejected: "Não vai ser feito" };
  const AGENT_COLS = [{ k: "todo", t: "Vai ser feito" }, { k: "doing", t: "Está sendo feito" }, { k: "done", t: "Pronto" }];
  const agentWhen = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(", ", " · ");
  const agentDateLine = (r) => {
    if (r.status === "done") return "No ar desde " + agentShort(r.done_at || r.updated_at);
    const ups = Array.isArray(r.updates) ? r.updates : [];
    if (ups.length > 1 || (ups.length === 1 && ups[0].note !== "Pedido criado")) {
      return "Atualizado em " + agentWhen(ups[ups.length - 1].created_at);
    }
    return "Pedido em " + agentShort(r.created_at);
  };
  const agentCard = (r) =>
    '<button type="button" class="agent-card" data-agent-card="' + esc(r.id) + '" aria-label="' + esc(r.title + ". " + (AGENT_BADGE[r.status] || "") + ". O que muda para você: " + (r.what_changes || "")) + '">' +
    (r.status === "done" ? '<span class="agent-badge done">Já está no ar</span>' : "") +
    "<strong>" + esc(r.title) + "</strong>" +
    '<div class="agent-card-date">O que muda para você</div>' +
    '<span class="agent-card-what">' + esc(r.what_changes || "") + "</span>" +
    '<div class="agent-card-date">' + esc(agentDateLine(r)) + "</div></button>";

  function renderAgentBoard() {
    const board = $("#agentBoard");
    if (!board) return;
    if (!AGENT.loaded) { board.innerHTML = '<div class="card" style="padding:16px"><div class="skeleton-card"></div></div>'; return; }
    if (!AGENT.requests.length) {
      board.innerHTML = '<div class="agent-board-head"><h3>Meus pedidos</h3><p>O que você pediu e em que pé está.</p></div>' +
        '<div class="agent-board-empty"><h3>Nenhum pedido ainda.</h3><p class="muted">Quando você pedir algo na conversa, ele aparece aqui.</p>' +
        '<button class="btn" type="button" data-agent-tab="chat">Ir para a conversa</button></div>';
      return;
    }
    let html = '<div class="agent-board-head"><h3>Meus pedidos</h3><p>O que você pediu e em que pé está.</p></div><div class="agent-cols">';
    AGENT_COLS.forEach((c) => {
      const items = AGENT.requests.filter((r) => r.status === c.k);
      html += '<section class="agent-col" data-col="' + c.k + '"><h4><span>' + c.t + "</span><span>" + items.length + "</span></h4>";
      html += items.length ? items.map(agentCard).join("") : '<p class="agent-col-empty">Nada aqui por enquanto.</p>';
      html += "</section>";
    });
    html += "</div>";
    const outside = AGENT.requests.filter((r) => r.status === "deferred" || r.status === "rejected");
    if (outside.length) {
      html += '<section class="agent-more"><h4>Não vai agora</h4>' +
        outside.map((r) =>
          '<button type="button" class="agent-card" data-agent-card="' + esc(r.id) + '" aria-label="' + esc(r.title + ". " + (AGENT_BADGE[r.status] || "")) + '">' +
          '<span class="agent-badge ' + (r.status === "rejected" ? "rejected" : "deferred") + '">' + AGENT_BADGE[r.status] + "</span>" +
          "<strong>" + esc(r.title) + "</strong>" +
          '<span class="agent-card-what">' + esc(r.reason || r.what_changes || "") + "</span></button>"
        ).join("") + "</section>";
    }
    board.innerHTML = html;
  }

  function openAgentDetail(id) {
    const r = AGENT.requests.find((x) => x.id === id);
    const detail = $("#agentDetail");
    if (!r || !detail) return;
    const body = $("#agentDetailBody");
    const title = $("#agentDetailTitle");
    if (title) title.textContent = r.title;
    const ups = Array.isArray(r.updates) ? r.updates : [];
    const timeline = ups.length
      ? ups.map((u) => '<li><time>' + esc(agentWhen(u.created_at)) + "</time><strong>" +
          esc(u.note === "Pedido criado" ? "Pedido recebido" : (AGENT_BADGE[u.status] || u.status)) + "</strong>" +
          (u.note && u.note !== "Pedido criado" ? "<p>" + esc(u.note) + "</p>" : "") + "</li>").join("")
      : '<li><time>' + esc(agentWhen(r.created_at)) + "</time><strong>Pedido recebido</strong></li>";
    body.innerHTML =
      '<span class="agent-badge ' + (r.status === "done" ? "done" : r.status === "rejected" ? "rejected" : r.status === "deferred" ? "deferred" : "") + '">' + esc(AGENT_BADGE[r.status] || "") + "</span>" +
      "<h4>" + esc(r.title) + "</h4>" +
      '<p class="agent-detail-what"><strong>O que muda para você</strong><br>' + esc(r.what_changes || "") + "</p>" +
      '<p><strong>' + esc(agentDateLine(r)) + "</strong></p>" +
      '<div class="agent-timeline-wrap"><h5>Andamento</h5><ol class="agent-timeline">' + timeline + "</ol></div>" +
      (r.status === "deferred" || r.status === "rejected" ? "<p>" + esc(r.reason || "") + "</p>" : "") +
      (r.link_target ? '<p><button class="btn" type="button" data-agent-go="' + esc(r.link_target) + '">Ver na tela</button></p>' : "");
    detail.hidden = false;
    if (title) title.focus();
  }
  function closeAgentDetail() {
    const detail = $("#agentDetail");
    if (detail) detail.hidden = true;
    const card = AGENT_DRAWER && AGENT_DRAWER.querySelector("[data-agent-card]:focus");
    if (card) card.focus();
  }
  function goFromAgent(target) {
    closeAgentDetail();
    closeAgentDrawer();
    if (!target) return;
    if (target.charAt(0) === "/") { location.href = target; return; }
    if (NAV[target]) { viewName = target; go(target); }
  }

  window.addEventListener("scroll", updateAgentFab, { passive: true });
  window.addEventListener("resize", updateAgentFab);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopAgentPolling(); else if (AGENT.open) startAgentPolling(); });
  try {
    new MutationObserver(() => updateAgentFab()).observe(document.body, { attributes: true, attributeFilter: ["open", "hidden", "class"], subtree: true });
  } catch (e) {}

  /* boot */
  const logoutBtn = $("#logoutBtn");
  if (logoutBtn) logoutBtn.addEventListener("click", async () => {
    try { await fetch("/api/auth/logout", { method: "POST" }); } catch (e) {}
    location.replace("/login");
  });
  boot();
})();
