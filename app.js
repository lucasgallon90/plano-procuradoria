/* Plano Procuradoria — app local, sem servidor. Progresso no aparelho. */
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
  const blank = () => ({ done: {}, notes: {}, errors: [], checkin: {}, sim: {}, sugestoes: [], timer: null });
  let S = blank();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) S = Object.assign(blank(), JSON.parse(raw));
  } catch (e) {}
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  };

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
          '<span class="timer" data-timer-label="' + k + '" hidden></span></div></div></article>'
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
      S.errors.push({
        id: String(Date.now()) + Math.random().toString(16).slice(2, 6),
        data: todayISO(),
        disc: $("#e-disc").value,
        tema: $("#e-tema").value.trim(),
        motivo: $("#e-motivo").value,
        obs: $("#e-obs").value.trim(),
      });
      save(); renderChrome(); VIEWS.erros();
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
      if (confirm("Apagar todos os erros? Não dá para desfazer.")) { S.errors = []; save(); renderChrome(); VIEWS.erros(); }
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
    { s: "done", w: "Hoje", t: "Sugestões da usuária", d: "Formulário em Novidades: cada sugestão vai por e-mail e é analisada todo dia pelo Plano Procuradoria, que passa as viáveis para o Engenheiro da Plataforma." },
    { s: "done", w: "Hoje", t: "Cronograma completo até 25/01", d: "59 dias, 214 blocos, 8 simulados de domingo e 3 marcos de revisão de 15 dias, montados a partir do conteúdo programático do edital." },
    { s: "done", w: "Hoje", t: "Menu lateral recolhível", d: "No desktop recolhe para ícones; no celular abre como gaveta. O estado fica salvo." },
    { s: "done", w: "Hoje", t: "Progresso e caderno de erros", d: "Tudo salvo no aparelho: blocos concluídos, anotações do dia, erros por disciplina e motivo." },
    { s: "done", w: "Hoje", t: "Check-in e lembrete", d: "Botão envia o check-in do dia por e-mail. Sem check-in, o agente manda um lembrete curto no dia seguinte — e só isso." },
    { s: "done", w: "Hoje", t: "Revisão de 15 dias", d: "Marca três datas no calendário e monta a bateria com as disciplinas do período e os erros registrados." },
    { s: "next", w: "Próximo", t: "Banco de questões próprio", d: "Questões no estilo FUNDATEC dentro da plataforma, com correção e explicação, sem sair para o QConcursos." },
    { s: "next", w: "Próximo", t: "Flashcards com repetição espaçada", d: "Cartões gerados dos seus erros, voltando em 1, 3, 7, 15 e 30 dias." },
    { s: "next", w: "Próximo", t: "Placar por tópico", d: "Acerto por assunto, para achar o buraco antes da prova." },
    { s: "idea", w: "Depois", t: "Modo offline (PWA)", d: "Instalar na tela inicial e estudar sem internet." },
    { s: "idea", w: "Depois", t: "Sincronizar entre celular e computador", d: "Hoje o progresso fica no aparelho; sincronizar exige uma conta." },
    { s: "idea", w: "Depois", t: "Redação e peça processual", d: "Treino corrigido da Prova Prática, com estrutura e critérios." },
    { s: "idea", w: "Depois", t: "Metas semanais e notificações", d: "Lembrete no horário que ela escolher, sem e-mail." },
  ];
  const LABEL = { done: "No ar", next: "Em seguida", idea: "Ideia" };

  VIEWS.novidades = function () {
    view.innerHTML =
      '<div class="card hero"><p class="kicker">Versão 0.9</p><h2>O que já entrou e o que vem</h2>' +
      '<p class="goals">Backlog vivo da plataforma. Cada item entra só depois de testado no celular.</p></div>' +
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
        "Sugestão para a plataforma Plano Procuradoria\n\n" +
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
    $("#note").addEventListener("change", (e) => { S.notes[d.data] = e.target.value; save(); });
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
      "\nEnviado pela plataforma Plano Procuradoria.";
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
      return;
    }
    if (t.dataset.completeDay) {
      const d = dayByDate(t.dataset.completeDay);
      if (!d) return;
      const all = d.blocks.every((_, i) => S.done[key(d.data, i)]);
      d.blocks.forEach((_, i) => { S.done[key(d.data, i)] = !all; });
      S.checkin[d.data] = !all;
      save(); renderChrome();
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
      save(); return;
    }
    if (t.dataset.del) {
      S.errors = S.errors.filter((x) => x.id !== t.dataset.del);
      save(); renderChrome(); VIEWS.erros(); return;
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
  renderChrome();
  go("hoje");
})();
