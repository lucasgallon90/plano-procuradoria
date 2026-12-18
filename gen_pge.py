#!/usr/bin/env python3
"""Gera data.js mesclando o material PGE Aprovação ao plano existente.

Regras (spec-cronograma-pge.md §7):
- dias antes do corte ficam intactos (selo "Plano anterior");
- dia com progresso nunca é regravado (o corte é o primeiro dia sem progresso
  a partir de 14/12/2026, conferido em leitura: day_progress só tem 28/11);
- simulado existente vence a data: a unidade do material vai para o dia seguinte,
  marcada "remarcado do material";
- progresso nunca é renumerado: os blocos antigos não são tocados.

Uso: python3 gen_pge.py   (na pasta publish/)
"""
import json
import math
import re
import shutil
from datetime import date, timedelta

CUT = date(2026, 12, 18)
OLD_PGE_START = date(2026, 12, 14)
PROVA = date(2027, 1, 24)
DOW = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]
MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
       "agosto", "setembro", "outubro", "novembro", "dezembro"]
PRETTY = {
    "LÍNGUA PORTUGUESA": "Português",
    "DIREITO CONSTITUCIONAL": "Constitucional",
    "DIREITO ADMINISTRATIVO": "Administrativo",
    "DIREITO TRIBUTÁRIO": "Tributário",
    "DIREITO PROCESSUAL CIVIL": "Processual Civil",
    "DIREITO MUNICIPAL": "Municipal",
    "DIREITO CIVIL": "Civil",
    "DIREITO AMBIENTAL E URBANÍSTICO": "Ambiental",
    "DIREITO PREVIDENCIÁRIO E SEGURIDADE SOCIAL": "Previdenciário",
    "DIREITO E PROCESSO DO TRABALHO": "Trabalho",
    "DIREITOS DIFUSOS E COLETIVOS": "Difusos",
    "DIREITO FINANCEIRO-ORÇAMENTÁRIO": "Financeiro",
}


def load_plano(path="data.js"):
    raw = open(path, encoding="utf-8").read().strip()
    raw = re.sub(r"^window\.PLANO\s*=\s*", "", raw)
    raw = re.sub(r";\s*$", "", raw)
    return json.loads(raw)


def save_plano(plano, path="data.js"):
    with open(path, "w", encoding="utf-8") as f:
        f.write("window.PLANO = " + json.dumps(plano, ensure_ascii=False, separators=(",", ":")) + ";")


def d(s):
    return date.fromisoformat(s)


def day_meta(iso):
    dt = d(iso)
    return {
        "dow": DOW[dt.weekday()],
        "dia": dt.day,
        "mes": MES[dt.month - 1],
    }


def br(iso):
    dt = d(iso)
    return f"{dt.day:02d}/{dt.month:02d}"


def main():
    plano = load_plano()
    dias = plano["dias"]
    # Substituição integral do plano PGE anterior (pedido da Mariana, 18/12):
    # os dias do plano antigo entre 14/12 e a véspera do novo corte saem da
    # linha do tempo. Nenhum deles tem progresso (day_progress só até 28/11).
    dias[:] = [x for x in dias if not (
        OLD_PGE_START.isoformat() <= x["data"] < CUT.isoformat()
        and x.get("plano") == "pge-aprovacao-2027"
        and x.get("kind") == "plano"
    )]
    by_date = {x["data"]: x for x in dias}
    material = json.load(open("material-pge/semanas.json", encoding="utf-8"))
    semanas = {w["n"]: w for w in material["semanas"]}

    shutil.copyfile("data.js", "/var/lib/openbot/OpenBot/Agents/agent-8658b0e2-8c6b-48ec-8435-e289b09cf17e/tmp/data.js.pre-pge")

    # 1. unidades do material na ordem, com tópicos de 2 dias divididos
    units = []
    for w in material["semanas"]:
        if not w.get("recebida"):
            continue
        for t in w["topicos"]:
            for parte in range(t.get("dias", 1)):
                units.append({
                    "semana": w["n"],
                    "disc": t["disc"],
                    "tema": t["tema"],
                    "parte": parte + 1,
                    "partes": t.get("dias", 1),
                    "detalhe": t.get("detalhe", ""),
                })

    # 2. datas livres de CUT até a véspera da prova (simulado/prova/descanso ficam)
    datas = []
    dt = CUT
    while dt < PROVA:
        iso = dt.isoformat()
        old = by_date.get(iso)
        if not old or old.get("kind") == "plano":
            datas.append(iso)
        dt += timedelta(days=1)

    # 3. distribui as unidades: se não couberem, alguns dias recebem 2
    faltam = len(units) - len(datas)
    merge_days = set()
    if faltam > 0:
        step = len(datas) / faltam
        for k in range(faltam):
            merge_days.add(min(len(datas) - 1, int(round((k + 1) * step)) - 1))

    atrib = {}
    last_idx = {}
    ui = 0
    for di, iso in enumerate(datas):
        take = 2 if di in merge_days else 1
        if take == 2 and ui + 1 < len(units) and units[ui]["tema"] == units[ui + 1]["tema"]:
            # não junta as duas metades do mesmo tópico; empurra a fusão para amanhã
            if di + 1 < len(datas):
                merge_days.add(di + 1)
            take = 1
        take = min(take, len(units) - ui)
        if take <= 0:
            break
        atrib[iso] = units[ui:ui + take]
        last_idx[iso] = ui + take - 1
        ui += take
    if ui < len(units) and datas:
        # nunca perde tópico: o resto entra no último dia livre
        ult = datas[-1]
        atrib[ult].extend(units[ui:])
        last_idx[ult] = len(units) - 1
        ui = len(units)
    assert ui == len(units), (ui, len(units))

    # 4. monta os dias
    week_last = {}
    for i, u in enumerate(units):
        week_last[u["semana"]] = i
    portugues_pool = []
    cob_pool = {}
    material_discs = {u["disc"] for u in units}
    for x in dias:
        if x["data"] < CUT.isoformat():
            continue
        for b in x.get("blocks", []):
            disc = b.get("disc")
            if disc == "LÍNGUA PORTUGUESA" and b.get("tipo") == "teoria":
                portugues_pool.append({"titulo": b["titulo"], "detalhe": b["detalhe"], "meta": b.get("meta", "")})
            elif disc and disc not in material_discs and b.get("tipo") == "teoria":
                cob_pool.setdefault(disc, [])
                if len(cob_pool[disc]) < 8:
                    cob_pool[disc].append({"detalhe": b["detalhe"], "meta": b.get("meta", "")})
    cob_order = [x for x in ["DIREITO MUNICIPAL", "DIREITO PREVIDENCIÁRIO E SEGURIDADE SOCIAL",
                             "DIREITOS DIFUSOS E COLETIVOS", "DIREITO FINANCEIRO-ORÇAMENTÁRIO"] if cob_pool.get(x)]
    pg = 0
    cob_i = 0
    rev_count = 0

    for di, iso in enumerate(datas):
        units_dia = atrib.get(iso, [])
        old = by_date.get(iso)
        if not units_dia:
            continue
        discos = []
        for u in units_dia:
            if u["disc"] not in discos:
                discos.append(u["disc"])
        blocks = []
        for u in units_dia:
            parte = f" ({u['parte']}/{u['partes']})" if u["partes"] > 1 else ""
            blocks.append({
                "tipo": "teoria", "min": 55,
                "titulo": PRETTY.get(u["disc"], u["disc"]) + " — teoria e lei seca",
                "detalhe": u["tema"] + parte + " · " + (u["detalhe"] or "Lei seca conforme a tabela do material."),
                "meta": "Ler a lei seca e marcar 3 pontos que você erraria numa prova.",
                "disc": u["disc"],
            })
        # revisão da semana no dia que contém o último tópico de cada semana
        hoje_u = units_dia[-1]
        start_i = last_idx[iso] - len(units_dia) + 1
        rev_weeks = sorted({units[i]["semana"] for i in range(start_i, last_idx[iso] + 1) if week_last[units[i]["semana"]] == i})
        fecha_semana = bool(rev_weeks)
        for rw in rev_weeks:
            hoje_u = {"semana": rw}
            blocks.append({
                "tipo": "revisao", "min": 40,
                "titulo": f"Revisão da semana {hoje_u['semana']:02d}",
                "detalhe": "Releitura dos grifos dos arquivos de súmulas, informativos e lei seca da semana.",
                "meta": "Refaça 5 questões que você errou e atualize o caderno de erros.",
            })
            slot = rev_count % 6
            rev_count += 1
            if slot in (0, 5) and portugues_pool:
                p = portugues_pool[pg % len(portugues_pool)]
                pg += 1
                discos.append("LÍNGUA PORTUGUESA")
                blocks.append({
                    "tipo": "teoria", "min": 30,
                    "titulo": "Português — revisão do plano anterior",
                    "detalhe": p["detalhe"][:700],
                    "meta": p["meta"] or "Releia e faça 5 questões de Português.",
                    "disc": "LÍNGUA PORTUGUESA",
                })
            elif cob_order:
                disc = cob_order[cob_i % len(cob_order)]
                cob_i += 1
                p = cob_pool[disc][(cob_i // len(cob_order)) % len(cob_pool[disc])]
                discos.append(disc)
                blocks.append({
                    "tipo": "teoria", "min": 30,
                    "titulo": PRETTY.get(disc, disc) + " — cobertura do plano anterior",
                    "detalhe": p["detalhe"][:700],
                    "meta": p["meta"] or "Releia e faça 5 questões desta disciplina.",
                    "disc": disc,
                })
        blocks.append({
            "tipo": "questoes", "min": 40,
            "titulo": "Questões do dia",
            "detalhe": "Resolva as questões no fim da aula de hoje. Correção imediata, explicação de cada alternativa e base legal.",
            "meta": "20 questões respondidas; refaça só os erros e registre no Caderno de Erros.",
            "discs": discos,
        })
        blocks.append({
            "tipo": "revisao", "min": 30,
            "titulo": "Revisão espaçada",
            "detalhe": "Releia os pontos de atenção anotados nos últimos dias.",
            "meta": "Refaça 5 questões que você errou e atualize o caderno de erros.",
        })
        foco = [PRETTY.get(x, x) for x in discos]
        nomes = []
        for u in units_dia:
            nm = PRETTY.get(u["disc"], u["disc"])
            if nm not in nomes:
                nomes.append(nm)
        titulo = " + ".join(nomes)
        if fecha_semana:
            titulo += " + revisão da semana"
        novo = {
            "data": iso,
            **day_meta(iso),
            "kind": "plano",
            "plano": "pge-aprovacao-2027",
            "semana": units_dia[0]["semana"],
            "ordem": di + 1,
            "titulo": titulo,
            "foco": foco,
            "blocks": blocks,
        }
        ontem = (d(iso) - timedelta(days=1)).isoformat()
        if ontem >= CUT.isoformat() and by_date.get(ontem, {}).get("kind") == "simulado":
            novo["remarcado"] = True
        # jurisprudência presa à data (não perde nada) e revisão de 15 dias
        if old:
            if old.get("revisao15"):
                novo["revisao15"] = old["revisao15"]
            if old.get("jurisprudencia"):
                novo["jurisprudencia"] = old["jurisprudencia"]
        by_date[iso] = novo

    # 5. selo "Plano anterior" e plano dos dias não estudados
    dias[:] = [by_date[k] for k in sorted(by_date)]
    for x in dias:
        if x["data"] < CUT.isoformat():
            x["plano"] = "anterior"
        elif x.get("plano") != "pge-aprovacao-2027":
            x["plano"] = "pge-aprovacao-2027"
            if x.get("semana") is None:
                x["semana"] = 6 if x["data"] > "2027-01-17" else None

    # 6. jurisprudência por data nos dias novos
    import os
    jur_dir = "../jurisprudencia"
    for x in dias:
        iso = x["data"]
        if iso < CUT.isoformat() or x.get("jurisprudencia") is not None:
            continue
        p = os.path.join(jur_dir, iso + ".json")
        if not os.path.exists(p):
            continue
        data = json.load(open(p, encoding="utf-8"))
        itens = []
        for b in data.get("blocks", []):
            disc = b.get("disciplina", "")
            tema = b.get("tema", "")
            for j in b.get("juris", []):
                itens.append({"disciplina": disc, "tema": tema, "fonte": j.get("source", ""),
                              "link": j.get("url", ""), "status": "confirmado" if j.get("url") else "Não confirmado"})
            for n in b.get("nao_confirmado", []):
                itens.append({"disciplina": disc, "tema": tema, "fonte": str(n), "link": "", "status": "Não confirmado"})
        if itens and x.get("kind") in ("plano", "simulado"):
            x["jurisprudencia"] = itens

    # 7. metadados dos planos
    semanas_meta = []
    for w in material["semanas"]:
        if not w.get("recebida"):
            continue
        ds = sorted(iso for iso, us in atrib.items() if us and us[0]["semana"] == w["n"])
        semanas_meta.append({"n": w["n"], "de": ds[0] if ds else None, "ate": ds[-1] if ds else None, "recebida": True})
    plano["meta"]["planos"] = [
        {"id": "anterior", "nome": "Cronograma anterior", "inicio": "2026-11-28", "fim": "2026-12-13", "ativo": False, "navegavel": False},
        {"id": "pge-aprovacao-2027", "nome": "PGE Aprovação", "inicio": CUT.isoformat(), "fim": PROVA.isoformat(), "ativo": True, "navegavel": True,
         "fonte": material["fonte"], "semanas": semanas_meta},
    ]
    plano["meta"]["planoAtivo"] = "pge-aprovacao-2027"
    plano["meta"]["corte"] = CUT.isoformat()
    plano["meta"]["material"] = {
        "semanasRecebidas": len(semanas_meta), "semanas": len(material["semanas"]),
        "materiaisIlegiveis": 0, "atualizado": material["revisao"],
    }
    plano["meta"]["totalDias"] = len(dias)
    save_plano(plano)
    print("dias:", len(dias), "unidades:", len(units), "datas:", len(datas), "fusões:", len(merge_days))
    print("semanas:", [(s["n"], s["de"], s["ate"]) for s in semanas_meta])


if __name__ == "__main__":
    main()
