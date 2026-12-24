// SKL Eventos & Cerimonial — ficha do evento, checklist relativo à data (D-x) e painel de eventos.
// Só existe no ramo "eventos" com a função "cerimonial" ligada. O evento É o processo (proc_projetos); a ficha do evento
// (proc_eventos) guarda só o que é do evento. As tarefas do checklist são pendências (proc_pendencias com dias_evento), por isso
// aparecem também no Hoje, na Agenda, nos avisos e no e-mail do dia.
(() => {
  "use strict";
  const P = window.SKLProc; const { esc } = P;

  P.segCerimonial = () => P.segmentoDe?.(P.estado.escritorio) === "eventos" && P.funcao("cerimonial");

  const TIPOS = { casamento: "Casamento", quinze_anos: "15 anos", aniversario: "Aniversário", infantil: "Festa infantil",
    corporativo: "Corporativo", formatura: "Formatura", cha: "Chá (bebê, revelação, panela)", batizado: "Batizado", outro: "Outro" };
  const STATUS = { consulta: "Consulta", proposta: "Proposta", aguardando_contrato: "Aguardando contrato", confirmado: "Confirmado",
    planejamento: "Em planejamento", pronto: "Pronto", em_execucao: "Em execução", concluido: "Concluído", cancelado: "Cancelado", arquivado: "Arquivado" };
  const PACOTES = { assessoria_completa: "Assessoria completa", assessoria_parcial: "Assessoria parcial", cerimonial_dia: "Cerimonial do dia",
    decoracao: "Decoração", locacao: "Locação", avulso: "Serviço avulso", outro: "Outro" };
  const CATEGORIAS = { planejamento: "Planejamento", fornecedores: "Fornecedores", convidados: "Convidados", cerimonia: "Cerimônia e roteiro",
    logistica: "Logística", financeiro: "Financeiro", cliente: "Com o cliente", execucao: "Dia do evento", pos_evento: "Pós-evento" };
  const PRIORIDADE = { baixa: "Baixa", normal: "Normal", alta: "Alta", urgente: "Urgente" };
  const TIPO_LOCAL = { cerimonia: "Cerimônia", recepcao: "Recepção / festa", montagem: "Montagem", outro: "Outro" };
  const FORA = new Set([ "cancelado", "arquivado" ]);
  Object.assign(P.R, { tipoEvento: TIPOS, statusEvento: STATUS, pacoteEvento: PACOTES, categoriaTarefa: CATEGORIAS });

  // linha "Local · data" do cabeçalho da ficha (processos.js): vem da ficha do evento quando ela existe
  P.linhaLocalEvento = (p) => {
    const ev = P.segCerimonial() && P.eventoDe(p.id); if (!ev) return "";
    const locs = (ev.locais || []).map((l) => l.nome).filter(Boolean).join(" · ");
    return `<div><span>Local · data</span>${esc(locs || "—")} · ${esc(P.dataBR(ev.data_evento) || "sem data")}${ev.hora_inicio ? " às " + esc(hora(ev.hora_inicio)) : ""}</div>`;
  };
  P.eventoDe = (projetoId) => (P.dados.eventos || []).find((e) => e.projeto_id === projetoId) || null;
  const tarefasDe = (projetoId) => (P.dados.pendencias || []).filter((x) => x.projeto_id === projetoId);
  const hora = (h) => (h ? String(h).slice(0, 5) : "");
  const rotuloD = (d) => (d == null ? "data fixa" : d < 0 ? `D-${-d}` : d === 0 ? "Dia D" : `D+${d}`);
  const semana = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long" });
  P.contagemEvento = (iso) => {
    if (!iso) return { txt: "sem data", cls: "" };
    const d = P.diasAte(iso);
    if (d === 0) return { txt: "é hoje", cls: "hoje" };
    if (d > 0) return { txt: d === 1 ? "é amanhã" : `faltam ${d} dias`, cls: d <= 7 ? "perto" : "" };
    return { txt: d === -1 ? "foi ontem" : `foi há ${-d} dias`, cls: "passou" };
  };
  // progresso = concluídas ÷ aplicáveis (as canceladas não contam)
  P.progressoEvento = (projetoId) => {
    const t = tarefasDe(projetoId).filter((x) => x.situacao !== "cancelada");
    const feitas = t.filter((x) => x.situacao === "resolvida").length;
    const atrasadas = t.filter((x) => x.situacao === "aberta" && x.prazo && x.prazo < P.hojeISO()).length;
    return { total: t.length, feitas, atrasadas, pct: t.length ? Math.round((feitas / t.length) * 100) : 0 };
  };
  const barra = (pr) => `<div class="ev-prog"><div class="barra-prog"><span data-largura="${pr.pct}"></span></div>
    <small>${pr.total ? `${pr.feitas} de ${pr.total} tarefas (${pr.pct}%)` : "sem checklist"}${pr.atrasadas ? ` · <b class="txt-alerta">${pr.atrasadas} atrasada${pr.atrasadas > 1 ? "s" : ""}</b>` : ""}</small></div>`;

  // a página não aceita estilo escrito no HTML (CSP): a largura vai por data-largura e é aplicada aqui
  const larguras = (raiz) => raiz.querySelectorAll("[data-largura]").forEach((x) => { x.style.width = x.dataset.largura + "%"; x.removeAttribute("data-largura"); });

  // conflitos: outros eventos no mesmo dia; gente da equipe (ou o responsável) em dois eventos no mesmo dia
  P.conflitosEvento = (ev, data = ev?.data_evento) => {
    if (!data) return { mesmoDia: [], equipe: [] };
    const outros = (P.dados.eventos || []).filter((o) => o.id !== ev.id && o.data_evento === data && !FORA.has(o.status));
    const pessoas = (e) => { const p = P.porId("projetos", e.projeto_id); return new Set([ ...(e.equipe || []), p?.responsavel_id ].filter(Boolean)); };
    const minhas = pessoas(ev); const equipe = [];
    for (const o of outros) for (const u of pessoas(o)) if (minhas.has(u)) equipe.push({ usuario: u, evento: o });
    return { mesmoDia: outros, equipe };
  };
  const tituloEv = (e) => P.porId("projetos", e.projeto_id)?.titulo || "Evento";

  // ======================= ABA "EVENTO" NA FICHA =======================
  P.abasFichaExtra = (p) => (P.segCerimonial() ? [ [ "evento", "🎉 Evento", abaEvento ] ] : []);

  function abaEvento(corpo, p) {
    const ev = P.eventoDe(p.id); const pode = P.pode("editar_processos");
    if (!ev) {
      corpo.innerHTML = `<div class="cartao"><h3>Ficha do evento</h3>
        <p class="ajuda">Este ${esc("evento")} ainda não tem data, horários, locais e equipe. Preencha para ter a contagem regressiva, o checklist e os avisos de conflito.</p>
        ${pode ? `<button type="button" class="botao-principal" data-ev="criar">Preencher dados do evento</button>` : ""}</div>`;
      corpo.onclick = (e) => { if (e.target.closest("[data-ev=criar]")) editarFicha(p, null); };
      return;
    }
    const ct = P.contagemEvento(ev.data_evento); const pr = P.progressoEvento(p.id); const cf = P.conflitosEvento(ev);
    const local = (l, i) => `<li><div><strong>${esc(l.nome || "Local")}</strong> ${P.selo(TIPO_LOCAL[l.tipo] || "Local")}
        ${l.endereco ? `<div class="sub">${esc(l.endereco)} · <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.endereco)}" target="_blank" rel="noopener">mapa</a></div>` : ""}
        ${l.data || l.hora ? `<div class="sub">${esc(P.dataBR(l.data) || "")} ${esc(l.hora || "")}</div>` : ""}</div>
        ${pode ? `<span class="ev-mini"><button type="button" class="link-botao" data-ev="local" data-i="${i}">editar</button></span>` : ""}</li>`;
    const pessoa = (c, i) => { const cel = String(c.celular || "").replace(/\D/g, "");
      return `<li><div><strong>${esc(c.nome || "—")}</strong>${c.papel ? ` · ${esc(c.papel)}` : ""}
        <div class="sub">${c.celular ? `${esc(c.celular)} · <a href="https://wa.me/${cel.length <= 11 ? "55" : ""}${cel}" target="_blank" rel="noopener">WhatsApp</a>` : ""}${c.email ? ` · ${esc(c.email)}` : ""}</div></div>
        ${pode ? `<span class="ev-mini"><button type="button" class="link-botao" data-ev="contratante" data-i="${i}">editar</button></span>` : ""}</li>`; };
    corpo.innerHTML = `
      <div class="ev-grade">
        <div class="cartao ev-resumo">
          <div class="ev-data ${ct.cls}"><span>${esc(ev.data_evento ? semana(ev.data_evento) : "")}</span>
            <strong>${esc(P.dataBR(ev.data_evento) || "Sem data")}</strong>
            <em>${esc(ct.txt)}</em>${ev.hora_inicio ? `<small>${esc(hora(ev.hora_inicio))}${ev.hora_fim ? " às " + esc(hora(ev.hora_fim)) : ""}</small>` : ""}</div>
          <div class="ev-info">
            <div>${P.selo(TIPOS[ev.tipo_evento] || ev.tipo_evento, "ev-tipo")} ${P.selo(STATUS[ev.status] || ev.status, "ev-st-" + ev.status)}
              ${ev.pacote ? P.selo(PACOTES[ev.pacote] || ev.pacote) : ""}</div>
            ${ev.homenageados ? `<div class="ev-homenageados">${esc(ev.homenageados)}</div>` : ""}
            <div class="sub">Convidados previstos: <strong>${esc(ev.convidados_previstos ?? "—")}</strong>${ev.capacidade ? ` · capacidade ${esc(ev.capacidade)}` : ""}
              ${ev.estilo ? ` · estilo: ${esc(ev.estilo)}` : ""}</div>
            <div class="sub">Responsável: <strong>${esc(P.nomeUsuario(p.responsavel_id) || "—")}</strong>${(ev.equipe || []).length ? ` · equipe: ${esc(ev.equipe.map(P.nomeUsuario).join(", "))}` : ""}</div>
            ${barra(pr)}
          </div>
          ${pode ? `<div class="acoes"><button type="button" class="botao" data-ev="editar">Editar ficha</button>
            <button type="button" class="botao" data-ev="data">📅 Mudar data</button>
            <label class="sub ev-status">Situação <select data-ev="status">${Object.entries(STATUS).map(([ k, t ]) => `<option value="${k}" ${k === ev.status ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label></div>` : ""}
        </div>
        ${cf.mesmoDia.length || cf.equipe.length ? `<div class="cartao ev-alerta"><h3>⚠ Atenção para a data</h3><ul>
          ${cf.mesmoDia.map((o) => `<li>Outro evento no mesmo dia: <a href="#" data-proc="${o.projeto_id}">${esc(tituloEv(o))}</a> (${esc(STATUS[o.status] || o.status)})</li>`).join("")}
          ${cf.equipe.map((x) => `<li><strong>${esc(P.nomeUsuario(x.usuario))}</strong> também está em <a href="#" data-proc="${x.evento.projeto_id}">${esc(tituloEv(x.evento))}</a></li>`).join("")}
          </ul><p class="ajuda">Não bloqueia: confira se a equipe e as peças dão conta dos dois.</p></div>` : ""}
        <div class="cartao"><h3>Locais ${pode ? `<button type="button" class="link-botao ev-add" data-ev="local">+ adicionar</button>` : ""}</h3>
          ${(ev.locais || []).length ? `<ul class="lista-itens">${ev.locais.map(local).join("")}</ul>` : P.vazio("Nenhum local informado.")}</div>
        <div class="cartao"><h3>Contratantes e contatos ${pode ? `<button type="button" class="link-botao ev-add" data-ev="contratante">+ adicionar</button>` : ""}</h3>
          ${(ev.contratantes || []).length ? `<ul class="lista-itens">${ev.contratantes.map(pessoa).join("")}</ul>` : P.vazio("Use para o casal, os pais da debutante ou o contato da empresa.")}</div>
        ${ev.observacoes || ev.observacoes_equipe ? `<div class="cartao">${ev.observacoes ? `<h3>Observações</h3><p class="pre">${esc(ev.observacoes)}</p>` : ""}
          ${ev.observacoes_equipe ? `<h3>Só para a equipe</h3><p class="pre">${esc(ev.observacoes_equipe)}</p>` : ""}</div>` : ""}
      </div>
      <div class="cartao" id="evChecklist"></div>`;
    desenharChecklist(corpo.querySelector("#evChecklist"), p, ev);
    larguras(corpo);
    corpo.onclick = async (e) => {
      const pr2 = e.target.closest("[data-proc]"); if (pr2) { e.preventDefault(); P.abrirProjeto(pr2.dataset.proc, "evento"); return; }
      const b = e.target.closest("[data-ev]"); if (!b || b.tagName === "SELECT") return;
      try {
        if (b.dataset.ev === "editar") await editarFicha(p, ev);
        else if (b.dataset.ev === "data") await mudarData(p, ev);
        else if (b.dataset.ev === "local") await editarItemLista(ev, "locais", b.dataset.i);
        else if (b.dataset.ev === "contratante") await editarItemLista(ev, "contratantes", b.dataset.i);
      } catch (err) { P.toast(P.msgErro(err)); }
    };
    corpo.onchange = async (e) => {
      const s = e.target.closest("select[data-ev=status]"); if (!s) return;
      try { await mudarStatus(p, ev, s.value); } catch (err) { P.toast(P.msgErro(err)); s.value = ev.status; }
    };
  }

  // Uma regra só para criar e para mudar a situação: quem acerta o projeto é o banco, na mesma gravação do evento
  // (_proc_evento_sincroniza): concluído/cancelado encerram, arquivado pausa, reabrir reativa. Aqui só relê os dois.
  const SEM_DATA_OK = new Set([ "consulta", "proposta", "aguardando_contrato", "cancelado", "arquivado" ]);
  const conferirData = (st, data) => { if (!data && !SEM_DATA_OK.has(st)) throw new Error(`Para deixar o evento como “${STATUS[st]}”, informe a data. Sem data, use Consulta, Proposta ou Aguardando contrato.`); };
  async function salvarEvento(dados, dataAtual) {
    if (dados.status) conferirData(dados.status, dados.data_evento === undefined ? dataAtual : dados.data_evento);
    const r = await P.salvar("eventos", dados); await P.carregar([ "projetos" ]); return r;
  }
  async function mudarStatus(p, ev, st) {
    await salvarEvento({ id: ev.id, version: ev.version, status: st }, ev.data_evento);
    P.toast("Situação do evento: " + STATUS[st] + ".");
    P.redesenhar();
  }

  const camposFicha = (novo) => [
    { id: "tipo_evento", rotulo: "Tipo de evento", tipo: "select", opcoes: P.opcoes(TIPOS), vazio: false },
    { id: "status", rotulo: "Situação", tipo: "select", opcoes: P.opcoes(STATUS), vazio: false },
    ...(novo ? [ { id: "data_evento", rotulo: "Data do evento", tipo: "date" } ] : []),
    { id: "hora_inicio", rotulo: "Começa às", tipo: "time" },
    { id: "hora_fim", rotulo: "Termina às", tipo: "time" },
    { id: "homenageados", rotulo: "Homenageados", placeholder: "Ex.: Júlia & Rafael · Ana Clara (15 anos)", largura: "inteira" },
    { id: "convidados_previstos", rotulo: "Convidados previstos", tipo: "number", passo: "1" },
    { id: "capacidade", rotulo: "Capacidade do local", tipo: "number", passo: "1" },
    { id: "pacote", rotulo: "Pacote contratado", tipo: "select", opcoes: P.opcoes(PACOTES) },
    { id: "estilo", rotulo: "Estilo / tema / cores" },
    { id: "equipe", rotulo: "Equipe do evento", tipo: "checks", opcoes: P.opEquipe },
    { id: "observacoes", rotulo: "Observações", tipo: "textarea" },
    { id: "observacoes_equipe", rotulo: "Observações só para a equipe", tipo: "textarea", ajuda: "Não aparece para o cliente." },
  ];
  const limpar = (v) => { for (const k of [ "hora_inicio", "hora_fim" ]) if (v[k] === "") v[k] = null; return v; };
  async function editarFicha(p, ev) {
    const valores = ev ? { ...ev, hora_inicio: hora(ev.hora_inicio), hora_fim: hora(ev.hora_fim) } : {
      status: "confirmado", tipo_evento: adivinharTipo(p.titulo), equipe: [],
      data_evento: (P.dados.orcamentos || []).find((o) => o.projeto_id === p.id)?.data_inicio || "",
      convidados_previstos: (P.dados.orcamentos || []).find((o) => o.projeto_id === p.id)?.convidados ?? "" };
    const r = await P.form({
      titulo: ev ? "Ficha do evento" : "Preencher dados do evento", subtitulo: ev ? "Para mudar a data use “Mudar data”: o checklist é recalculado." : "",
      campos: camposFicha(!ev), valores,
      aoSalvar: async (v) => salvarEvento(limpar({ ...v, projeto_id: p.id, ...(ev ? { id: ev.id, version: ev.version } : {}) }), ev?.data_evento),
    });
    if (r && !ev && r.id) { await P.carregar([ "eventos" ]); await oferecerModelo(r); }
    if (r) P.redesenhar();
  }
  function adivinharTipo(t) {
    const s = String(t || "").toLowerCase();
    if (/casamento|bodas/.test(s)) return "casamento"; if (/15 anos|quinze|debutante/.test(s)) return "quinze_anos";
    if (/formatura/.test(s)) return "formatura"; if (/corporativ|confraterniza|empresa/.test(s)) return "corporativo";
    if (/chá|cha /.test(s)) return "cha"; if (/batizado/.test(s)) return "batizado"; if (/anivers|\d+ anos? d/.test(s)) return "aniversario";
    return "outro";
  }

  async function editarItemLista(ev, campo, idx) {
    const lista = (ev[campo] || []).slice(); const i = idx == null || idx === "" ? -1 : Number(idx); const atual = i >= 0 ? lista[i] : {};
    const campos = campo === "locais"
      ? [ { id: "nome", rotulo: "Nome do local", obrig: true, largura: "inteira" }, { id: "tipo", rotulo: "Usado para", tipo: "select", opcoes: P.opcoes(TIPO_LOCAL), vazio: false },
          { id: "endereco", rotulo: "Endereço", largura: "inteira" }, { id: "data", rotulo: "Data (se diferente)", tipo: "date" }, { id: "hora", rotulo: "Horário", tipo: "time" } ]
      : [ { id: "nome", rotulo: "Nome", obrig: true, largura: "inteira" }, { id: "papel", rotulo: "Papel", placeholder: "Noiva, noivo, mãe da debutante, RH…" },
          { id: "celular", rotulo: "Celular", tipo: "tel" }, { id: "email", rotulo: "E-mail", tipo: "email" } ];
    const r = await P.form({
      titulo: campo === "locais" ? (i >= 0 ? "Editar local" : "Novo local") : (i >= 0 ? "Editar contratante" : "Nova pessoa de contato"),
      campos, valores: { tipo: "recepcao", ...atual },
      aoExcluir: i >= 0 ? async () => { lista.splice(i, 1); await P.salvar("eventos", { id: ev.id, version: ev.version, [campo]: lista }); } : null,
      excluirTexto: "Tirar da lista",
      aoSalvar: async (v) => {
        const item = Object.fromEntries(Object.entries(v).filter(([ , x ]) => x != null && x !== ""));
        if (i >= 0) lista[i] = item; else lista.push(item);
        return P.salvar("eventos", { id: ev.id, version: ev.version, [campo]: lista });
      },
    });
    if (r) P.redesenhar();
  }

  // ---------- mudar a data: prévia do que muda, depois confirma ----------
  async function mudarData(p, ev) {
    const v = await P.form({ titulo: "Mudar a data do evento", subtitulo: "Antes de gravar você vê o que vai mudar.", salvarTexto: "Ver o que muda",
      campos: [ { id: "data", rotulo: "Nova data", tipo: "date", obrig: true } ], valores: { data: ev.data_evento || "" } });
    if (!v?.data) return;
    const { data: pv, error } = await P.sb.rpc("proc_evento_reagendar", { p_evento: ev.id, p_data: v.data, p_confirmar: false });
    if (error) throw new Error(P.msgErro(error));
    const ok = await confirmarReagendar(p, ev, pv);
    if (!ok) return;
    const { error: e2 } = await P.sb.rpc("proc_evento_reagendar", { p_evento: ev.id, p_data: v.data, p_confirmar: true });
    if (e2) throw new Error(P.msgErro(e2));
    await P.carregar([ "eventos", "pendencias", "compromissos", "orcamentos" ]);
    P.toast(`Evento passado para ${P.dataBR(v.data)}.`);
    P.redesenhar();
  }
  // peças de aluguel do orçamento que faltariam na data nova (mesma conta da tela de Preços)
  function pecasEmFalta(p, data) {
    const o = (P.dados.orcamentos || []).find((x) => x.projeto_id === p.id); if (!o?.calculo || !P.Calc?.ocupacao) return [];
    const fim = o.data_fim && o.data_inicio ? addDias(data, P.diasEntre(o.data_inicio, o.data_fim)) : data;
    const falta = [];
    for (const l of o.calculo.linhas || []) for (const c of l.componentes || []) {
      if (c.tipo !== "aluguel") continue;
      const it = P.porId("catalogo", c.item_id); if (!it) continue;
      const oc = P.Calc.ocupacao(c.item_id, data, fim, o.id); const livre = Number(it.estoque || 0) - oc.reservado;
      if (Number(c.qtd) > livre) falta.push(`${it.nome}: precisa de ${c.qtd}, livre${livre === 1 ? "" : "s"} ${Math.max(0, livre)}`);
    }
    return falta;
  }
  P.diasEntre = window.SKLRegras.diasEntre;
  const addDias = P.somarDias;

  function confirmarReagendar(p, ev, pv) {
    return new Promise((resolve) => {
      const d = document.createElement("dialog"); d.className = "form-dialog";
      const falta = pecasEmFalta(p, pv.data_nova);
      const lista = (arr, fn, max = 8) => arr.length ? `<ul class="ev-prev">${arr.slice(0, max).map(fn).join("")}${arr.length > max ? `<li class="sub">… e mais ${arr.length - max}</li>` : ""}</ul>` : "";
      d.innerHTML = `<form method="dialog" class="form-corpo"><header><h2>Mudar de ${esc(P.dataBR(pv.data_antiga) || "sem data")} para ${esc(P.dataBR(pv.data_nova))}</h2></header>
        <div class="ev-previa">
          <p><strong>${pv.tarefas.length}</strong> tarefa${pv.tarefas.length === 1 ? "" : "s"} em aberto do checklist ganham prazo novo (as concluídas e as de data fixa não mudam).</p>
          ${lista(pv.tarefas, (t) => `<li>${esc(t.descricao)}: ${esc(P.dataBR(t.prazo_antigo) || "—")} → <strong>${esc(P.dataBR(t.prazo_novo))}</strong></li>`)}
          ${pv.compromissos.length ? `<p><strong>${pv.compromissos.length}</strong> compromisso${pv.compromissos.length === 1 ? "" : "s"} agendado${pv.compromissos.length === 1 ? "" : "s"} andam ${pv.dias > 0 ? "+" : ""}${pv.dias} dia${Math.abs(pv.dias) === 1 ? "" : "s"}.</p>` : ""}
          ${pv.dias && (P.dados.orcamentos || []).some((o) => o.projeto_id === p.id && o.data_inicio) ? `<p>A reserva das peças do orçamento passa para a data nova.</p>` : ""}
          ${pv.conflitos.length ? `<p class="txt-alerta">⚠ Já existe evento nessa data: ${pv.conflitos.map((c) => esc(c.titulo)).join(", ")}.</p>` : ""}
          ${falta.length ? `<p class="txt-alerta">⚠ Peças que faltam na data nova:</p>${lista(falta, (t) => `<li>${esc(t)}</li>`)}` : ""}
        </div>
        <footer><span class="espaco"></span><button type="button" class="botao" data-f="nao">Cancelar</button>
          <button type="submit" class="botao-principal">Confirmar a data nova</button></footer></form>`;
      document.body.appendChild(d);
      const fechar = (r) => { d.close(); d.remove(); resolve(r); };
      d.addEventListener("cancel", (e) => { e.preventDefault(); fechar(false); });
      d.querySelector("[data-f=nao]").onclick = () => fechar(false);
      d.querySelector("form").onsubmit = (e) => { e.preventDefault(); fechar(true); };
      d.showModal();
    });
  }

  // ---------- checklist ----------
  const FASES = [
    [ "seis", "6 meses ou mais antes", (d) => d <= -180 ], [ "tres", "De 3 a 6 meses antes", (d) => d > -180 && d <= -90 ],
    [ "um", "De 1 a 3 meses antes", (d) => d > -90 && d <= -30 ], [ "semanas", "Últimas semanas", (d) => d > -30 && d < -7 ],
    [ "semana", "Semana do evento", (d) => d >= -7 && d < 0 ], [ "dia", "Dia do evento", (d) => d === 0 ], [ "depois", "Depois do evento", (d) => d > 0 ],
  ];
  const filtroCk = { mostrar: "todas", categoria: "" };
  function desenharChecklist(el, p, ev) {
    const pode = P.pode("editar_processos"); const hoje = P.hojeISO();
    let ts = tarefasDe(p.id);
    if (filtroCk.mostrar === "abertas") ts = ts.filter((x) => x.situacao === "aberta");
    if (filtroCk.mostrar === "atrasadas") ts = ts.filter((x) => x.situacao === "aberta" && x.prazo && x.prazo < hoje);
    if (filtroCk.categoria) ts = ts.filter((x) => (x.categoria || "") === filtroCk.categoria);
    const ordena = (a, b) => (a.dias_evento ?? 9999) - (b.dias_evento ?? 9999) || (a.prazo || "").localeCompare(b.prazo || "");
    const grupos = FASES.map(([ k, t, f ]) => [ k, t, ts.filter((x) => x.dias_evento != null && f(x.dias_evento)).sort(ordena) ])
      .concat([ [ "fixa", "Com data fixa", ts.filter((x) => x.dias_evento == null).sort(ordena) ] ]).filter(([ , , l ]) => l.length);
    const item = (x) => {
      const atras = x.situacao === "aberta" && x.prazo && x.prazo < hoje; const feita = x.situacao === "resolvida";
      return `<li class="ev-tarefa ${feita ? "feita" : ""} ${x.situacao === "cancelada" ? "cancelada" : ""}">
        <label class="check"><input type="checkbox" data-ck="${x.id}" ${feita ? "checked" : ""} ${pode && x.situacao !== "cancelada" ? "" : "disabled"}></label>
        <div><div class="titulo">${esc(x.descricao)}</div>
          <div class="sub">${P.selo(rotuloD(x.dias_evento), "ev-d")}${x.categoria ? " " + P.selo(CATEGORIAS[x.categoria] || x.categoria) : ""}
            ${x.prioridade === "alta" || x.prioridade === "urgente" ? " " + P.selo(PRIORIDADE[x.prioridade], "ev-pri-" + x.prioridade) : ""}
            ${x.quem_age && x.quem_age !== "escritorio" ? ` · quem faz: ${esc(P.quemAgeTexto ? P.quemAgeTexto(x) : x.quem_age)}` : ""}
            ${x.acompanha_id ? ` · ${esc(P.nomeUsuario(x.acompanha_id))}` : ""}</div></div>
        <div class="quando ${atras ? "atrasado" : ""}">${feita ? `feita ${esc(P.dataBR(x.resolvida_em))}` : x.situacao === "cancelada" ? "cancelada" : x.prazo ? esc(P.dataBR(x.prazo)) : "sem prazo"}
          ${pode ? `<br><button type="button" class="link-botao" data-tarefa="${x.id}">editar</button>` : ""}</div></li>`;
    };
    const pr = P.progressoEvento(p.id);
    el.innerHTML = `<h3>Checklist do evento ${pr.total ? `<span class="contador">${pr.feitas}/${pr.total}</span>` : ""}</h3>
      ${barra(pr)}
      <div class="barra-filtros">
        <select data-ckf="mostrar"><option value="todas">Todas</option><option value="abertas" ${filtroCk.mostrar === "abertas" ? "selected" : ""}>Em aberto</option>
          <option value="atrasadas" ${filtroCk.mostrar === "atrasadas" ? "selected" : ""}>Atrasadas</option></select>
        <select data-ckf="categoria"><option value="">Todas as categorias</option>${Object.entries(CATEGORIAS).map(([ k, t ]) => `<option value="${k}" ${filtroCk.categoria === k ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
        <span class="espaco"></span>
        ${pode ? `<button type="button" class="botao" data-ckb="modelo">Aplicar modelo</button><button type="button" class="botao-principal" data-ckb="nova">+ Tarefa</button>` : ""}
      </div>
      ${grupos.length ? grupos.map(([ k, t, l ]) => `<h4 class="ev-fase">${esc(t)}</h4><ul class="lista-itens ev-lista">${l.map(item).join("")}</ul>`).join("")
        : P.vazio(tarefasDe(p.id).length ? "Nenhuma tarefa neste filtro." : "Sem checklist ainda: aplique um modelo (casamento, 15 anos…) ou crie as tarefas.")}`;
    larguras(el);
    el.onchange = async (e) => {
      const f = e.target.closest("[data-ckf]"); if (f) { filtroCk[f.dataset.ckf] = f.value; desenharChecklist(el, p, ev); return; }
      const c = e.target.closest("[data-ck]"); if (!c) return;
      const x = P.porId("pendencias", c.dataset.ck); if (!x) return;
      try {
        await P.salvar("pendencias", c.checked
          ? { id: x.id, version: x.version, situacao: "resolvida", resolvida_em: P.hojeISO(), resolvida_por: P.estado.usuario.id }
          : { id: x.id, version: x.version, situacao: "aberta", resolvida_em: null, resolvida_por: null });
        desenharChecklist(el, p, ev);
        const prg = document.querySelector(".ev-resumo .ev-prog"); if (prg) { prg.outerHTML = barra(P.progressoEvento(p.id)); larguras(document.querySelector(".ev-resumo")); }
      } catch (err) { P.toast(P.msgErro(err)); c.checked = !c.checked; }
    };
    el.onclick = async (e) => {
      const b = e.target.closest("[data-ckb],[data-tarefa]"); if (!b) return;
      e.stopPropagation();
      try {
        if (b.dataset.ckb === "modelo") await oferecerModelo(ev, true);
        else if (b.dataset.ckb === "nova") await editarTarefa(p, ev, null);
        else if (b.dataset.tarefa) await editarTarefa(p, ev, P.porId("pendencias", b.dataset.tarefa));
        P.redesenhar();
      } catch (err) { P.toast(P.msgErro(err)); }
    };
  }

  async function oferecerModelo(ev, pedido) {
    let modelos = (P.dados.evento_modelos || []).filter((m) => m.ativo);
    if (!modelos.length) {
      if (!P.pode("configurar")) { if (pedido) P.toast("Nenhum modelo de checklist cadastrado. Peça ao administrador (Configurações → Checklists)."); return; }
      if (!confirm("Ainda não há modelos de checklist. Criar os modelos padrão (casamento, 15 anos, aniversário e corporativo)?")) return;
      const { error } = await P.sb.rpc("proc_evento_modelos_padrao", { p_escritorio: P.estado.escritorio.id });
      if (error) throw new Error(P.msgErro(error));
      await P.carregar([ "evento_modelos" ]); modelos = (P.dados.evento_modelos || []).filter((m) => m.ativo);
    }
    const doTipo = modelos.find((m) => m.tipo_evento === ev.tipo_evento);
    if (!pedido && !doTipo) return;
    const r = await P.form({ titulo: "Aplicar modelo de checklist",
      subtitulo: ev.data_evento ? `Os prazos saem da data do evento (${P.dataBR(ev.data_evento)}). Tarefas iguais não são repetidas.` : "O evento ainda não tem data: as tarefas entram sem prazo até você definir a data.",
      campos: [ { id: "modelo", rotulo: "Modelo", tipo: "select", obrig: true, vazio: false,
        opcoes: modelos.map((m) => [ m.id, `${m.nome} (${(m.tarefas || []).length} tarefas)` ]) } ],
      valores: { modelo: doTipo?.id || modelos[0].id }, salvarTexto: "Aplicar",
      aoSalvar: async (v) => {
        const { data, error } = await P.sb.rpc("proc_evento_aplicar_checklist", { p_evento: ev.id, p_modelo: v.modelo });
        if (error) throw new Error(P.msgErro(error));
        return data;
      } });
    if (r) { await P.carregar([ "pendencias" ]); P.toast(`${r.criadas} tarefa${r.criadas === 1 ? "" : "s"} criada${r.criadas === 1 ? "" : "s"}${r.ja_existiam ? ` (${r.ja_existiam} já existiam)` : ""}.`); }
  }

  async function editarTarefa(p, ev, x) {
    const rel = x ? x.dias_evento != null : true;
    const r = await P.form({ titulo: x ? "Editar tarefa" : "Nova tarefa do evento",
      subtitulo: ev.data_evento ? `Evento em ${P.dataBR(ev.data_evento)}. Prazo relativo acompanha a data se o evento mudar de dia.` : "",
      campos: [
        { id: "descricao", rotulo: "Tarefa", obrig: true, largura: "inteira" },
        { id: "categoria", rotulo: "Categoria", tipo: "select", opcoes: P.opcoes(CATEGORIAS) },
        { id: "prioridade", rotulo: "Prioridade", tipo: "select", opcoes: P.opcoes(PRIORIDADE), vazio: false },
        { id: "modo", rotulo: "Prazo", tipo: "select", vazio: false, opcoes: [ [ "rel", "Dias antes/depois do evento" ], [ "fixo", "Data fixa" ] ] },
        { id: "dias", rotulo: "Dias em relação ao evento", tipo: "number", passo: "1", ajuda: "Negativo = antes (−30 = 30 dias antes); 0 = no dia; positivo = depois." },
        { id: "prazo", rotulo: "Data fixa", tipo: "date" },
        { id: "acompanha_id", rotulo: "Responsável", tipo: "select", opcoes: P.opEquipe },
        { id: "quem_age", rotulo: "Quem faz", tipo: "select", vazio: false, opcoes: P.opcoes(P.R.quemAge).filter(([ k ]) => [ "escritorio", "cliente", "fornecedor", "terceiro" ].includes(k)) },
        ...(x ? [ { id: "situacao", rotulo: "Situação", tipo: "select", vazio: false, opcoes: [ [ "aberta", "Em aberto" ], [ "resolvida", "Feita" ], [ "cancelada", "Não se aplica" ] ] } ] : []),
      ],
      valores: x ? { ...x, modo: rel ? "rel" : "fixo", dias: x.dias_evento ?? "", prioridade: x.prioridade || "normal" }
        : { modo: "rel", dias: -30, prioridade: "normal", quem_age: "escritorio", acompanha_id: p.responsavel_id },
      aoExcluir: x ? () => P.excluir("pendencias", x.id, [ "pendencias" ]) : null, excluirTexto: "Excluir tarefa",
      aoSalvar: async (v) => {
        const d = { descricao: v.descricao, categoria: v.categoria, prioridade: v.prioridade, acompanha_id: v.acompanha_id, quem_age: v.quem_age, projeto_id: p.id };
        if (v.modo === "rel") {
          if (v.dias == null || !Number.isInteger(v.dias)) throw new Error("Informe os dias em relação ao evento (ex.: −30).");
          d.dias_evento = v.dias; d.prazo = ev.data_evento ? addDias(ev.data_evento, v.dias) : null;
        } else { d.dias_evento = null; d.prazo = v.prazo; }
        d.conferir_em = d.prazo;
        if (x) { Object.assign(d, { id: x.id, version: x.version });
          if (v.situacao && v.situacao !== x.situacao) Object.assign(d, { situacao: v.situacao, resolvida_em: v.situacao === "aberta" ? null : P.hojeISO(), resolvida_por: v.situacao === "aberta" ? null : P.estado.usuario.id }); }
        return P.salvar("pendencias", d);
      } });
    return r;
  }

  // ======================= PAINEL DE EVENTOS =======================
  const filtroPn = { periodo: "proximos", tipo: "", status: "", resp: "", mes: "" };
  // a data já passou e o evento (ou o projeto dele) ainda não foi encerrado: some dos "próximos", então ganha aviso próprio
  const passouAberto = (e, p) => !!e.data_evento && e.data_evento < P.hojeISO() && !FORA.has(e.status) && (e.status !== "concluido" || p.situacao === "ativo");
  function render(el) {
    if (!P.segCerimonial()) { el.innerHTML = P.vazio("Painel disponível só para empresas de eventos."); return; }
    const hoje = P.hojeISO(); const em30 = addDias(hoje, 30);
    const todos = (P.dados.eventos || []).map((e) => ({ e, p: P.porId("projetos", e.projeto_id) })).filter((x) => x.p);
    let lista = todos.filter(({ e, p }) => (!filtroPn.tipo || e.tipo_evento === filtroPn.tipo) && (!filtroPn.status || e.status === filtroPn.status)
      && (!filtroPn.resp || p.responsavel_id === filtroPn.resp || (e.equipe || []).includes(filtroPn.resp)));
    if (filtroPn.periodo === "semdata") lista = lista.filter(({ e }) => !e.data_evento && !FORA.has(e.status));
    else if (filtroPn.periodo === "proximos") lista = lista.filter(({ e }) => e.data_evento && e.data_evento >= hoje).filter(({ e }) => !FORA.has(e.status));
    else if (filtroPn.periodo === "30") lista = lista.filter(({ e }) => e.data_evento && e.data_evento >= hoje && e.data_evento <= em30 && !FORA.has(e.status));
    else if (filtroPn.periodo === "abertos") lista = lista.filter(({ e, p }) => passouAberto(e, p));
    else if (filtroPn.periodo === "passados") lista = lista.filter(({ e }) => e.data_evento && e.data_evento < hoje);
    const semData = todos.filter(({ e }) => !e.data_evento && !FORA.has(e.status));
    const vencidos = todos.filter(({ e, p }) => passouAberto(e, p));
    lista.sort((a, b) => [ "passados", "abertos" ].includes(filtroPn.periodo) ? (b.e.data_evento || "").localeCompare(a.e.data_evento || "")
      : (a.e.data_evento || "9999").localeCompare(b.e.data_evento || "9999"));
    const futuros = todos.filter(({ e }) => e.data_evento && e.data_evento >= hoje && !FORA.has(e.status));
    const prox30 = futuros.filter(({ e }) => e.data_evento <= em30);
    const confirmados = futuros.filter(({ e }) => [ "confirmado", "planejamento", "pronto" ].includes(e.status));
    const idsFut = new Set(futuros.map(({ p }) => p.id));
    const atrasadas = (P.dados.pendencias || []).filter((x) => idsFut.has(x.projeto_id) && x.situacao === "aberta" && x.prazo && x.prazo < hoje);
    const semCk = futuros.filter(({ p }) => !tarefasDe(p.id).length);
    const fin = P.pode("ver_financeiro");
    const contratado = futuros.reduce((s, { p }) => s + Number(p.valor_contratado || 0), 0);
    const aReceber = (P.dados.recebiveis || []).filter((r) => idsFut.has(r.projeto_id) && r.situacao === "aberto").reduce((s, r) => s + Number(r.valor || 0), 0);
    const linha = ({ e, p }) => {
      const ct = P.contagemEvento(e.data_evento); const pr = P.progressoEvento(p.id); const cf = P.conflitosEvento(e);
      const loc = (e.locais || [])[0]?.nome || "";
      return `<li class="clicavel" data-proc="${p.id}"><div class="ev-linha-data ${ct.cls}"><strong>${esc(e.data_evento ? P.dataBR(e.data_evento).slice(0, 5) : "—")}</strong><small>${esc(ct.txt)}</small></div>
        <div><div class="titulo">${esc(p.titulo)}</div>
          <div class="sub">${P.selo(TIPOS[e.tipo_evento] || e.tipo_evento, "ev-tipo")} ${P.selo(STATUS[e.status] || e.status, "ev-st-" + e.status)}
            ${loc ? ` · ${esc(loc)}` : ""}${e.convidados_previstos ? ` · ${esc(e.convidados_previstos)} convidados` : ""} · ${esc(P.nomeUsuario(p.responsavel_id) || "sem responsável")}
            ${cf.mesmoDia.length || cf.equipe.length ? ` · <b class="txt-alerta">⚠ conflito de data</b>` : ""}</div>${barra(pr)}</div></li>`;
    };
    el.innerHTML = `
      <div class="barra-filtros">
        <select data-pn="periodo">${[ [ "proximos", "Próximos" ], [ "30", "Próximos 30 dias" ], [ "semdata", "Data a definir" ], [ "abertos", "Passados ainda em aberto" ], [ "passados", "Já realizados" ], [ "todos", "Todos" ] ]
          .map(([ k, t ]) => `<option value="${k}" ${filtroPn.periodo === k ? "selected" : ""}>${t}</option>`).join("")}</select>
        <select data-pn="tipo"><option value="">Todos os tipos</option>${Object.entries(TIPOS).map(([ k, t ]) => `<option value="${k}" ${filtroPn.tipo === k ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
        <select data-pn="status"><option value="">Todas as situações</option>${Object.entries(STATUS).map(([ k, t ]) => `<option value="${k}" ${filtroPn.status === k ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
        <select data-pn="resp"><option value="">Toda a equipe</option>${P.opEquipe().map(([ k, t ]) => `<option value="${k}" ${filtroPn.resp === k ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
        <span class="espaco"></span>
        ${P.pode("editar_processos") ? `<button type="button" class="botao-principal" data-pnb="novo">+ Novo evento</button>` : ""}
      </div>
      <div class="numeros">
        <button type="button" class="numero" data-pnir="30"><span>Eventos nos próximos 30 dias</span><strong>${prox30.length}</strong></button>
        <button type="button" class="numero" data-pnir="confirmados"><span>Confirmados a realizar</span><strong>${confirmados.length}</strong></button>
        <button type="button" class="numero ${atrasadas.length ? "alerta" : ""}" data-pnir="atrasadas"><span>Tarefas atrasadas</span><strong>${atrasadas.length}</strong></button>
        ${vencidos.length ? `<button type="button" class="numero alerta" data-pnir="abertos"><span>Já passaram e estão em aberto</span><strong>${vencidos.length}</strong></button>` : ""}
        ${semData.length ? `<button type="button" class="numero" data-pnir="semdata"><span>Com data a definir</span><strong>${semData.length}</strong></button>` : ""}
        <button type="button" class="numero ${semCk.length ? "alerta" : ""}" data-pnir="proximos"><span>Eventos sem checklist</span><strong>${semCk.length}</strong></button>
        ${fin ? `<button type="button" class="numero" data-pnir="proximos"><span>Contratado (a realizar)</span><strong>${esc(P.moeda(contratado))}</strong></button>
          <button type="button" class="numero" data-pnir="receber"><span>A receber desses eventos</span><strong>${esc(P.moeda(aReceber))}</strong></button>` : ""}
      </div>
      <div class="ev-painel">
        <div class="cartao"><h2>${{ passados: "Eventos realizados", abertos: "Passaram da data e ainda estão em aberto" }[filtroPn.periodo] || "Eventos"} <span class="contador">${lista.length}</span></h2>
          ${filtroPn.periodo === "abertos" ? `<p class="ajuda">Abra cada um e mude a situação para Concluído (ou Cancelado), ou corrija a data se ele foi remarcado.</p>` : ""}
          ${lista.length ? `<ul class="lista-itens ev-lista-eventos">${lista.map(linha).join("")}</ul>` : P.vazio("Nenhum evento neste filtro.")}</div>
        <div class="cartao" id="evCalendario"></div>
      </div>
      ${atrasadas.length ? `<div class="cartao" id="evAtrasadas"><h2>Tarefas atrasadas <span class="contador">${atrasadas.length}</span></h2><ul class="lista-itens">
        ${atrasadas.sort((a, b) => a.prazo.localeCompare(b.prazo)).slice(0, 40).map((x) => `<li class="clicavel" data-proc="${x.projeto_id}"><div><div class="titulo">${esc(x.descricao)}</div>
          <div class="sub">${esc(P.porId("projetos", x.projeto_id)?.titulo || "")} · ${esc(P.nomeUsuario(x.acompanha_id) || "sem responsável")}</div></div>
          <div class="quando atrasado">prazo ${esc(P.dataBR(x.prazo))}</div></li>`).join("")}</ul></div>` : ""}`;
    desenharCalendario(el.querySelector("#evCalendario"), todos);
    larguras(el);
    el.onchange = (e) => { const s = e.target.closest("[data-pn]"); if (s) { filtroPn[s.dataset.pn] = s.value; render(el); } };
    el.onclick = async (e) => {
      const n = e.target.closest("[data-pnir]");
      if (n) { const k = n.dataset.pnir;
        if (k === "atrasadas") { el.querySelector("#evAtrasadas")?.scrollIntoView({ behavior: "smooth" }); return; }
        if (k === "receber") { P.ir("financeiro"); return; }
        filtroPn.periodo = k === "confirmados" ? "proximos" : k; filtroPn.status = k === "confirmados" ? "confirmado" : ""; render(el); return; }
      const mes = e.target.closest("[data-mes]"); if (mes) { filtroPn.mes = mes.dataset.mes; desenharCalendario(el.querySelector("#evCalendario"), todos); return; }
      const pr = e.target.closest("[data-proc]"); if (pr) { P.abrirProjeto(pr.dataset.proc, "evento"); return; }
      if (e.target.closest("[data-pnb=novo]")) { try { await novoEvento(); } catch (err) { P.toast(P.msgErro(err)); } }
    };
  }

  function desenharCalendario(el, todos) {
    const base = filtroPn.mes || P.hojeISO().slice(0, 7);
    const [ a, m ] = base.split("-").map(Number);
    const primeiro = new Date(a, m - 1, 1); const dias = new Date(a, m, 0).getDate(); const vazio = primeiro.getDay();
    const mesAnt = new Date(a, m - 2, 1), mesProx = new Date(a, m, 1);
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const porDia = {};
    for (const { e, p } of todos) if (e.data_evento && e.data_evento.startsWith(base) && !FORA.has(e.status)) (porDia[e.data_evento] ||= []).push({ e, p });
    const hoje = P.hojeISO();
    let cel = ""; for (let i = 0; i < vazio; i++) cel += `<div class="ev-cal-dia vazio"></div>`;
    for (let d = 1; d <= dias; d++) {
      const k = `${base}-${String(d).padStart(2, "0")}`; const evs = porDia[k] || [];
      cel += `<div class="ev-cal-dia ${k === hoje ? "hoje" : ""} ${evs.length > 1 ? "varios" : ""}"><span>${d}</span>
        ${evs.slice(0, 3).map(({ e, p }) => `<button type="button" class="ev-cal-ev ev-st-${e.status}" data-proc="${p.id}" title="${esc(p.titulo)}">${esc(p.titulo)}</button>`).join("")}
        ${evs.length > 3 ? `<small>+${evs.length - 3}</small>` : ""}</div>`;
    }
    el.innerHTML = `<h2 class="ev-cal-cab"><button type="button" class="link-botao" data-mes="${iso(mesAnt)}">‹</button>
      ${esc((() => { const t = primeiro.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); return t.charAt(0).toUpperCase() + t.slice(1); })())}<button type="button" class="link-botao" data-mes="${iso(mesProx)}">›</button></h2>
      <div class="ev-cal">${[ "D", "S", "T", "Q", "Q", "S", "S" ].map((x) => `<div class="ev-cal-sem">${x}</div>`).join("")}${cel}</div>
      <p class="ajuda">Dia com mais de um evento fica marcado: confira equipe e peças.</p>`;
  }

  // único cadastro de evento novo: Painel, Eventos, Hoje, ficha do cliente e Preços caem todos aqui (P.novoProjeto)
  P.novoEvento = novoEvento;
  async function novoEvento(pre = {}) {
    const servicos = P.modelosDoRamo(); const fin = P.pode("ver_financeiro") !== false;
    const novoId = crypto.randomUUID(); // o mesmo em todas as tentativas desta janela: nunca cria dois eventos
    const modelos = (P.dados.evento_modelos || []).filter((m) => m.ativo);
    const r = await P.form({ titulo: "Novo evento", salvarTexto: "Criar evento",
      campos: [
        { id: "titulo", rotulo: "Nome do evento", obrig: true, largura: "inteira", placeholder: "Ex.: Casamento Júlia e Rafael" },
        { id: "cliente_id", rotulo: "Cliente (quem contrata)", tipo: "select", opcoes: () => [ [ "__nova", "+ Cadastrar cliente novo" ], ...P.opPessoas() ] },
        { id: "tipo_evento", rotulo: "Tipo de evento", tipo: "select", opcoes: P.opcoes(TIPOS), vazio: false },
        { id: "data_evento", rotulo: "Data do evento", tipo: "date" },
        { id: "hora_inicio", rotulo: "Começa às", tipo: "time" },
        { id: "convidados_previstos", rotulo: "Convidados previstos", tipo: "number", passo: "1" },
        { id: "local", rotulo: "Local", largura: "inteira" },
        { id: "status", rotulo: "Situação", tipo: "select", opcoes: P.opcoes(STATUS), vazio: false, ajuda: "Sem data ainda? Use Consulta, Proposta ou Aguardando contrato." },
        { id: "responsavel_id", rotulo: "Responsável", tipo: "select", opcoes: P.opEquipe },
        ...(modelos.length ? [ { id: "modelo", rotulo: "Checklist", tipo: "select", vazio: "Escolher depois", opcoes: modelos.map((m) => [ m.id, m.nome ]),
          ajuda: "As tarefas entram com prazo calculado pela data do evento." } ] : []),
        { tipo: "titulo", rotulo: "Contrato e organização (opcional)" },
        ...(servicos.length ? [ { id: "servico_modelo", rotulo: "Primeiro serviço (modelo de etapas)", tipo: "select", opcoes: servicos.map((m) => [ m.id, m.nome ]), vazio: "Nenhum por enquanto" } ] : []),
        ...(fin ? [ { id: "valor_contratado", rotulo: "Valor contratado (R$)", tipo: "number", passo: "0.01" } ] : []),
        { id: "contrato_em", rotulo: "Data do contrato", tipo: "date" },
        { id: "codigo", rotulo: "Código", ajuda: "Em branco = automático (ano-número)" },
        { id: "pasta", rotulo: "Pasta do evento", largura: "inteira", ajuda: `Só o nome da pasta dentro da pasta raiz (ex.: ${P.ex("pasta")}) ou o caminho completo.` },
        { id: "observacoes", rotulo: "Observações", tipo: "textarea" },
      ],
      valores: { tipo_evento: "casamento", status: "confirmado", responsavel_id: P.estado.usuario.id, contrato_em: P.hojeISO(), ...pre },
      aoSalvar: async (v) => {
        if (v.cliente_id === "__nova") { const c = await P.novaPessoa(); if (!c) throw new Error("Cadastre o cliente ou escolha outro."); v.cliente_id = c.id; }
        conferirData(v.status, v.data_evento); // antes de gravar qualquer coisa
        const dp = { id: novoId, escritorio_id: P.estado.escritorio.id, titulo: v.titulo, cliente_id: v.cliente_id, responsavel_id: v.responsavel_id, contrato_em: v.contrato_em, pasta: v.pasta, observacoes: v.observacoes };
        if (v.codigo) dp.codigo = v.codigo;
        if (fin) dp.valor_contratado = v.valor_contratado;
        // projeto, evento, checklist e primeiro serviço entram juntos (ou nenhum); repetir o envio devolve o mesmo evento
        const { data: proj, error } = await P.sb.rpc("proc_evento_criar", { p_projeto: dp, p_modelo: v.modelo || null,
          p_evento: limpar({ tipo_evento: v.tipo_evento, status: v.status, data_evento: v.data_evento, hora_inicio: v.hora_inicio, convidados_previstos: v.convidados_previstos, locais: v.local ? [ { nome: v.local, tipo: "recepcao" } ] : [] }),
          p_servico: v.servico_modelo ? { modelo_id: v.servico_modelo, responsavel_id: v.responsavel_id, situacao: "nao_iniciado" } : null });
        if (error) throw new Error(P.msgErro(error));
        await P.carregar([ "projetos", "eventos", "pendencias", "servicos", "servico_etapas" ]);
        return proj;
      } });
    if (r?.id) { P.toast(`Evento ${r.codigo || ""} criado.`); P.abrirProjeto(r.id, "evento"); }
  }

  P.pagina("eventos", { titulo: "Painel de eventos", render });

  // ---------- Configurações → modelos de checklist ----------
  P.renderConfigChecklists = (el) => {
    if (!P.segCerimonial()) { el.innerHTML = ""; return; }
    const ms = (P.dados.evento_modelos || []).slice().sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    const pode = P.pode("configurar");
    el.innerHTML = `<div class="cartao"><h3>Modelos de checklist e roteiro dos eventos</h3>
      <p class="ajuda">Cada modelo é a lista de tarefas de um tipo de evento, com o prazo em dias antes (−) ou depois (+) da data. Ao aplicar num evento, os prazos são calculados sozinhos.</p>
      ${ms.length ? `<ul class="lista-itens">${ms.map((m) => `<li><div><div class="titulo">${esc(m.nome)}</div><div class="sub">${esc(TIPOS[m.tipo_evento] || m.tipo_evento)} · ${(m.tarefas || []).length} tarefas · ${(m.roteiro || []).length} itens de roteiro${m.ativo ? "" : " · desativado"}</div></div>
        ${pode ? `<button type="button" class="link-botao" data-mck="${m.id}">editar</button>` : ""}</li>`).join("")}</ul>` : P.vazio("Nenhum modelo ainda.")}
      ${pode ? `<div class="acoes">${ms.length ? "" : `<button type="button" class="botao" data-mck="padrao">Criar modelos padrão</button>`}<button type="button" class="botao" data-mck="novo">+ Modelo</button></div>` : ""}</div>`;
    el.onclick = async (e) => {
      const b = e.target.closest("[data-mck]"); if (!b) return;
      try {
        if (b.dataset.mck === "padrao") { const { error } = await P.sb.rpc("proc_evento_modelos_padrao", { p_escritorio: P.estado.escritorio.id }); if (error) throw error; await P.carregar([ "evento_modelos" ]); }
        else await editarModelo(b.dataset.mck === "novo" ? null : P.porId("evento_modelos", b.dataset.mck));
        P.renderConfigChecklists(el);
      } catch (err) { P.toast(P.msgErro(err)); }
    };
  };
  // tarefas do modelo em texto: uma por linha, "-30 | Tarefa | categoria | prioridade"
  const paraTexto = (ts) => (ts || []).map((t) => [ t.dias ?? "", t.titulo, t.categoria || "", t.prioridade && t.prioridade !== "normal" ? t.prioridade : "", t.quem_age && t.quem_age !== "escritorio" ? t.quem_age : "" ]
    .join(" | ").replace(/( \| )+$/, "")).join("\n");
  function deTexto(txt) {
    return String(txt || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const [ d, titulo, categoria, prioridade, quem ] = l.split("|").map((x) => x.trim());
      const dias = /^[-−]?\d+$/.test(d) ? Number(d.replace("−", "-")) : null;
      const t = { titulo: dias == null && !titulo ? d : titulo, dias };
      if (categoria) t.categoria = categoria; if (prioridade) t.prioridade = prioridade; if (quem) t.quem_age = quem;
      return t;
    }).filter((t) => t.titulo);
  }
  async function editarModelo(m) {
    await P.form({ titulo: m ? "Editar modelo de checklist" : "Novo modelo de checklist",
      subtitulo: "Uma tarefa por linha: dias | tarefa | categoria | prioridade | quem faz. Ex.: -30 | Fechar a lista de confirmados | convidados | alta",
      campos: [ { id: "nome", rotulo: "Nome", obrig: true, largura: "inteira" },
        { id: "tipo_evento", rotulo: "Tipo de evento", tipo: "select", opcoes: P.opcoes(TIPOS), vazio: false },
        { id: "ativo", rotulo: "Ativo", tipo: "checkbox", texto: "Usar este modelo" },
        { id: "texto", rotulo: "Tarefas", tipo: "textarea", linhas: 16, ajuda: `Categorias: ${Object.keys(CATEGORIAS).join(", ")}. Prioridade: baixa, normal, alta, urgente. Quem faz: cliente, fornecedor, terceiro.` },
        ...(P.roteiroParaTexto ? [ { id: "roteiro", rotulo: "Roteiro do dia", tipo: "textarea", linhas: 12,
          ajuda: "Um item por linha: minutos | item | parte | duração | participantes | música. Minutos em relação ao início (−60 = uma hora antes). Partes: montagem, preparacao, cerimonia, recepcao, desmontagem, outro." } ] : []) ],
      valores: m ? { ...m, texto: paraTexto(m.tarefas), roteiro: P.roteiroParaTexto?.(m.roteiro) || "" } : { ativo: true, tipo_evento: "casamento", texto: "", roteiro: "" },
      aoExcluir: m ? () => P.excluir("evento_modelos", m.id, [ "evento_modelos" ]) : null,
      aoSalvar: async (v) => P.salvar("evento_modelos", { ...(m ? { id: m.id, version: m.version } : {}), nome: v.nome, tipo_evento: v.tipo_evento, ativo: v.ativo, tarefas: deTexto(v.texto), ...(P.roteiroDeTexto ? { roteiro: P.roteiroDeTexto(v.roteiro) } : {}) }) });
  }
})();
