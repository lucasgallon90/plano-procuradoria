/* Prumo — app local, sem servidor. Progresso no aparelho. */
(function () {
  "use strict";

  const D = window.PLANO;
  const DAYS = D.dias;
  const META = D.meta;
  const PROVA = new Date(META.prova + "T00:00:00");
  const KEY = "pp1108.v1";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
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
  const blank = () => ({ done: {}, notes: {}, errors: [], checkin: {}, sim: {}, sugestoes: [], timer: null, ts: { progress: {}, errors: {}, sims: {} } });
  let S = blank();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) S = Object.assign(blank(), JSON.parse(raw));
  } catch (e) {}
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  };

  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : "e-" + Date.now() + "-" + Math.random().toString(16).slice(2));
  S.ts = S.ts || { progress: {}, errors: {}, sims: {} };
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
  const pct = (d) => (d.blocks.length ? Math.round((doneCount(d) / d.blocks.length) * 100) : (S.checkin[d.data] ? 100 : 0));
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
  };

  function go(name) {
    $$(".nav-item").forEach((b) => {
      const on = b.dataset.view === name;
      b.classList.toggle("is-active", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    setTitle(NAV[name][0], NAV[name][1]);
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
          '<span class="timer" data-timer-label="' + k + '" hidden></span></div>' +
          supportSlot(d, i, b) + "</div></article>"
        );
      })
      .join("");
  }

  /* ---------------- apoio: jurisprudência e QConcursos ---------------- */
  const SUPPORT_CACHE = {};
  const SUPPORT_DISC = {
    "DIREITO PROCESSUAL CIVIL": { id: 560, total: 417, cat: 10, name: "Processual Civil" },
    "DIREITO CONSTITUCIONAL": { id: 3, total: 2110, cat: 1, name: "Constitucional" },
    "DIREITO ADMINISTRATIVO": { id: 2, total: 2593, cat: 2, name: "Administrativo" },
  };
  const QC_BASE = "https://www.qconcursos.com/questoes-de-concursos/questoes";
  const BUSCADOR = "https://buscadordizerodireito.com.br/jurisprudencia";

  function qcUrl(id) {
    return QC_BASE + "?discipline_ids%5B%5D=" + id +
      "&examining_board_ids%5B%5D=73&exclude_nullified=true&exclude_outdated=true";
  }

  function supportDiscipline(b) {
    const raw = b.disc || (b.discs && b.discs[0]) || "";
    return SUPPORT_DISC[raw] || null;
  }

  function searchUrl(b, cat) {
    const words = String(b.detalhe || b.titulo || "")
      .replace(/[^\p{L}\p{N} ]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3)
      .slice(0, 6)
      .join(" ");
    return BUSCADOR + "?palavra-chave=" + encodeURIComponent(words) +
      (cat ? "&categoria=" + cat : "") + "&ordenacao=relevancia";
  }

  function supportData(date, i, b) {
    const disc = supportDiscipline(b);
    const day = SUPPORT_CACHE[date];
    const item = day && day.blocks ? day.blocks.find((x) => x.id === date + "#" + i) : null;
    const hasDisc = Boolean(b.disc || (b.discs && b.discs.length));
    return {
      qcUrl: (item && item.qconcursos_url) || (disc ? qcUrl(disc.id) : (hasDisc ? QC_BASE + "?examining_board_ids%5B%5D=73&exclude_nullified=true&exclude_outdated=true" : "")),
      qcTotal: (item && item.qconcursos_total) || (disc ? disc.total : null),
      juris: (item && item.juris) || [],
      maisUrl: (item && item.mais_url) || (disc ? BUSCADOR + "?categoria=" + disc.cat + "&ordenacao=relevancia" : searchUrl(b, disc && disc.cat)),
      buscaUrl: (item && item.busca_url) || searchUrl(b, disc ? disc.cat : null),
    };
  }

  function supportHTML(date, i, b) {
    if (!b || (b.tipo === "revisao" || b.tipo === "descanso" || b.tipo === "correcao" || b.tipo === "simulado")) return "";
    const s = supportData(date, i, b);
    let out = '<div class="support-row">';
    if (s.qcUrl) {
      out += '<a class="support-link" href="' + esc(s.qcUrl) + '" target="_blank" rel="noopener">' +
        "Questões no QConcursos" + (s.qcTotal ? ' <span class="support-count">' + s.qcTotal + "</span>" : "") + "</a>";
    }
    if (s.juris.length) {
      out += '<details class="juris"><summary>Jurisprudência do tema <span class="support-count">' + s.juris.length + "</span></summary><ul>";
      s.juris.forEach((j) => {
        out += '<li><a href="' + esc(j.url) + '" target="_blank" rel="noopener">' +
          '<span class="j-src">' + esc(j.src) + "</span>" +
          '<span class="j-tese">' + esc(j.tese) + "</span>" +
          '<span class="j-why">Por que cai: ' + esc(j.why) + "</span></a></li>";
      });
      out += '</ul><a class="support-more" href="' + esc(s.maisUrl) + '" target="_blank" rel="noopener">Ver todos no Buscador →</a></details>';
    } else if (s.buscaUrl) {
      out += '<a class="support-link" href="' + esc(s.buscaUrl) + '" target="_blank" rel="noopener">Buscar jurisprudência deste tema</a>';
    }
    return out + "</div>";
  }

  function supportSlot(d, i, b) {
    const html = supportHTML(d.data, i, b);
    if (!html) return "";
    return '<div class="b-support" data-support="' + d.data + "#" + i + '">' + html + "</div>";
  }

  function paintSupport(date) {
    $$('[data-support^="' + date + '#"]').forEach((el) => {
      const id = el.dataset.support;
      const day = dayByDate(date);
      const i = parseInt(id.split("#")[1], 10);
      if (day && day.blocks[i]) el.innerHTML = supportHTML(date, i, day.blocks[i]);
    });
  }

  function loadSupport(date) {
    if (Object.prototype.hasOwnProperty.call(SUPPORT_CACHE, date)) {
      paintSupport(date);
      return;
    }
    fetch("jurisprudencia/" + date + ".json", { headers: { accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { SUPPORT_CACHE[date] = data; paintSupport(date); })
      .catch(() => { SUPPORT_CACHE[date] = null; });
  }


  function simHTML(d) {
    const s = d.simulado;
    if (!s) return "";
    const rows = s.distribuicao
      .map((x) => "<tr><td>" + esc(x[0]) + "</td><td>" + x[1] + "</td></tr>")
      .join("");
    return (
      '<div class="card hero" style="margin-bottom:12px">' +
      '<div class="sim-head"><div><p class="kicker">Simulado cronometrado</p><div class="sim-clock" data-simclock="' + d.data + '">' + hms(s.tempo * 60) + "</div></div>" +
      '<div class="btn-row"><button class="btn primary" data-simstart="' + d.data + '" data-min="' + s.tempo + '">' + ICON.play + " Iniciar 2h30</button></div></div>" +
      '<div class="dist-wrap"><table class="dist"><thead><tr><th>Disciplina</th><th>Questões</th></tr></thead><tbody>' + rows +
      '<tr><th>Total</th><th>' + s.questoes + "</th></tr></tbody></table></div>" +
      "<p class=\"b-text\"><strong>Critérios de aprovação:</strong> " + s.criterios.map(esc).join(" · ") + "</p>" +
      '<div class="btn-row"><a class="btn" href="https://www.qconcursos.com/questoes-de-concursos/bancas/fundatec" target="_blank" rel="noopener">Abrir QConcursos</a>' +
      '<button class="btn ghost" data-score="' + d.data + '">Registrar placar</button></div>' +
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

  VIEWS.hoje = function () {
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
      reviewBanner(d) +
      simHTML(d) +
      '<div class="section-head"><h2>Blocos de hoje</h2><span class="muted">' + doneCount(d) + "/" + d.blocks.length + "</span></div>" +
      (d.blocks.length ? blocksHTML(d) : '<p class="muted">Dia sem blocos de estudo. ' + esc(d.obs || "") + "</p>") +
      '<div class="section-head"><h2>Próximos dias</h2><button class="btn ghost" data-nav="cronograma">Ver tudo</button></div>' +
      DAYS.filter((x) => x.data > d.data).slice(0, 4).map((x) => dayCard(x, { chev: true })).join("");
    loadSupport(d.data);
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
    view.innerHTML =
      '<div class="card" style="padding:16px;margin-bottom:16px">' +
      '<form id="errForm"><div class="field"><label for="e-disc">Disciplina</label><select id="e-disc">' +
      DISC_LIST.map((x) => '<option>' + esc(x) + "</option>").join("") + "</select></div>" +
      '<div class="field"><label for="e-tema">Tema ou questão</label><input id="e-tema" type="text" placeholder="ex.: reserva de plenário" required></div>' +
      '<div class="field"><label for="e-motivo">Por que errou</label><select id="e-motivo"><option>Lei seca</option><option>Jurisprudência</option><option>Interpretação</option><option>Desatenção</option><option>Não vi o assunto</option></select></div>' +
      '<div class="field"><label for="e-obs">O que aprendi (opcional)</label><textarea id="e-obs" placeholder="A regra em uma frase."></textarea></div>' +
      '<div class="btn-row"><button class="btn primary" type="submit">Salvar erro</button><button class="btn ghost" type="button" id="expBtn">Exportar</button><button class="btn danger" type="button" id="clrBtn">Limpar tudo</button></div></form></div>' +
      '<div class="section-head"><h2>Registrados</h2><span class="muted">' + S.errors.length + "</span></div>" +
      (S.errors.length
        ? S.errors.slice().sort((a, b) => b.data.localeCompare(a.data)).map((e) =>
            '<div class="err-item"><div class="top"><strong>' + esc(e.disc) + " · " + esc(e.tema) + '</strong><button class="btn ghost" data-del="' + e.id + '" aria-label="Apagar erro">✕</button></div>' +
            "<p>" + esc(e.motivo) + (e.obs ? " — " + esc(e.obs) : "") + '</p><p class="mini">' + br(e.data) + "</p></div>").join("")
        : '<p class="muted">Nada ainda. Cada erro salvo aqui alimenta a revisão de 15 dias.</p>');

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
        : '<p class="muted">Nenhum placar registrado. Nos domingos, abra o dia e clique em “Registrar placar”.</p>');
  };

const BACKLOG = [
    { s: "done", w: "Hoje", t: "Login e progresso no banco", d: "E-mail e senha, sessão de 30 dias. Progresso, erros e simulados ficam no Postgres e voltam em qualquer aparelho." },
    { s: "done", w: "Hoje", t: "Jurisprudência e QConcursos no bloco", d: "Teses conferidas do Buscador e link filtrado da banca no cartão. O que não foi conferido vira só busca, sem número inventado." },
    { s: "done", w: "Hoje", t: "Backup diário e semanal", d: "Dump com SHA-256 no Blob privado, retenção de 7 e 28 dias e teste de restauração mensal." },
    { s: "done", w: "Hoje", t: "Cronograma completo até 25/01", d: "59 dias, 214 blocos, 8 simulados de domingo e 3 marcos de revisão de 15 dias, montados a partir do conteúdo programático do edital." },
    { s: "done", w: "Hoje", t: "Menu lateral recolhível", d: "No desktop recolhe para ícones; no celular abre como gaveta. O estado fica salvo." },
    { s: "done", w: "Hoje", t: "Progresso, caderno de erros e exportação", d: "Blocos concluídos, anotações, erros por disciplina e motivo; exportação completa em JSON." },
    { s: "done", w: "Hoje", t: "Check-in e lembrete", d: "Botão envia o check-in do dia por e-mail. Sem check-in, o agente manda um lembrete curto no dia seguinte — e só isso." },
    { s: "done", w: "Hoje", t: "Revisão de 15 dias", d: "Marca três datas no calendário e monta a bateria com as disciplinas do período e os erros registrados." },
    { s: "next", w: "Pr\u00f3ximo", t: "Completar a jurisprudência dos dias", d: "Hoje Processual Civil tem o link do QConcursos, mas ainda não tem teses conferidas para o tema; os próximos dias entram no mesmo JSON." },
    { s: "next", w: "Pr\u00f3ximo", t: "Banco de questões próprio", d: "Questões no estilo FUNDATEC dentro da plataforma, com correção e explicação, sem sair para o QConcursos." },
    { s: "next", w: "Pr\u00f3ximo", t: "Flashcards com repetição espaçada", d: "Cartões gerados dos seus erros, voltando em 1, 3, 7, 15 e 30 dias." },
    { s: "next", w: "Pr\u00f3ximo", t: "Placar por tópico", d: "Acerto por assunto, para achar o buraco antes da prova." },
    { s: "idea", w: "Depois", t: "Histórico de simulados", d: "Evolução por disciplina e gráfico simples em SVG." },
    { s: "idea", w: "Depois", t: "Modo offline (PWA) com login", d: "Instalar na tela inicial e abrir sem rede; o login e a fila precisam funcionar offline." },
    { s: "idea", w: "Depois", t: "Metas semanais e notificações", d: "Lembrete no horário que ela escolher, sem e-mail." },
    { s: "idea", w: "Depois", t: "Modo escuro e exportar PDF", d: "Ajuste de fonte, tema manual e o dia ou a semana em PDF." },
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
      '<div class="btn-row" style="margin-top:10px"><a class="btn ghost" href="/api/export">Baixar meus dados</a><a class="btn ghost" href="/senha.html">Trocar senha</a><label class="btn ghost" for="importFile">Importar progresso</label><input id="importFile" type="file" accept=".json,application/json" hidden><button class="btn danger" type="button" id="eraseBtn">Apagar conta</button></div></div>' +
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
        const r = await fetch("/api/account", {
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
    loadSupport(d.data);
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
    S.timer = { k, end: Date.now() + minutes * 60000, min: minutes };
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
        const m = Math.floor(left / 60000);
        const s = Math.floor((left % 60000) / 1000);
        el.textContent = String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
      }
    });
  }
  setInterval(paintTimers, 1000);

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
  function enqueue(op) {
    const queue = readQueue();
    const i = queue.findIndex((x) => x.key === op.key);
    if (i >= 0) queue[i] = op; else queue.push(op);
    writeQueue(queue);
    flushQueue();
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

  function queueProgress(date) {
    if (!date) return;
    const ts = Date.now();
    S.ts.progress[date] = ts;
    save();
    enqueue({ key: "progress:" + date, url: "/api/progress", method: "POST", body: progressBody(date, ts) });
  }

  function queueError(e) {
    if (!e || !e.id) return;
    e.ts = e.ts || Date.now();
    S.ts.errors[e.id] = e.ts;
    save();
    enqueue({
      key: "error:" + e.id, url: "/api/errors", method: "POST",
      body: {
        client_id: e.id, date: e.data, discipline: e.disc, question: e.tema,
        reason: e.motivo || "", note: e.obs || "",
        updated_at: new Date(e.ts).toISOString(),
      },
    });
  }

  function queueErrorDelete(id) {
    if (!id) return;
    enqueue({ key: "error-del:" + id, url: "/api/errors?client_id=" + encodeURIComponent(id), method: "DELETE" });
  }

  function queueSim(date) {
    if (!date || typeof S.sim[date] !== "number") return;
    const ts = Date.now();
    S.ts.sims[date] = ts;
    save();
    enqueue({
      key: "sim:" + date, url: "/api/sims", method: "POST",
      body: { date: date, hits: S.sim[date], total: 50, seconds: 0, updated_at: new Date(ts).toISOString() },
    });
  }

  let flushing = false;
  async function flushQueue() {
    if (flushing) return;
    if (!navigator.onLine) { setSyncState("Sem conexão — salvo no aparelho"); return; }
    flushing = true;
    try {
      let queue = readQueue();
      if (queue.length) setSyncState("Sincronizando…");
      while (queue.length) {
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
        queue.shift();
        writeQueue(queue);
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
  }

  async function hydrate() {
    let response;
    try {
      response = await fetch("/api/state", { headers: { accept: "application/json" } });
    } catch (err) {
      setSyncState("Sem conexão — salvo no aparelho");
      return null;
    }
    if (response.status === 401) { location.replace("/login"); return null; }
    if (!response.ok) { setSyncState("Servidor indisponível — usando o aparelho"); return null; }
    const data = await response.json();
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

    dates.forEach((date) => { if (!remoteDates.has(date)) queueProgress(date); });
    S.errors.forEach((e) => { if (!remoteErrors.has(e.id)) queueError(e); });
    Object.keys(S.sim).forEach((date) => { if (!remoteSims.has(date)) queueSim(date); });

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
    const t = e.target.closest("[data-open],[data-check],[data-nav],[data-complete-day],[data-timer],[data-simstart],[data-checkin],[data-print],[data-del],[data-disc],[data-score],[data-print-review],[data-close]");
    if (!t) return;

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
    if (t.dataset.simstart) {
      S.timer = { k: "sim:" + t.dataset.simstart, end: Date.now() + parseInt(t.dataset.min, 10) * 60000 };
      save(); paintTimers(); return;
    }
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
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });

  /* boot */
  const logoutBtn = $("#logoutBtn");
  if (logoutBtn) logoutBtn.addEventListener("click", async () => {
    try { await fetch("/api/auth/logout", { method: "POST" }); } catch (e) {}
    location.replace("/login");
  });
  boot();
})();
