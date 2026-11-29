/* Prumo — app local, sem servidor. Progresso no aparelho. */
(function () {
  "use strict";

  const D = window.PLANO;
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

  const discColors = {};
  const DISC_LIST = [];
  DAYS.forEach((d) => d.foco.forEach((f) => { if (DISC_LIST.indexOf(f) < 0) DISC_LIST.push(f); }));

  /* ---------------- shell ---------------- */
  const app = $("#app");
  const view = $("#view");
  const sheet = $("#sheet");

  function setTitle(t, s) {
    $("#viewTitle").textContent = t;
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
    revisao: ["Revisão 15 dias", "O que você viu, para não esquecer"],
    erros: ["Caderno de erros", "Seus tropeços viram revisão"],
    progresso: ["Desempenho", "Onde você está"],
    novidades: ["Novidades", "Backlog e o que já entrou"],
    aula: ["Aula", "Conteúdo do dia"],
    simulado: ["Simulado", "50 questões em 2h30"],
  };

  function go(name) {
    $$(".nav-item").forEach((b) => {
      const on = b.dataset.view === name;
      b.classList.toggle("is-active", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    setTitle(NAV[name][0], NAV[name][1]);
    if (name !== "simulado") setSimTopbar(false);
    (VIEWS[name] || VIEWS.hoje)();
    closeMenu();
    view.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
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
    return (
      '<button class="day' + (done ? " done" : "") + '" data-open="' + d.data + '">' +
      '<span class="day-date"><b>' + d.dia + "</b><span>" + dowShort(d.data) + "</span></span>" +
      '<span class="day-main"><strong>' + esc(d.titulo) + "</strong>" +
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
      '<div class="bar lesson-bar"><i style="width:0%"></i></div>' +
      '<div class="btn-row"><button class="btn primary" type="button" data-lesson="' + d.data + '" disabled>Abrir a aula</button></div></div>';
  }

  function renderLessonCard(date, data) {
    const card = document.querySelector('[data-lesson-card="' + date + '"]');
    if (!card) return;
    const title = card.querySelector(".lesson-card-title");
    const sub = card.querySelector(".lesson-card-sub");
    const bar = card.querySelector(".lesson-bar i");
    const badge = card.querySelector(".lesson-badge");
    const btn = card.querySelector("[data-lesson]");
    const day = dayByDate(date);
    const sections = lessonSections(data);
    const read = lessonReadCount(data);
    const answered = lessonAnswered(data);
    const totalQ = (data.questions || []).length;

    if (!data.prepared) {
      title.textContent = day ? day.titulo : "Aula do dia";
      sub.textContent = "Aula em preparação — previsão: 20:00 do dia anterior.";
      badge.hidden = true;
      btn.textContent = "Em preparação";
      btn.disabled = true;
      return;
    }
    const titles = (data.modules || []).map((m) => m.title).filter(Boolean);
    const discs = [...new Set((data.modules || []).map((m) => m.discipline).filter(Boolean))];
    title.textContent = titles.join(" + ") || "Aula do dia";
    sub.textContent = discs.join(" · ") + " · " + sections.length + " seções · " + totalQ + " questões";
    bar.style.width = (sections.length ? Math.round((read / sections.length) * 100) : 0) + "%";
    btn.disabled = false;
    btn.textContent = read || answered ? "Continuar a aula" : "Começar a aula";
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
        const btn = card.querySelector("[data-lesson]");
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
      '<div class="btn-row"><button class="btn primary" data-complete-day="' + d.data + '">' + ICON.check + " Concluir o dia</button>" +
      '<button class="btn" data-checkin="' + d.data + '">' + ICON.mail + " Enviar check-in</button>" +
      '<button class="btn ghost" data-print="' + d.data + '">' + ICON.print + " Imprimir</button></div></div>" +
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
  VIEWS.cronograma = function () {
    const disc = ["Todas"].concat(DISC_LIST);
    view.innerHTML =
      '<div class="field"><label for="q">Buscar disciplina ou assunto</label>' +
      '<input id="q" type="search" placeholder="ex.: tributário, controle de constitucionalidade" autocomplete="off"></div>' +
      '<div class="filters" role="group" aria-label="Filtrar por disciplina">' +
      disc.map((x) => '<button class="chip" data-disc="' + esc(x) + '" aria-pressed="' + (filter === x) + '">' + esc(x) + "</button>").join("") +
      "</div><div id=\"list\"></div>";
    renderList("");
    $("#q").addEventListener("input", (e) => renderList(e.target.value));
  };

  function renderList(q) {
    const term = (q || "").toLowerCase();
    const rows = DAYS.filter((d) => {
      const okDisc = filter === "Todas" || d.foco.indexOf(filter) >= 0;
      if (!okDisc) return false;
      if (!term) return true;
      const hay = (d.titulo + " " + d.blocks.map((b) => b.titulo + " " + b.detalhe).join(" ")).toLowerCase();
      return hay.indexOf(term) >= 0;
    });
    let html = "";
    let month = "";
    rows.forEach((d) => {
      if (d.mes !== month) {
        month = d.mes;
        html += '<div class="sticky-month">' + month.charAt(0).toUpperCase() + month.slice(1) + "</div>";
      }
      html += dayCard(d, { chev: true });
    });
    $("#list").innerHTML = html || '<p class="muted">Nada encontrado com esse filtro.</p>';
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
        return '<div class="card" style="padding:16px;margin-bottom:10px"><div class="b-head"><strong>' + br(r.ate) + "</strong>" +
          '<span class="pill">' + r.dias + " dias</span></div>" +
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
      (sims.length ? sims.map((d) => '<div class="err-item"><div class="top"><strong>' + br(d.data) + '</strong><span class="pill brand">' + S.sim[d.data] + "/50</span></div></div>").join("")
        : '<p class="muted">Nenhum placar registrado. Nos domingos, abra o dia e clique em “Registrar placar”.</p>') +
      '<div class="section-head"><h2>Aulas</h2></div>' +
      (lessonRows.length ? lessonRows.map((date) => {
        const l = S.lessons[date];
        return '<div class="err-item"><div class="top"><strong>' + br(date) + '</strong><span class="pill ' + (l.completed ? "ok" : "brand") + '">' + (l.hits || 0) + "/" + (l.total || 20) + '</span></div>' +
          '<p class="mini">' + (l.completed ? "Aula concluída" : "Em andamento") + (l.seconds ? " · " + Math.max(1, Math.round(l.seconds / 60)) + " min" : "") + '</p></div>';
      }).join("") : '<p class="muted">Nenhuma aula respondida ainda. Abra a aula do dia em Hoje.</p>');
  };

const BACKLOG = [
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

  /* ---------------- sheet ---------------- */
  function openDay(isoStr) {
    const d = dayByDate(isoStr);
    if (!d) return;
    if (sheet.open) { reopening = true; sheet.close(); }
    $("#sheetDate").textContent = longDate(d.data);
    $("#sheetTitle").textContent = d.titulo;
    $("#sheetBody").innerHTML =
      '<div class="meta" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">' + chipsDay(d) +
      '<span class="pill brand">' + d.blocks.reduce((n, b) => n + b.min, 0) + " min</span></div>" +
      reviewBanner(d) + simHTML(d) +
      (d.obs ? '<p class="b-text" style="margin-bottom:12px">' + esc(d.obs) + "</p>" : "") +
      blocksHTML(d) +
      '<div class="field" style="margin-top:16px"><label for="note">Anotações do dia</label>' +
      '<textarea id="note" placeholder="O que travou, o que ficou claro, o que revisar amanhã.">' + esc(S.notes[d.data] || "") + "</textarea></div>" +
      '<div class="btn-row"><button class="btn primary" data-complete-day="' + d.data + '">' + ICON.check + " Concluir o dia</button>" +
      '<button class="btn" data-checkin="' + d.data + '">' + ICON.mail + " Enviar check-in</button>" +
      '<button class="btn ghost" data-print="' + d.data + '">' + ICON.print + " Imprimir</button></div>";
    if (typeof sheet.showModal === "function") sheet.showModal(); else sheet.setAttribute("open", "");
    $("#note").addEventListener("change", (e) => { S.notes[d.data] = e.target.value; save(); queueProgress(d.data); });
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
    if (!S.timer || S.timer.k !== "sim:" + SIM_DATE) return 150 * 60;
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
      if (!timer || timer.k !== "sim:" + date) startTimer("sim:" + date, 150);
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
      ).join("") + "</div></details>";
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
    const seconds = Math.max(0, Math.min(9000, Math.round((Date.now() - start) / 1000)));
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

    return '<div class="sim-result"><p class="kicker">Resultado do simulado · ' + br(SIM_DATE) + "</p>" +
      "<h1>" + hits + " de " + total + " · " + pct + "%</h1>" +
      '<p class="lesson-sub">' + (SIM.questions.length < 50 ? "Parcial: " + SIM.questions.length + " de 50 questões publicadas. " : "") +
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
      view.innerHTML = '<button class="btn ghost lesson-back" data-nav="hoje">← Hoje</button>' +
        '<div class="card lesson-empty"><p class="kicker">Simulado em preparação</p>' +
        "<h2>" + esc(day ? day.titulo : "Simulado de domingo") + "</h2>" +
        '<p class="b-text">As 50 questões ainda não foram publicadas. Previsão: até 29/11, 07:30 (BRT).</p>' +
        '<button class="btn" data-nav="hoje">Voltar para Hoje</button></div>';
      return;
    }
    if (SIM.finished) {
      setSimTopbar(false);
      view.innerHTML = '<button class="btn ghost lesson-back" data-nav="hoje">← Hoje</button>' + simResultHTML();
      return;
    }

    const day = dayByDate(SIM_DATE);
    const answered = SIM.questions.filter((q) => q.answered).length;
    const remaining = simRemaining();
    setSimTopbar(true);
    view.innerHTML = '<div class="sim-head-view"><button class="btn ghost lesson-back" data-nav="hoje">← Hoje</button>' +
      '<div class="sim-top"><div><p class="kicker">Simulado · ' + br(SIM_DATE) + "</p>" +
      "<h1>" + esc(day ? day.titulo : "Simulado de domingo") + "</h1>" +
      '<p class="lesson-sub">' + (SIM.questions.length < 50 ? "Parcial: " + SIM.questions.length + " de 50 questões. " : "") +
      "Uma por vez. A resposta é salva ao tocar na alternativa.</p></div>" +
      '<div class="sim-timer"><div class="sim-clock" data-simclock="' + SIM_DATE + '">' + hms(remaining) + "</div>" +
      '<span id="simCount">' + answered + "/" + SIM.questions.length + "</span></div></div>" +
      '<div class="btn-row"><button class="btn danger" type="button" data-sim-finish="1">Encerrar simulado</button></div></div>' +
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
    S.ts.sims[date] = ts;
    save();
    enqueue({
      key: "sim:" + (CONC.active || CAXIAS) + ":" + date, url: api("/api/app?action=sims"), method: "POST",
      body: { date: date, hits: S.sim[date], total: 50, seconds: 0, updated_at: new Date(ts).toISOString() },
    }, defer);
  }

  let flushing = false;
  async function flushQueue() {
    if (flushing) return;
    if (!navigator.onLine) { setSyncState("Sem conexão — salvo no aparelho"); return; }
    flushing = true;
    try {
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
          setSyncState("Sem conexão — salvo no aparelho");
          return;
        }
        if (response.status === 401) { location.replace("/login"); return; }
        if (!response.ok && response.status >= 500) {
          setSyncState("Servidor indisponível — tento de novo");
          return;
        }
        writeQueue(readQueue().filter((x) => (op.id ? x.id !== op.id : x.key !== op.key)));
      }
      setSyncState("Salvo na nuvem");
    } finally {
      flushing = false;
    }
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
      return null;
    }
    if (response.status === 401) { location.replace("/login"); return null; }
    if (response.status === 403 && want) {
      try { localStorage.removeItem(ACTIVE_KEY); } catch (e) {}
      CONC.active = null;
      return hydrate();
    }
    if (!response.ok) { setSyncState("Servidor indisponível — usando o aparelho"); return null; }
    const data = await response.json();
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
    try { await hydrate(); } catch (err) {}
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) flushQueue(); });

  /* ---------------- events ---------------- */
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-open],[data-check],[data-nav],[data-complete-day],[data-timer],[data-simstart],[data-checkin],[data-print],[data-del],[data-disc],[data-score],[data-print-review],[data-close],[data-lesson],[data-read-section],[data-lesson-jump],[data-q-choice],[data-answer],[data-next-q],[data-retry-wrong],[data-sim-choice],[data-sim-prev],[data-sim-next],[data-sim-jump],[data-sim-finish],[data-conc-open],[data-conc-close],[data-conc-pick]");
    if (!t) return;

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
      const v = prompt("Acertos de 0 a 50:");
      if (v === null) return;
      S.sim[t.dataset.score] = Math.max(0, Math.min(50, parseInt(v, 10) || 0));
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
    b.addEventListener("click", () => { viewName = b.dataset.view; go(viewName); })
  );

  const simStayBtn = $("#simStay");
  if (simStayBtn) simStayBtn.addEventListener("click", () => { $("#simSwitch").close(); pendingSwitch = null; });
  const simLeaveBtn = $("#simLeave");
  if (simLeaveBtn) simLeaveBtn.addEventListener("click", () => { $("#simSwitch").close(); const s2 = pendingSwitch; pendingSwitch = null; if (s2) doSwitch(s2); });

  $("#sheetClose").addEventListener("click", closeSheet);
  sheet.addEventListener("click", (e) => { if (e.target === sheet) closeSheet(); });
  sheet.addEventListener("close", () => {
    $("#sheetBody").innerHTML = "";
    renderChrome();
    if (reopening) { reopening = false; return; }
    go(viewName);
  });

  /* menu */
  const sidebar = $("#sidebar");
  const scrim = $("#scrim");
  function openMenu() { sidebar.classList.add("open"); scrim.hidden = false; $("#menuBtn").setAttribute("aria-expanded", "true"); }
  function closeMenu() { sidebar.classList.remove("open"); scrim.hidden = true; $("#menuBtn").setAttribute("aria-expanded", "false"); }
  $("#menuBtn").addEventListener("click", () => (sidebar.classList.contains("open") ? closeMenu() : openMenu()));
  scrim.addEventListener("click", closeMenu);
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

  /* boot */
  const logoutBtn = $("#logoutBtn");
  if (logoutBtn) logoutBtn.addEventListener("click", async () => {
    try { await fetch("/api/auth/logout", { method: "POST" }); } catch (e) {}
    location.replace("/login");
  });
  boot();
})();
