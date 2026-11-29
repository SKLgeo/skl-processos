// SKL Processos — Indicadores: quanto cada órgão demora de verdade, tempo por tipo de serviço, processos parados,
// equipe e (para quem vê o financeiro) quanto entra por tipo de serviço. Tudo calculado com o que já está gravado.
(() => {
  "use strict";
  const P = window.SKLProc; const { esc } = P;
  let periodo = "12m";
  const dias = (a, b) => Math.round((new Date(String(b).slice(0, 10) + "T12:00:00") - new Date(String(a).slice(0, 10) + "T12:00:00")) / 86400000);
  const media = (xs) => xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null;
  const mediana = (xs) => { if (!xs.length) return null; const o = xs.slice().sort((a, b) => a - b); const m = Math.floor(o.length / 2); return o.length % 2 ? o[m] : Math.round((o[m - 1] + o[m]) / 2); };
  const noPeriodo = (iso) => {
    if (!iso) return false; const h = P.hojeISO();
    if (periodo === "tudo") return true;
    if (periodo === "ano") return iso.slice(0, 4) === h.slice(0, 4);
    return iso >= P.somarDias(h, periodo === "90d" ? -90 : -365);
  };
  const barra = (v, max, txt) => `<div class="ind-barra"><i><span data-largura="${max ? Math.max(2, Math.round(100 * v / max)) : 0}"></span></i><em>${txt}</em></div>`;

  function render(el) {
    const D = P.dados; const h = P.hojeISO();
    const servPorId = new Map((D.servicos || []).map((s) => [ s.id, s ]));
    // ---- órgãos: protocolado → resposta (saiu de "em análise")
    const porOrgao = new Map();
    for (const pr of D.protocolos || []) {
      if (!pr.protocolado_em || pr.situacao === "cancelado") continue;
      const nome = (pr.orgao_nome || "").trim() || P.R.orgao[pr.orgao] || pr.orgao;
      if (!porOrgao.has(nome)) porOrgao.set(nome, { nome, respondidos: [], aguardando: [], exig: 0, total: 0, deferidos: 0 });
      const o = porOrgao.get(nome);
      if (pr.respondido_em && noPeriodo(pr.respondido_em)) { o.respondidos.push(dias(pr.protocolado_em, pr.respondido_em)); o.total++; if ([ "deferido", "registrado" ].includes(pr.situacao)) o.deferidos++; }
      if (pr.situacao === "em_analise") o.aguardando.push(dias(pr.protocolado_em, h));
      o.exig += (D.exigencias || []).filter((x) => x.protocolo_id === pr.id && noPeriodo(x.recebida_em || x.created_at)).length;
    }
    const orgaos = [ ...porOrgao.values() ].filter((o) => o.respondidos.length || o.aguardando.length).sort((a, b) => (media(b.respondidos) || 0) - (media(a.respondidos) || 0));
    const maxOrg = Math.max(1, ...orgaos.map((o) => media(o.respondidos) || 0));
    // ---- tipos de serviço: iniciado → concluído
    const porTipo = new Map();
    for (const s of D.servicos || []) {
      if (s.situacao !== "concluido" || !s.concluido_em || !noPeriodo(s.concluido_em)) continue;
      const ini = s.iniciado_em || String(s.created_at).slice(0, 10);
      const t = P.R.tipoServico[s.tipo] || s.tipo;
      if (!porTipo.has(t)) porTipo.set(t, []);
      porTipo.get(t).push(Math.max(0, dias(ini, s.concluido_em)));
    }
    const tipos = [ ...porTipo.entries() ].map(([ t, xs ]) => ({ t, n: xs.length, med: mediana(xs), mea: media(xs) })).sort((a, b) => b.n - a.n);
    const maxTipo = Math.max(1, ...tipos.map((x) => x.mea || 0));
    // ---- etapas que mais seguram (prazo vencido sem concluir)
    const etapasAtras = new Map();
    for (const e of D.servico_etapas || []) {
      if (!e.prazo || e.prazo >= h || [ "concluida", "nao_aplica" ].includes(e.situacao)) continue;
      const s = servPorId.get(e.servico_id); if (!s || [ "concluido", "cancelado" ].includes(s.situacao)) continue;
      etapasAtras.set(e.nome, (etapasAtras.get(e.nome) || 0) + 1);
    }
    const travam = [ ...etapasAtras.entries() ].sort((a, b) => b[1] - a[1]).slice(0, 8);
    // ---- processos
    const ativos = (D.projetos || []).filter((p) => p.situacao === "ativo");
    const concl = (D.projetos || []).filter((p) => p.situacao === "concluido" && noPeriodo(p.concluido_em));
    const tempoProj = concl.filter((p) => p.contrato_em).map((p) => Math.max(0, dias(p.contrato_em, p.concluido_em)));
    const parados = ativos.filter((p) => P.diasParado(p.id) >= P.limiteParado());
    // ---- equipe
    const equipe = P.estado.equipe.filter((u) => u.ativo).map((u) => ({
      nome: u.nome,
      ativos: ativos.filter((p) => p.responsavel_id === u.usuario_id).length,
      pend: (D.pendencias || []).filter((x) => x.situacao === "aberta" && x.acompanha_id === u.usuario_id).length,
      atras: (D.pendencias || []).filter((x) => x.situacao === "aberta" && x.acompanha_id === u.usuario_id && x.conferir_em && x.conferir_em < h).length,
      concl: concl.filter((p) => p.responsavel_id === u.usuario_id).length,
    })).filter((x) => x.ativos || x.pend || x.concl).sort((a, b) => b.ativos - a.ativos);
    // ---- receita por tipo de serviço (dividida entre os serviços do processo)
    const verFin = P.pode("ver_financeiro");
    let receita = [], totalRec = 0, aReceber = 0;
    if (verFin) {
      const porT = new Map();
      for (const r of D.recebiveis || []) {
        if (r.situacao === "aberto") aReceber += Number(r.valor || 0);
        if (r.situacao !== "recebido" || !noPeriodo(r.recebido_em)) continue;
        const v = Number(r.valor_recebido ?? r.valor ?? 0); totalRec += v;
        const ss = P.servicosDoProjeto(r.projeto_id); const ts = ss.length ? ss.map((s) => P.R.tipoServico[s.tipo] || s.tipo) : [ "Sem serviço" ];
        for (const t of ts) porT.set(t, (porT.get(t) || 0) + v / ts.length);
      }
      receita = [ ...porT.entries() ].sort((a, b) => b[1] - a[1]);
    }
    const maxRec = Math.max(1, ...receita.map((x) => x[1]));
    const num = (v, suf = " dias") => v == null ? "—" : `${v}${suf}`;

    el.innerHTML = `<div class="barra-filtros"><select id="indPeriodo">${[ [ "90d", "Últimos 90 dias" ], [ "12m", "Últimos 12 meses" ], [ "ano", "Este ano" ], [ "tudo", "Desde o início" ] ]
        .map(([ v, t ]) => `<option value="${v}" ${v === periodo ? "selected" : ""}>${t}</option>`).join("")}</select>
      <span class="sub">Contas feitas com o que está registrado no sistema: quanto mais completo o cadastro, mais certo o número.</span></div>
      <div class="numeros">
        <div class="numero"><span>Processos em andamento</span><strong>${ativos.length}</strong></div>
        <div class="numero"><span>Concluídos no período</span><strong>${concl.length}</strong></div>
        <div class="numero"><span>Tempo médio do processo</span><strong>${esc(num(media(tempoProj)))}</strong></div>
        <div class="numero ${parados.length ? "alerta" : ""}"><span>Parados (${P.limiteParado()}+ dias)</span><strong>${parados.length}</strong></div>
        ${verFin ? `<div class="numero"><span>Recebido no período</span><strong>${esc(P.moeda(totalRec))}</strong></div><div class="numero"><span>A receber</span><strong>${esc(P.moeda(aReceber))}</strong></div>` : ""}
      </div>
      <div class="grade-2">
        <div class="cartao"><h3>Quanto cada órgão demora</h3><p class="ajuda">Do protocolo até a resposta (deferido, exigência, registro…). Aprovado = deferido ou registrado. "Aguardando": protocolos ainda em análise hoje.</p>
          ${orgaos.length ? `<div class="tabela-rol"><table class="tabela ind-tabela"><thead><tr><th>Órgão / cartório</th><th>Tempo médio</th><th>Respostas</th><th>Exigências</th><th>Aguardando</th></tr></thead><tbody>
          ${orgaos.map((o) => `<tr><td>${esc(o.nome)}</td><td>${o.respondidos.length ? barra(media(o.respondidos), maxOrg, esc(num(media(o.respondidos)))) : "—"}</td>
            <td>${o.total}${o.total ? ` <small>(${Math.round(100 * o.deferidos / o.total)}% aprovado)</small>` : ""}</td><td>${o.exig}</td>
            <td>${o.aguardando.length ? `${o.aguardando.length} <small>(o mais antigo há ${Math.max(...o.aguardando)} dias)</small>` : "—"}</td></tr>`).join("")}</tbody></table></div>`
          : P.vazio("Ainda sem protocolos com data de resposta. A data é registrada sozinha quando o protocolo sai de \"Em análise\".")}</div>
        <div class="cartao"><h3>Tempo por tipo de serviço</h3><p class="ajuda">Do início até a conclusão do serviço (mediana: metade terminou antes disso).</p>
          ${tipos.length ? `<div class="tabela-rol"><table class="tabela ind-tabela"><thead><tr><th>Serviço</th><th>Média</th><th>Mediana</th><th>Concluídos</th></tr></thead><tbody>
          ${tipos.map((x) => `<tr><td>${esc(x.t)}</td><td>${barra(x.mea, maxTipo, esc(num(x.mea)))}</td><td>${esc(num(x.med))}</td><td>${x.n}</td></tr>`).join("")}</tbody></table></div>`
          : P.vazio("Nenhum serviço concluído no período.")}</div>
      </div>
      <div class="grade-2">
        <div class="cartao"><h3>Etapas que mais seguram</h3><p class="ajuda">Etapas com prazo vencido em serviços em andamento.</p>
          ${travam.length ? `<ul class="lista-itens">${travam.map(([ n, q ]) => `<li><div class="titulo">${esc(n)}</div><div class="quando atrasado">${q} atrasada${q > 1 ? "s" : ""}</div></li>`).join("")}</ul>` : P.vazio("Nenhuma etapa atrasada. 👍")}</div>
        <div class="cartao"><h3>Equipe</h3>
          ${equipe.length ? `<div class="tabela-rol"><table class="tabela ind-tabela"><thead><tr><th>Pessoa</th><th>Processos</th><th>Pendências</th><th>Atrasadas</th><th>Concluídos</th></tr></thead><tbody>
          ${equipe.map((x) => `<tr><td>${esc(x.nome)}</td><td>${x.ativos}</td><td>${x.pend}</td><td class="${x.atras ? "txt-alerta" : ""}">${x.atras}</td><td>${x.concl}</td></tr>`).join("")}</tbody></table></div>` : P.vazio("Sem dados.")}</div>
      </div>
      ${verFin ? `<div class="cartao"><h3>Quanto entra por tipo de serviço</h3><p class="ajuda">Recebido no período. Processo com mais de um serviço tem o valor dividido entre eles.</p>
        ${receita.length ? receita.map(([ t, v ]) => `<div class="ind-linha"><span>${esc(t)}</span>${barra(v, maxRec, esc(P.moeda(v)))}</div>`).join("") : P.vazio("Nada recebido no período.")}</div>` : ""}`;
    el.querySelector("#indPeriodo").onchange = (e) => { periodo = e.target.value; render(el); };
  }
  P.pagina("indicadores", { titulo: "Indicadores", render });
})();
