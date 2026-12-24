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

  const seletorPeriodo = () => `<div class="barra-filtros"><select id="indPeriodo">${[ [ "90d", "Últimos 90 dias" ], [ "12m", "Últimos 12 meses" ], [ "ano", "Este ano" ], [ "tudo", "Desde o início" ] ]
        .map(([ v, t ]) => `<option value="${v}" ${v === periodo ? "selected" : ""}>${t}</option>`).join("")}</select>
      <span class="sub">Contas feitas com o que está registrado no sistema: quanto mais completo o cadastro, mais certo o número.</span></div>`;
  const numero = (rot, val, alerta) => `<div class="numero ${alerta ? "alerta" : ""}"><span>${esc(rot)}</span><strong>${esc(val)}</strong></div>`;
  const cartao = (titulo, ajuda, nums, corpo = "") => `<div class="cartao"><h3>${esc(titulo)}</h3><p class="ajuda">${esc(ajuda)}</p>${nums.length ? `<div class="numeros">${nums.join("")}</div>` : ""}${corpo}</div>`;
  const pct = (a, b) => (b ? Math.round(100 * a / b) + "%" : "—");
  const linhas = (pares, fmt) => { const max = Math.max(1, ...pares.map((x) => x[1])); return pares.map(([ t, v ]) => `<div class="ind-linha"><span>${esc(t)}</span>${barra(v, max, esc(fmt(v)))}</div>`).join(""); };
  const contar = (lista, chave) => { const m = new Map(); for (const x of lista) m.set(chave(x), (m.get(chave(x)) || 0) + 1); return [ ...m.entries() ].sort((a, b) => b[1] - a[1]); };

  // ---- quadros de cada ramo (só com dado gravado; sem dado mostra "—" ou o aviso de vazio)
  function cartoesDoRamo(h, verFin) {
    const D = P.dados; const r = P.segmentoDe(P.estado.escritorio); const out = [];
    if (P.funcao("orcamentos")) {
      const os = (D.orcamentos || []).filter((o) => o.situacao !== "rascunho" && noPeriodo(P.diaDe(o.created_at)));
      const ac = os.filter((o) => o.situacao === "aceito"); const resp = os.filter((o) => o.situacao !== "enviado");
      const soma = ac.reduce((s, o) => s + Number(o.valor_total || 0), 0);
      const comCusto = ac.filter((o) => Number(o.calculo?.total) > 0 && Number(o.calculo?.custo_total) > 0); // margem só de orçamento calculado
      const venda = comCusto.reduce((s, o) => s + Number(o.calculo.total), 0), lucro = comCusto.reduce((s, o) => s + Number(o.calculo.lucro ?? (o.calculo.total - o.calculo.custo_total)), 0);
      out.push(cartao("Orçamentos", "Orçamentos criados no período, sem os rascunhos. Fechamento = aceitos ÷ respondidos (aceitos + recusados)."
          + (P.verCusto?.() ? " Margem estimada = lucro previsto nos aceitos que têm custo cadastrado." : ""), [
        numero("Enviados", os.length), numero("Aceitos", ac.length), numero("Aguardando resposta", os.length - resp.length), numero("Fechamento", pct(ac.length, resp.length)),
        ...(verFin ? [ numero("Valor aceito", P.moeda(soma)), numero("Valor médio aceito", ac.length ? P.moeda(soma / ac.length) : "—") ] : []),
        ...(P.verCusto?.() ? [ numero("Margem estimada", pct(lucro, venda)) ] : []) ]));
    }
    if (r === "eventos" && P.segCerimonial?.()) {
      const vivos = (D.eventos || []).filter((e) => ![ "cancelado", "arquivado" ].includes(e.status)); const em30 = P.somarDias(h, 30);
      const fut = vivos.filter((e) => e.data_evento && e.data_evento >= h); const ids = new Set(fut.map((e) => e.projeto_id));
      const atras = (D.pendencias || []).filter((x) => ids.has(x.projeto_id) && x.situacao === "aberta" && x.prazo && x.prazo < h).length;
      const choque = contar(fut, (e) => e.data_evento).filter(([ , n ]) => n > 1).length;
      const feitos = vivos.filter((e) => e.status === "concluido" && noPeriodo(e.data_evento));
      out.push(cartao("Eventos", "Próximos a partir de hoje; realizados = concluídos com data no período. Datas com choque = dias futuros com mais de um evento.", [
        numero("Próximos 30 dias", fut.filter((e) => e.data_evento <= em30).length), numero("Todos os próximos", fut.length), numero("Realizados no período", feitos.length),
        numero("Tarefas atrasadas", atras, atras), numero("Datas com choque", choque, choque) ],
        feitos.length ? linhas(contar(feitos, (e) => P.R.tipoEvento?.[e.tipo_evento] || e.tipo_evento), (v) => v + (v === 1 ? " evento" : " eventos")) : ""));
    }
    if (r === "refrigeracao") {
      const eq = (D.equipamentos || []).filter((e) => e.situacao === "ativo"); const em30 = P.somarDias(h, 30);
      const venc = eq.filter((e) => e.proxima_manutencao && e.proxima_manutencao < h).length; const prox = eq.filter((e) => e.proxima_manutencao && e.proxima_manutencao >= h && e.proxima_manutencao <= em30).length;
      const todos = D.equipamento_servicos || []; const sv = todos.filter((s) => s.data <= h && noPeriodo(s.data));
      // retorno: conserto no mesmo aparelho até 30 dias depois de outro serviço (visita não conta)
      const ret = sv.filter((s) => s.tipo === "corretiva" && todos.some((o) => o.id !== s.id && o.equipamento_id === s.equipamento_id && o.tipo !== "visita" && o.data < s.data && dias(o.data, s.data) <= 30)).length;
      out.push(cartao("Aparelhos e manutenção", "Aparelhos ativos hoje e serviços registrados no período. Retorno = conserto no mesmo aparelho até 30 dias depois de outro serviço.", [
        numero("Aparelhos ativos", eq.length), numero("Manutenção vencida", venc, venc), numero("Vence em 30 dias", prox), numero("Serviços no período", sv.length), numero("Retornos", ret, ret) ],
        sv.length ? linhas(contar(sv, (s) => P.R.tipoServico[s.tipo] || (s.tipo === "visita" ? "Visita" : "Outro")), (v) => v + (v === 1 ? " serviço" : " serviços")) : ""));
    }
    if (r === "impressao3d") {
      const im = (D.i3d_impressoes || []).filter((x) => [ "concluida", "falhou" ].includes(x.situacao) && noPeriodo(P.diaDe(x.fim_em || x.updated_at)));
      const fal = im.filter((x) => x.situacao === "falhou"); const hs = (x) => Number(x.baixa?.horas ?? x.horas ?? 0); const tot = im.reduce((s, x) => s + hs(x), 0);
      const porMaq = new Map(); for (const x of im) { const n = P.porId("i3d_impressoras", x.impressora_id)?.nome || "Sem impressora"; porMaq.set(n, (porMaq.get(n) || 0) + hs(x)); }
      const hTxt = (v) => P.numero(Math.round(v * 10) / 10) + " h";
      out.push(cartao("Produção", "Impressões terminadas no período. Falha = impressões que falharam ÷ terminadas. As horas incluem as perdidas nas falhas.", [
        numero("Prontas", im.length - fal.length), numero("Falharam", fal.length, fal.length), numero("Taxa de falha", pct(fal.length, im.length)), numero("Horas de impressão", hTxt(tot)),
        numero("Na fila agora", (D.i3d_impressoes || []).filter((x) => [ "fila", "imprimindo" ].includes(x.situacao)).length) ],
        porMaq.size ? linhas([ ...porMaq.entries() ].sort((a, b) => b[1] - a[1]), hTxt) : ""));
    }
    return out.join("");
  }

  // ---- academia: tela própria (alunos, planos, frequência e turmas)
  function renderAcademia(el) {
    const D = P.dados; const h = P.hojeISO(); const verFin = P.pode("ver_financeiro");
    const alunos = D.acad_alunos || []; const sit = (s) => alunos.filter((a) => a.situacao === s); const ativos = sit("ativo");
    const novas = alunos.filter((a) => a.situacao !== "experimental" && a.inicio && a.inicio <= h && noPeriodo(a.inicio)).length;
    const planoDe = (a) => P.porId("acad_planos", a.plano_id);
    const mensal = ativos.reduce((s, a) => { const p = planoDe(a); return s + (p ? Number(p.valor) / p.meses : 0); }, 0); // mesma conta da tela Planos
    const rec = (D.recebiveis || []).filter((r) => r.situacao !== "cancelado");
    const recebido = rec.filter((r) => r.situacao === "recebido" && noPeriodo(r.recebido_em)).reduce((s, r) => s + Number(r.valor_recebido ?? r.valor ?? 0), 0);
    const venc = rec.filter((r) => r.vencimento && r.vencimento < h && noPeriodo(r.vencimento)); const atras = venc.filter((r) => r.situacao === "aberto");
    const tot = (l) => l.reduce((s, r) => s + Number(r.valor || 0), 0);
    // frequência: presenças em aula + treinos marcados, por aluno ativo, nos últimos 30 dias
    const d30 = P.somarDias(h, -29); const no30 = (d) => d >= d30 && d <= h; const idsAt = new Set(ativos.map((a) => a.id));
    const pres = [ ...(D.acad_reservas || []).filter((r) => r.situacao === "presente"), ...(D.acad_treino_registros || []) ].filter((r) => no30(r.data) && idsAt.has(r.aluno_id));
    const dias30 = new Set(pres.map((r) => r.aluno_id + r.data)); const vieram = new Set(pres.map((r) => r.aluno_id)).size;
    const fichas = (D.acad_treinos || []).filter((t) => t.ativo && t.validade && t.validade < h && idsAt.has(t.aluno_id)).length;
    // ocupação: aulas com algum aluno registrado nos últimos 30 dias (lugares usados ÷ vagas dessas aulas)
    const turmas = (D.acad_turmas || []).filter((t) => t.ativo).map((t) => {
      const rs = (D.acad_reservas || []).filter((r) => r.turma_id === t.id && no30(r.data) && [ "presente", "faltou", "reservado" ].includes(r.situacao));
      const aulas = new Set(rs.map((r) => r.data)).size; const passadas = rs.filter((r) => [ "presente", "faltou" ].includes(r.situacao));
      return { t, aulas, media: aulas ? rs.length / aulas : null, ocup: aulas ? Math.round(100 * rs.length / (aulas * t.vagas)) : null, falta: passadas.length ? Math.round(100 * passadas.filter((r) => r.situacao === "faltou").length / passadas.length) : null };
    }).sort((a, b) => (b.ocup ?? -1) - (a.ocup ?? -1));
    const porPlano = contar(ativos, (a) => planoDe(a)?.nome || "Sem plano");
    el.innerHTML = `${seletorPeriodo()}
      <div class="numeros">${[ numero("Alunos ativos", ativos.length), numero("Em aula experimental", sit("experimental").length), numero("Trancados", sit("trancado").length),
        numero("Começaram no período", novas), numero("Cancelados (total)", sit("cancelado").length), numero("Fichas de treino vencidas", fichas, fichas) ].join("")}</div>
      ${verFin ? cartao("Mensalidades", "Receita mensal prevista = valor do plano de cada aluno ativo dividido pelos meses dele. Inadimplência = parcelas vencidas no período e ainda abertas ÷ todas as que venceram no período.", [
        numero("Receita mensal prevista", P.moeda(mensal)), numero("Valor médio por aluno", ativos.length ? P.moeda(mensal / ativos.length) : "—"), numero("Recebido no período", P.moeda(recebido)),
        numero("Vencido em aberto", P.moeda(tot(atras)), atras.length), numero("Inadimplência", pct(tot(atras), tot(venc)), atras.length) ]) : ""}
      <div class="grade-2">
        ${cartao("Frequência (últimos 30 dias)", "Dias em que o aluno ativo teve presença em aula ou marcou o treino.", [
          numero("Vieram pelo menos 1 vez", `${vieram} de ${ativos.length}`), numero("Dias por aluno ativo", ativos.length ? P.numero(Math.round(10 * dias30.size / ativos.length) / 10) : "—"), numero("Não vieram", ativos.length - vieram, ativos.length - vieram) ])}
        ${cartao("Alunos ativos por plano", "Situação de hoje.", [], porPlano.length ? linhas(porPlano, (v) => v + (v === 1 ? " aluno" : " alunos")) : P.vazio("Nenhum aluno ativo."))}
      </div>
      <div class="cartao"><h3>Ocupação das turmas (últimos 30 dias)</h3><p class="ajuda">Só as aulas em que houve reserva ou presença registrada. Ocupação = lugares usados ÷ vagas dessas aulas.</p>
        ${turmas.length ? `<div class="tabela-rol"><table class="tabela ind-tabela"><thead><tr><th>Turma</th><th>Ocupação</th><th>Alunos por aula</th><th>Aulas</th><th>Faltas</th></tr></thead><tbody>
        ${turmas.map((x) => `<tr><td>${esc(x.t.nome)}</td><td>${x.ocup == null ? "—" : barra(Math.min(100, x.ocup), 100, x.ocup + "%")}</td><td>${x.media == null ? "—" : esc(P.numero(Math.round(x.media * 10) / 10)) + " de " + x.t.vagas}</td><td>${x.aulas}</td><td>${x.falta == null ? "—" : x.falta + "%"}</td></tr>`).join("")}</tbody></table></div>` : P.vazio("Nenhuma turma ativa.")}</div>`;
    el.querySelector("#indPeriodo").onchange = (e) => { periodo = e.target.value; render(el); };
  }

  function render(el) {
    if (P.segAcademia()) return renderAcademia(el);
    const D = P.dados; const h = P.hojeISO(); const agri = P.segAgri();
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
      o.exig += (D.exigencias || []).filter((x) => x.protocolo_id === pr.id && noPeriodo(x.recebida_em || P.diaDe(x.created_at))).length;
    }
    const orgaos = [ ...porOrgao.values() ].filter((o) => o.respondidos.length || o.aguardando.length).sort((a, b) => (media(b.respondidos) || 0) - (media(a.respondidos) || 0));
    const maxOrg = Math.max(1, ...orgaos.map((o) => media(o.respondidos) || 0));
    // ---- tipos de serviço: iniciado → concluído
    const porTipo = new Map();
    for (const s of D.servicos || []) {
      if (s.situacao !== "concluido" || !s.concluido_em || !noPeriodo(s.concluido_em)) continue;
      const ini = s.iniciado_em || P.diaDe(s.created_at);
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

    el.innerHTML = `${seletorPeriodo()}
      <div class="numeros">
        <div class="numero"><span>${P.rot("Processos em andamento")}</span><strong>${ativos.length}</strong></div>
        <div class="numero"><span>Concluídos no período</span><strong>${concl.length}</strong></div>
        <div class="numero"><span>${P.rot("Tempo médio do processo")}</span><strong>${esc(num(media(tempoProj)))}</strong></div>
        <div class="numero ${parados.length ? "alerta" : ""}"><span>Parados (${P.limiteParado()}+ dias)</span><strong>${parados.length}</strong></div>
        ${verFin ? `<div class="numero"><span>Recebido no período</span><strong>${esc(P.moeda(totalRec))}</strong></div><div class="numero"><span>A receber</span><strong>${esc(P.moeda(aReceber))}</strong></div>` : ""}
      </div>
      ${agri ? "" : cartoesDoRamo(h, verFin)}
      <div class="${agri ? "grade-2" : ""}">
        ${agri ? `<div class="cartao"><h3>Quanto cada órgão demora</h3><p class="ajuda">Do protocolo até a resposta (deferido, exigência, registro…). Aprovado = deferido ou registrado. "Aguardando": protocolos ainda em análise hoje.</p>
          ${orgaos.length ? `<div class="tabela-rol"><table class="tabela ind-tabela"><thead><tr><th>Órgão / cartório</th><th>Tempo médio</th><th>Respostas</th><th>Exigências</th><th>Aguardando</th></tr></thead><tbody>
          ${orgaos.map((o) => `<tr><td>${esc(o.nome)}</td><td>${o.respondidos.length ? barra(media(o.respondidos), maxOrg, esc(num(media(o.respondidos)))) : "—"}</td>
            <td>${o.total}${o.total ? ` <small>(${Math.round(100 * o.deferidos / o.total)}% aprovado)</small>` : ""}</td><td>${o.exig}</td>
            <td>${o.aguardando.length ? `${o.aguardando.length} <small>(o mais antigo há ${Math.max(...o.aguardando)} dias)</small>` : "—"}</td></tr>`).join("")}</tbody></table></div>`
          : P.vazio("Ainda sem protocolos com data de resposta. A data é registrada sozinha quando o protocolo sai de \"Em análise\".")}</div>` : ""}
        <div class="cartao"><h3>Tempo por tipo de serviço</h3><p class="ajuda">Do início até a conclusão do serviço (mediana: metade terminou antes disso).</p>
          ${tipos.length ? `<div class="tabela-rol"><table class="tabela ind-tabela"><thead><tr><th>Serviço</th><th>Média</th><th>Mediana</th><th>Concluídos</th></tr></thead><tbody>
          ${tipos.map((x) => `<tr><td>${esc(x.t)}</td><td>${barra(x.mea, maxTipo, esc(num(x.mea)))}</td><td>${esc(num(x.med))}</td><td>${x.n}</td></tr>`).join("")}</tbody></table></div>`
          : P.vazio("Nenhum serviço concluído no período.")}</div>
      </div>
      <div class="grade-2">
        <div class="cartao"><h3>Etapas que mais seguram</h3><p class="ajuda">Etapas com prazo vencido em serviços em andamento.</p>
          ${travam.length ? `<ul class="lista-itens">${travam.map(([ n, q ]) => `<li><div class="titulo">${esc(n)}</div><div class="quando atrasado">${q} atrasada${q > 1 ? "s" : ""}</div></li>`).join("")}</ul>` : P.vazio("Nenhuma etapa atrasada. 👍")}</div>
        <div class="cartao"><h3>Equipe</h3>
          ${equipe.length ? `<div class="tabela-rol"><table class="tabela ind-tabela"><thead><tr><th>Pessoa</th><th>${P.rot("Processos")}</th><th>Pendências</th><th>Atrasadas</th><th>Concluídos</th></tr></thead><tbody>
          ${equipe.map((x) => `<tr><td>${esc(x.nome)}</td><td>${x.ativos}</td><td>${x.pend}</td><td class="${x.atras ? "txt-alerta" : ""}">${x.atras}</td><td>${x.concl}</td></tr>`).join("")}</tbody></table></div>` : P.vazio("Sem dados.")}</div>
      </div>
      ${verFin ? `<div class="cartao"><h3>Quanto entra por tipo de serviço</h3><p class="ajuda">${P.rot("Recebido no período. Processo com mais de um serviço tem o valor dividido entre eles.")}</p>
        ${receita.length ? receita.map(([ t, v ]) => `<div class="ind-linha"><span>${esc(t)}</span>${barra(v, maxRec, esc(P.moeda(v)))}</div>`).join("") : P.vazio("Nada recebido no período.")}</div>` : ""}`;
    el.querySelector("#indPeriodo").onchange = (e) => { periodo = e.target.value; render(el); };
  }
  P.pagina("indicadores", { titulo: "Indicadores", render });
})();
