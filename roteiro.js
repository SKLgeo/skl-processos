// SKL Eventos & Cerimonial — etapa 2: roteiro da cerimônia (separado do checklist), modo execução no dia e impressão por equipe.
(() => {
  const P = window.SKLProc; const { esc } = P;
  const GRUPOS = { montagem: "Montagem", preparacao: "Preparação", cerimonia: "Cerimônia", recepcao: "Recepção / festa", desmontagem: "Desmontagem", outro: "Outro" };
  const ST = { previsto: "Previsto", em_andamento: "Acontecendo", feito: "Feito", cancelado: "Cancelado" };
  P.R.grupoRoteiro = GRUPOS; P.R.statusRoteiro = ST;
  const hora = (h) => (h ? String(h).slice(0, 5) : "");
  const minDe = (h) => { if (!h) return null; const [ a, b ] = String(h).split(":").map(Number); return a * 60 + (b || 0); };
  const hhmm = (m) => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
  // mesma conta do banco (_proc_roteiro_ordem): minutos desde o início do evento; antes de -12 h conta como dia seguinte
  const ordemDe = (ev, h) => { const a = minDe(ev.hora_inicio), b = minDe(h); if (a == null || b == null) return 10000; let m = b - a; if (m < -720) m += 1440; return 10000 + m; };
  const itensDe = (ev) => (P.dados.evento_roteiro || []).filter((r) => r.evento_id === ev.id)
    .sort((a, b) => a.ordem - b.ordem || String(a.horario).localeCompare(String(b.horario)));
  const nomeResp = (r) => (r.responsavel_id ? P.nomeUsuario(r.responsavel_id) : "");
  // "agora" no fuso do evento, em minutos do dia
  const agoraMin = (ev) => {
    const s = new Date().toLocaleTimeString("pt-BR", { timeZone: ev.fuso || "America/Cuiaba", hour: "2-digit", minute: "2-digit", hour12: false });
    return minDe(s);
  };
  const hojeNoFuso = (ev) => new Date().toLocaleDateString("sv-SE", { timeZone: ev.fuso || "America/Cuiaba" });

  // aba na ficha, depois da aba Evento
  const antes = P.abasFichaExtra;
  P.abasFichaExtra = (p) => {
    const base = antes ? antes(p) : [];
    return P.segCerimonial() && P.eventoDe(p.id) ? [ ...base, [ "roteiro", "🕒 Roteiro", abaRoteiro ] ] : base;
  };

  let execucao = null; // { projetoId } quando o modo execução está aberto
  function abaRoteiro(corpo, p) {
    const ev = P.eventoDe(p.id); const pode = P.pode("editar_processos");
    const itens = itensDe(ev);
    const feitos = itens.filter((r) => r.status === "feito").length; const validos = itens.filter((r) => r.status !== "cancelado").length;
    const grupos = Object.keys(GRUPOS).filter((g) => itens.some((r) => r.grupo === g));
    const linha = (r) => `<li class="rt-item rt-${r.status}${r.interno ? " rt-interno" : ""}">
        <div class="rt-hora">${esc(hora(r.horario) || "—")}${r.duracao_min ? `<small>${esc(r.duracao_min)} min</small>` : ""}</div>
        <div class="rt-corpo"><div class="titulo">${r.paralelo ? "∥ " : ""}${esc(r.titulo)} ${r.status !== "previsto" ? P.selo(ST[r.status], "rt-st-" + r.status) : ""}
          ${r.interno ? P.selo("só equipe", "rt-selo-interno") : ""}</div>
          <div class="sub">${[ r.local, nomeResp(r) && "resp.: " + nomeResp(r), r.fornecedor && "fornecedor: " + r.fornecedor ].filter(Boolean).map(esc).join(" · ")}</div>
          ${r.participantes ? `<div class="sub">👥 ${esc(r.participantes)}</div>` : ""}
          ${r.musica ? `<div class="sub">🎵 ${esc(r.musica)}</div>` : ""}
          ${r.instrucoes ? `<div class="sub rt-instr">${esc(r.instrucoes)}</div>` : ""}
          ${r.inicio_real || r.fim_real ? `<div class="sub">Real: ${esc(hora(r.inicio_real) || "?")}${r.fim_real ? " – " + esc(hora(r.fim_real)) : ""}</div>` : ""}
          ${r.obs_execucao ? `<div class="sub">📝 ${esc(r.obs_execucao)}</div>` : ""}</div>
        ${pode ? `<button type="button" class="link-botao" data-rt="editar" data-id="${r.id}">editar</button>` : ""}</li>`;
    const contatos = ev.contatos_emergencia || [];
    corpo.innerHTML = `
      <div class="cartao">
        <div class="rt-cab"><div><h3>Roteiro do dia ${validos ? `<span class="selo">${feitos}/${validos}</span>` : ""}</h3>
          <p class="ajuda">O passo a passo do dia, com horário, local, quem conduz, fornecedor e música. É separado do checklist (que é o que fazer antes).</p></div>
          <div class="acoes">
            ${itens.length ? `<button type="button" class="botao-principal" data-rt="executar">▶ Modo execução</button>
              <button type="button" class="botao" data-rt="imprimir">🖨️ Imprimir</button>` : ""}
            ${pode ? `<button type="button" class="botao" data-rt="modelo">Aplicar modelo</button><button type="button" class="botao" data-rt="novo">+ Item</button>` : ""}
          </div></div>
        ${itens.length ? grupos.map((g) => `<h4 class="ev-fase">${esc(GRUPOS[g])}</h4><ul class="rt-lista">${itens.filter((r) => r.grupo === g).map(linha).join("")}</ul>`).join("")
          : P.vazio(ev.hora_inicio ? "Nenhum item ainda. Use “Aplicar modelo” para começar de um roteiro pronto e ajustar." : "Preencha o horário de início na aba Evento para usar um modelo de roteiro.")}
      </div>
      <div class="ev-grade">
        <div class="cartao"><h3>Contatos de emergência ${pode ? `<button type="button" class="link-botao ev-add" data-rt="contato">+ adicionar</button>` : ""}</h3>
          ${contatos.length ? `<ul class="lista-itens">${contatos.map((c, i) => `<li><div><strong>${esc(c.nome || "—")}</strong>${c.funcao ? ` · ${esc(c.funcao)}` : ""}
            ${c.telefone ? `<div class="sub"><a href="tel:${esc(String(c.telefone).replace(/[^\d+]/g, ""))}">${esc(c.telefone)}</a></div>` : ""}</div>
            ${pode ? `<button type="button" class="link-botao" data-rt="contato" data-i="${i}">editar</button>` : ""}</li>`).join("")}</ul>`
            : P.vazio("Quem chamar se algo der errado: cerimonialista, buffet, som, responsável do local, alguém da família.")}</div>
        <div class="cartao"><h3>Plano B (contingência) ${pode ? `<button type="button" class="link-botao ev-add" data-rt="contingencia">editar</button>` : ""}</h3>
          ${ev.contingencia ? `<p class="pre">${esc(ev.contingencia)}</p>` : P.vazio("Chuva, falta de energia, atraso, fornecedor que não chegou: o que fazer.")}</div>
      </div>`;
    corpo.onclick = async (e) => {
      const b = e.target.closest("[data-rt]"); if (!b) return;
      try {
        const a = b.dataset.rt;
        if (a === "novo") await editarItem(ev, null);
        else if (a === "editar") await editarItem(ev, P.porId("evento_roteiro", b.dataset.id));
        else if (a === "modelo") await aplicarModelo(ev);
        else if (a === "contato") await editarContato(ev, b.dataset.i);
        else if (a === "contingencia") await editarContingencia(ev);
        else if (a === "imprimir") await imprimir(p, ev);
        else if (a === "executar") { execucao = { projetoId: p.id }; desenharExecucao(); }
      } catch (err) { P.toast(P.msgErro(err)); }
    };
    if (execucao?.projetoId === p.id) desenharExecucao();
  }

  async function editarItem(ev, r) {
    const locais = (ev.locais || []).map((l) => l.nome).filter(Boolean);
    const res = await P.form({
      titulo: r ? "Editar item do roteiro" : "Novo item do roteiro",
      subtitulo: locais.length ? "Locais do evento: " + locais.join(", ") : "",
      campos: [
        { id: "horario", rotulo: "Horário", tipo: "time" }, { id: "duracao_min", rotulo: "Duração (min)", tipo: "number" },
        { id: "titulo", rotulo: "O que acontece", obrig: true, largura: "inteira" },
        { id: "grupo", rotulo: "Parte do dia", tipo: "select", opcoes: P.opcoes(GRUPOS), vazio: false },
        { id: "local", rotulo: "Local", placeholder: locais[0] || "" },
        { id: "responsavel_id", rotulo: "Quem conduz (equipe)", tipo: "select", opcoes: P.opEquipe },
        { id: "fornecedor", rotulo: "Fornecedor envolvido" },
        { id: "participantes", rotulo: "Participantes", placeholder: "Padrinhos, pajem, recepcionistas…", largura: "inteira" },
        { id: "musica", rotulo: "Música", largura: "inteira" },
        { id: "instrucoes", rotulo: "Instruções", tipo: "textarea", linhas: 3 },
        { id: "interno", rotulo: "Só para a equipe", tipo: "checkbox", texto: "Não sai no roteiro dos fornecedores" },
        { id: "paralelo", rotulo: "Ao mesmo tempo", tipo: "checkbox", texto: "Acontece junto com o item anterior" },
        ...(r ? [ { id: "status", rotulo: "Situação", tipo: "select", opcoes: P.opcoes(ST), vazio: false }, { id: "obs_execucao", rotulo: "Anotação do dia", tipo: "textarea", linhas: 2 } ] : []),
      ],
      valores: r ? { ...r, horario: hora(r.horario) } : { grupo: "cerimonia", local: locais[0] || "" },
      aoExcluir: r ? () => P.excluir("evento_roteiro", r.id, [ "evento_roteiro" ]) : null,
      aoSalvar: async (v) => {
        const d = { ...v, evento_id: ev.id, horario: v.horario || null, duracao_min: v.duracao_min === "" || v.duracao_min == null ? null : Number(v.duracao_min),
          responsavel_id: v.responsavel_id || null, ordem: ordemDe(ev, v.horario || null) };
        for (const k of [ "local", "fornecedor", "participantes", "musica", "instrucoes", "obs_execucao" ]) if (d[k] === "") d[k] = null;
        return P.salvar("evento_roteiro", r ? { id: r.id, version: r.version, ...d } : d);
      },
    });
    if (res) { await P.carregar([ "evento_roteiro" ]); P.redesenhar(); }
  }

  async function aplicarModelo(ev) {
    if (!ev.hora_inicio) { P.toast("Preencha o horário de início na aba Evento primeiro."); return; }
    const ms = (P.dados.evento_modelos || []).filter((m) => m.ativo && (m.roteiro || []).length);
    if (!ms.length) { P.toast("Nenhum modelo com roteiro. Crie em Configurações → Checklists de eventos."); return; }
    const pref = ms.find((m) => m.tipo_evento === ev.tipo_evento) || ms[0];
    const v = await P.form({ titulo: "Aplicar modelo de roteiro", subtitulo: `Os horários são calculados a partir do início (${hora(ev.hora_inicio)}). Itens com o mesmo nome não se repetem.`,
      salvarTexto: "Aplicar",
      campos: [ { id: "modelo", rotulo: "Modelo", tipo: "select", vazio: false, opcoes: ms.map((m) => [ m.id, `${m.nome} (${m.roteiro.length} itens)` ]) } ],
      valores: { modelo: pref.id } });
    if (!v?.modelo) return;
    const { data, error } = await P.sb.rpc("proc_evento_aplicar_roteiro", { p_evento: ev.id, p_modelo: v.modelo });
    if (error) throw new Error(P.msgErro(error));
    await P.carregar([ "evento_roteiro" ]);
    P.toast(`${data.criados} itens criados${data.ja_existiam ? ` (${data.ja_existiam} já existiam)` : ""}.`);
    P.redesenhar();
  }

  async function editarContato(ev, idx) {
    const lista = (ev.contatos_emergencia || []).slice(); const i = idx == null || idx === "" ? -1 : Number(idx);
    const r = await P.form({ titulo: i >= 0 ? "Editar contato de emergência" : "Novo contato de emergência",
      campos: [ { id: "nome", rotulo: "Nome", obrig: true, largura: "inteira" }, { id: "funcao", rotulo: "Função", placeholder: "Buffet, som, gerente do local…" },
        { id: "telefone", rotulo: "Telefone", tipo: "tel" } ],
      valores: i >= 0 ? lista[i] : {},
      aoExcluir: i >= 0 ? async () => { lista.splice(i, 1); await P.salvar("eventos", { id: ev.id, version: ev.version, contatos_emergencia: lista }); } : null,
      excluirTexto: "Tirar da lista",
      aoSalvar: async (v) => { const it = Object.fromEntries(Object.entries(v).filter(([ , x ]) => x)); if (i >= 0) lista[i] = it; else lista.push(it);
        return P.salvar("eventos", { id: ev.id, version: ev.version, contatos_emergencia: lista }); } });
    if (r) P.redesenhar();
  }
  async function editarContingencia(ev) {
    const r = await P.form({ titulo: "Plano B do evento", campos: [ { id: "contingencia", rotulo: "O que fazer se…", tipo: "textarea", linhas: 8 } ],
      valores: { contingencia: ev.contingencia || "" },
      aoSalvar: (v) => P.salvar("eventos", { id: ev.id, version: ev.version, contingencia: v.contingencia || null }) });
    if (r) P.redesenhar();
  }

  // ---------- impressão: completa (equipe), fornecedores (sem itens internos) ou de um responsável/fornecedor ----------
  async function imprimir(p, ev) {
    const itens = itensDe(ev).filter((r) => r.status !== "cancelado");
    const forn = [ ...new Set(itens.map((r) => r.fornecedor).filter(Boolean)) ];
    const resp = [ ...new Set(itens.map((r) => r.responsavel_id).filter(Boolean)) ];
    const v = await P.form({ titulo: "Imprimir roteiro", salvarTexto: "Imprimir",
      campos: [ { id: "versao", rotulo: "Versão", tipo: "select", vazio: false, opcoes: [
        [ "equipe", "Completa (equipe do cerimonial)" ], [ "fornecedores", "Para fornecedores (sem itens e anotações internas)" ],
        ...forn.map((f) => [ "f:" + f, "Só do fornecedor: " + f ]), ...resp.map((u) => [ "u:" + u, "Só de: " + P.nomeUsuario(u) ]) ] } ],
      valores: { versao: "equipe" } });
    if (!v) return;
    const ver = v.versao; const interna = ver === "equipe" || ver.startsWith("u:");
    let lista = itens.filter((r) => interna || !r.interno);
    if (ver.startsWith("f:")) lista = lista.filter((r) => r.fornecedor === ver.slice(2));
    if (ver.startsWith("u:")) lista = lista.filter((r) => r.responsavel_id === ver.slice(2));
    const tituloVer = ver === "equipe" ? "Roteiro completo — equipe" : ver === "fornecedores" ? "Roteiro para fornecedores" : ver.startsWith("f:") ? "Roteiro — " + ver.slice(2) : "Roteiro — " + P.nomeUsuario(ver.slice(2));
    const contatos = (ev.contatos_emergencia || []);
    const html = `<div class="doc">${P.cabecalhoDoc()}
      <h2>${esc(p.titulo)}</h2>
      <p><strong>${esc(P.dataBR(ev.data_evento) || "")}</strong>${ev.hora_inicio ? " · início " + esc(hora(ev.hora_inicio)) : ""}
        ${(ev.locais || []).length ? " · " + esc(ev.locais.map((l) => l.nome + (l.endereco ? " (" + l.endereco + ")" : "")).join(" · ")) : ""}</p>
      <h3>${esc(tituloVer)}</h3>
      <table class="doc-tabela rt-doc"><thead><tr><th>Hora</th><th>O que acontece</th><th>Local</th><th>Quem / fornecedor</th></tr></thead><tbody>
      ${lista.map((r) => `<tr><td>${esc(hora(r.horario))}${r.duracao_min ? `<br><small>${esc(r.duracao_min)} min</small>` : ""}</td>
        <td><strong>${esc(r.titulo)}</strong>${r.participantes ? `<br>👥 ${esc(r.participantes)}` : ""}${r.musica ? `<br>🎵 ${esc(r.musica)}` : ""}${r.instrucoes ? `<br><small>${esc(r.instrucoes)}</small>` : ""}</td>
        <td>${esc(r.local || "")}</td><td>${esc([ nomeResp(r), r.fornecedor ].filter(Boolean).join(" · "))}</td></tr>`).join("") || `<tr><td colspan="4">Nenhum item.</td></tr>`}
      </tbody></table>
      ${contatos.length ? `<h3>Contatos de emergência</h3><p>${contatos.map((c) => `${esc(c.nome)}${c.funcao ? " (" + esc(c.funcao) + ")" : ""}: ${esc(c.telefone || "")}`).join(" · ")}</p>` : ""}
      ${interna && ev.contingencia ? `<h3>Plano B</h3><p class="pre">${esc(ev.contingencia)}</p>` : ""}
      <p class="doc-rodape">Impresso em ${esc(new Date().toLocaleString("pt-BR"))}. Os horários podem mudar no dia; a versão atualizada fica no sistema.</p></div>`;
    P.imprimir(html);
  }

  // ---------- modo execução (tela cheia, pensado para o celular no dia) ----------
  let relogio = null;
  function fecharExecucao() { execucao = null; clearInterval(relogio); relogio = null; document.getElementById("rtExec")?.remove(); document.body.classList.remove("rt-exec-aberto"); }
  function desenharExecucao() {
    const p = execucao && P.porId("projetos", execucao.projetoId); const ev = p && P.eventoDe(p.id);
    if (!ev) { fecharExecucao(); return; }
    const pode = P.pode("editar_processos");
    let el = document.getElementById("rtExec");
    if (!el) { el = document.createElement("div"); el.id = "rtExec"; el.className = "rt-exec"; document.body.appendChild(el); document.body.classList.add("rt-exec-aberto"); el.onclick = cliqueExec; }
    const itens = itensDe(ev).filter((r) => r.status !== "cancelado");
    const dia = ev.data_evento === hojeNoFuso(ev); const agora = agoraMin(ev);
    const atual = itens.find((r) => r.status === "em_andamento") || null;
    const proximo = itens.find((r) => r.status === "previsto" && r !== atual) || null;
    const ordAgora = ordemDe(ev, hhmm(agora));
    const atrasado = (r) => dia && r.status === "previsto" && r.horario && r.ordem < ordAgora;
    const atrasoDe = (r) => (r.horario ? ordAgora - r.ordem : 0);
    const cartao = (r, rot) => !r ? "" : `<div class="rt-exec-cartao ${rot === "Agora" ? "agora" : ""}">
        <span>${esc(rot)} · ${esc(hora(r.horario) || "")}${atrasado(r) ? ` · <b class="rt-atraso">${esc(atrasoDe(r))} min de atraso</b>` : ""}</span>
        <strong>${esc(r.titulo)}</strong>
        <div class="sub">${[ r.local, nomeResp(r), r.fornecedor ].filter(Boolean).map(esc).join(" · ")}</div>
        ${r.participantes ? `<div class="sub">👥 ${esc(r.participantes)}</div>` : ""}${r.musica ? `<div class="sub">🎵 ${esc(r.musica)}</div>` : ""}
        ${r.instrucoes ? `<div class="sub rt-instr">${esc(r.instrucoes)}</div>` : ""}
        ${pode ? `<div class="rt-exec-botoes">${r.status === "previsto" ? `<button type="button" class="botao-principal" data-x="comecar" data-id="${r.id}">▶ Começar</button>` : ""}
          <button type="button" class="botao-principal" data-x="concluir" data-id="${r.id}">✓ Concluído</button>
          <button type="button" class="botao" data-x="atrasar" data-id="${r.id}">⏱ Atrasar</button>
          <button type="button" class="botao" data-x="obs" data-id="${r.id}">📝 Anotar</button></div>` : ""}</div>`;
    const contatos = ev.contatos_emergencia || [];
    el.innerHTML = `<div class="rt-exec-topo"><div><small>${esc(p.titulo)}</small><strong>${esc(hhmm(agora))}</strong>
        ${dia ? "" : `<small class="rt-aviso-dia">Hoje não é o dia do evento (${esc(P.dataBR(ev.data_evento))}). Use para ensaiar.</small>`}</div>
        <button type="button" class="botao" data-x="fechar">✕ Sair</button></div>
      ${cartao(atual, "Agora")}${cartao(proximo, atual ? "Próximo" : "A seguir")}
      ${!atual && !proximo ? `<div class="rt-exec-cartao"><strong>Roteiro concluído 🎉</strong></div>` : ""}
      ${contatos.length ? `<details class="rt-exec-contatos"><summary>📞 Contatos de emergência</summary>${contatos.map((c) => `<a class="botao" href="tel:${esc(String(c.telefone || "").replace(/[^\d+]/g, ""))}">${esc(c.nome)}${c.funcao ? " · " + esc(c.funcao) : ""}</a>`).join("")}</details>` : ""}
      <h4>Linha do tempo</h4>
      <ul class="rt-exec-lista">${itens.map((r) => `<li class="rt-${r.status}${atrasado(r) ? " rt-atrasado" : ""}">
        <span>${esc(hora(r.horario))}</span><span>${esc(r.titulo)}</span>
        <span>${r.status === "feito" ? "✓ " + esc(hora(r.fim_real)) : r.status === "em_andamento" ? "agora" : atrasado(r) ? "atrasado" : ""}</span>
        ${pode && r.status === "feito" ? `<button type="button" class="link-botao" data-x="reabrir" data-id="${r.id}">desfazer</button>` : `<span></span>`}</li>`).join("")}</ul>`;
    clearInterval(relogio); relogio = setInterval(() => { if (!document.querySelector("dialog[open]")) desenharExecucao(); }, 30000);
  }
  async function cliqueExec(e) {
    const b = e.target.closest("[data-x]"); if (!b) return;
    const a = b.dataset.x; if (a === "fechar") { fecharExecucao(); return; }
    const id = b.dataset.id;
    try {
      if (a === "atrasar") {
        const v = await P.form({ titulo: "Atrasar", subtitulo: "Os itens seguintes que ainda não aconteceram andam junto.", salvarTexto: "Atrasar",
          campos: [ { id: "min", rotulo: "Minutos", tipo: "select", vazio: false, opcoes: [ [ "5", "5 min" ], [ "10", "10 min" ], [ "15", "15 min" ], [ "20", "20 min" ], [ "30", "30 min" ], [ "-5", "Adiantar 5 min" ], [ "-10", "Adiantar 10 min" ] ] },
            { id: "seguintes", rotulo: "Seguintes", tipo: "checkbox", texto: "Mudar também os itens seguintes" } ],
          valores: { min: "10", seguintes: true } });
        if (!v) return;
        const { data, error } = await P.sb.rpc("proc_evento_roteiro_deslocar", { p_item: id, p_minutos: Number(v.min), p_seguintes: !!v.seguintes });
        if (error) throw error; P.toast(`${data} itens com horário novo.`);
      } else if (a === "obs") {
        const r = P.porId("evento_roteiro", id);
        const v = await P.form({ titulo: "Anotação do dia", campos: [ { id: "obs", rotulo: "O que aconteceu", tipo: "textarea", linhas: 4 } ], valores: { obs: r?.obs_execucao || "" } });
        if (!v) return;
        const { error } = await P.sb.rpc("proc_evento_roteiro_marcar", { p_item: id, p_acao: "obs", p_obs: v.obs || "" }); if (error) throw error;
      } else {
        const { error } = await P.sb.rpc("proc_evento_roteiro_marcar", { p_item: id, p_acao: a }); if (error) throw error;
      }
      await P.carregar([ "evento_roteiro" ]);
      desenharExecucao();
    } catch (err) { P.toast(P.msgErro(err)); }
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && execucao && !document.querySelector("dialog[open]")) fecharExecucao(); });

  // modelos de roteiro em texto: "min | item | parte | duração | participantes | música" (min = minutos em relação ao início; − = antes)
  P.roteiroParaTexto = (rs) => (rs || []).map((r) => [ r.min ?? 0, r.titulo, r.grupo || "", r.duracao ?? "", r.participantes || "", r.musica || "" ]
    .join(" | ").replace(/( \| )+$/, "")).join("\n");
  P.roteiroDeTexto = (txt) => String(txt || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const [ m, titulo, grupo, dur, participantes, musica ] = l.split("|").map((x) => x.trim());
    const min = /^[-−]?\d+$/.test(m) ? Number(m.replace("−", "-")) : 0;
    const r = { min, titulo: /^[-−]?\d+$/.test(m) ? titulo : m };
    if (grupo && GRUPOS[grupo]) r.grupo = grupo; if (/^\d+$/.test(dur || "")) r.duracao = Number(dur);
    if (participantes) r.participantes = participantes; if (musica) r.musica = musica;
    return r;
  }).filter((r) => r.titulo);
})();
