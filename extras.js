// SKL Processos — funções que o escritório liga ou desliga (Configurações → Funções):
// documentos do cliente por serviço, cobrança pelo WhatsApp, portal do cliente, renovação automática, recibo e agenda no celular.
// Os documentos (recibo, mensagens, portal) usam a marca do escritório: a SKL aplica a marca do cliente na implantação.
(() => {
  "use strict";
  const P = window.SKLProc; const { esc } = P;

  // ---------------- Configurações → Funções ----------------
  const FUNCOES = [
    [ "portal", "Portal do cliente", "Link pessoal sem senha em que o cliente acompanha o processo e vê o que falta ele enviar." ],
    [ "portal_financeiro", "Parcelas no portal", "Mostra no portal do cliente as parcelas a pagar e as já pagas." ],
    [ "documentos", "Lista de documentos do cliente", "Cada serviço traz a lista de documentos do modelo (recebido / pendente)." ],
    [ "cobrar_whatsapp", "Cobrar pelo WhatsApp", "Botão com a mensagem pronta para cobrar cliente, cartório ou confrontante." ],
    [ "orcamentos", "Orçamentos", "Orçamento em PDF com a marca do escritório; quando o cliente aceita, vira processo." ],
    [ "orcamento_link", "Aprovar orçamento pelo link", "O cliente abre o orçamento no celular, sem senha, e aprova, pede ajuste ou recusa. A empresa recebe o aviso." ],
    [ "recibo", "Recibo de pagamento", "Recibo em PDF das parcelas recebidas." ],
    [ "mapa", "Mapa e perímetro (KML)", "Localização e perímetro dos imóveis no mapa de satélite e rota para o campo." ],
    [ "renovacao", "Renovação automática", "Abre sozinho o processo de renovação de licença, outorga e CAR antes de vencer." ],
    [ "indicadores", "Indicadores", "Tempo de cada órgão, processos parados e quanto entra por tipo de serviço." ],
    [ "importar", "Importar planilha", "Cadastra clientes, imóveis e processos de uma planilha de uma vez." ],
    [ "agenda_celular", "Agenda no celular", "Compromissos e prazos na agenda do Google ou do iPhone." ],
    [ "extrato", "Baixa pelo extrato do banco", "Lê o extrato (OFX ou CSV) e dá baixa nas parcelas que casam." ],
    [ "cerimonial", "Cerimonial (ficha do evento e checklist)", "Ficha do evento com data, horários, locais e equipe, checklist com prazos contados da data (D-30, D-7…), painel de eventos e aviso de conflito de data." ],
    // ramo academia (só aparecem nele)
    [ "acad_fotos_aluno", "Fotos de evolução pelo app do aluno", "O aluno manda fotos de evolução ao professor pelo app (só com a autorização dele, na ciência da LGPD). Só a gerência e o professor veem." ],
    [ "acad_peso_aluno", "Aluno informa o peso no app", "O aluno lança o próprio peso no app; aparece no gráfico marcado como “informado pelo aluno”." ],
    [ "acad_reserva_portal", "Reserva de aulas pelo app", "O aluno reserva e cancela aulas pelo app (entra na lista de espera se a turma estiver cheia)." ],
    [ "acad_qr_aparelhos", "QR-Code nos aparelhos", "Etiqueta com QR-Code em cada aparelho: o aluno aponta a câmera e vê como usar (regulagem, passo a passo, cuidados). Sem login." ],
    [ "acad_loja", "Loja e estoque", "Venda de suplementos, luvas, bebidas e acessórios, com estoque, validade, margem e venda na conta do aluno." ],
    [ "acad_registro_aluno", "Aluno lança resultados pelo app", "Nas modalidades (cross, corrida…), o aluno lança o resultado do WOD, recordes e treinos; o professor vê e corrige." ],
    [ "maquininha", "Relatório da maquininha de cartão", "Lê o relatório de vendas da maquininha (CSV ou Excel), dá baixa nas parcelas pagas no cartão, guarda taxa e líquido e reconhece o depósito no extrato." ],
  ];
  // descrição própria do ramo, quando a geral fala de cartório, imóvel ou licença
  const DESC_RAMO = {
    cobrar_whatsapp: "Botão com a mensagem pronta para cobrar cliente ou fornecedor pelo que está pendente.",
    importar: "Cadastra clientes e processos de uma planilha de uma vez.",
    documentos: "Cada serviço traz a lista do que o cliente precisa enviar (recebido / pendente).",
    indicadores: "Orçamentos aprovados, andamento, prazos e quanto entra por tipo de serviço.",
  };
  const DESC_ACADEMIA = {
    portal: "App do aluno por link pessoal, sem senha: treino do dia, aulas, evolução e pagamentos.",
    portal_financeiro: "Mostra no app do aluno as mensalidades a pagar e as já pagas.",
    recibo: "Recibo em PDF das mensalidades recebidas.",
    extrato: "Lê o extrato (OFX ou CSV) e dá baixa nas mensalidades que casam.",
    maquininha: "Lê o relatório de vendas da maquininha (CSV ou Excel) e dá baixa nas mensalidades pagas no cartão.",
    indicadores: "Alunos ativos, receita dos planos, inadimplência, frequência e ocupação das turmas.",
  };
  const descFuncao = (k, d) => (P.segAgri() ? d : (P.segAcademia() && DESC_ACADEMIA[k]) || DESC_RAMO[k] || d);
  P.renderConfigFuncoes = (el) => {
    const f = P.estado.escritorio.funcoes || {};
    el.innerHTML = `<div class="cartao"><h3>Funções do sistema</h3>
      <p class="ajuda">${P.rot("Desligue o que o escritório não usa: some da tela de todos. Dá para ligar de novo quando quiser, nada se perde.")}</p>
      <ul class="lista-funcoes">${FUNCOES.filter(([ k ]) => P.funcaoDoRamo(k)).map(([ k, t, d ]) => `<li><label class="check"><input type="checkbox" data-funcao="${k}" ${f[k] === false ? "" : "checked"}>
        <span><strong>${esc(t)}</strong><small>${esc(P.rot(descFuncao(k, d)))}</small></span></label></li>`).join("")}</ul></div>`;
    el.onchange = async (e) => {
      const c = e.target.closest("[data-funcao]"); if (!c) return;
      const { data, error } = await P.sb.rpc("proc_configurar_funcoes", { p_escritorio: P.estado.escritorio.id, p_funcoes: { [c.dataset.funcao]: c.checked } });
      if (error) { P.toast(P.msgErro(error)); c.checked = !c.checked; return; }
      P.estado.escritorio.funcoes = data;
      P.toast(c.checked ? "Função ligada." : "Função desligada.");
      P.remontarMenu();
    };
  };

  // ---------------- documentos do cliente (por serviço) ----------------
  const docsDo = (sid) => (P.dados.servico_docs || []).filter((d) => d.servico_id === sid).sort((a, b) => a.ordem - b.ordem);
  const SIT_DOC = { pendente: "Pendente", recebido: "Recebido", nao_aplica: "Não se aplica" };
  P.extServico = (s, pode) => {
    if (!P.funcao("documentos")) return "";
    const docs = docsDo(s.id);
    const falta = docs.filter((d) => d.situacao === "pendente");
    const p = P.porId("projetos", s.projeto_id);
    return `<details class="docs-cliente" ${falta.length ? "open" : ""}><summary>📎 Documentos do cliente — ${docs.length ? `${docs.length - falta.length} de ${docs.filter((d) => d.situacao !== "nao_aplica").length} recebidos` : "nenhum na lista"}</summary>
      ${docs.length ? `<ul class="lista-docs">${docs.map((d) => `<li class="doc-${d.situacao}">
        <label class="check"><input type="checkbox" data-doc-ok="${d.id}" ${d.situacao === "recebido" ? "checked" : ""} ${pode && d.situacao !== "nao_aplica" ? "" : "disabled"}> ${esc(d.nome)}</label>
        <span class="sub">${d.situacao === "recebido" && d.recebido_em ? "recebido " + esc(P.dataBR(d.recebido_em)) : esc(SIT_DOC[d.situacao])}</span>
        ${pode ? `<button type="button" class="link-botao" data-a="editarDocCli" data-id="${d.id}">editar</button>` : ""}</li>`).join("")}</ul>` : ""}
      <div class="acoes">${pode ? `<button type="button" class="link-botao" data-a="novoDocCli" data-id="${s.id}">+ Documento</button>` : ""}
        ${falta.length && P.funcao("cobrar_whatsapp") && P.estado.perm.papel !== "consulta" ? `<button type="button" class="botao pequeno" data-a="pedirDocs" data-id="${s.id}">💬 Pedir os ${falta.length} que faltam</button>` : ""}
        ${falta.length ? `<button type="button" class="link-botao" data-a="copiarDocs" data-id="${s.id}">copiar a lista</button>` : ""}</div>
      ${p ? "" : ""}</details>`;
  };
  const textoDocs = (s) => {
    const falta = docsDo(s.id).filter((d) => d.situacao === "pendente");
    const p = P.porId("projetos", s.projeto_id); const cli = P.clienteDe(p);
    return `Olá${cli ? ", " + (cli.apelido || cli.nome.split(" ")[0]) : ""}! Para seguir com ${s.titulo}${p ? ` ${P.rot("(processo")} ${p.codigo})` : ""}, precisamos destes documentos:\n\n`
      + falta.map((d) => "• " + d.nome).join("\n") + `\n\nPode enviar por aqui mesmo. Obrigado!\n${P.marcaAtual?.nome || P.estado.escritorio.nome}`;
  };
  async function formDocCli(servicoId, d) {
    return P.form({
      titulo: d ? "Documento do cliente" : "Novo documento do cliente", campos: [
        { id: "nome", rotulo: "Documento", obrig: true, largura: "inteira" },
        { id: "situacao", rotulo: "Situação", tipo: "select", opcoes: P.opcoes(SIT_DOC), vazio: false },
        { id: "recebido_em", rotulo: "Recebido em", tipo: "date" },
        { id: "quem_envia", rotulo: "Quem envia", tipo: "select", opcoes: [ [ "cliente", "Cliente (aparece no portal)" ], [ "escritorio", P.rot("Escritório / terceiro") ] ], vazio: false },
        { id: "observacoes", rotulo: "Observações", tipo: "textarea" },
      ],
      valores: d || { situacao: "pendente", quem_envia: "cliente" },
      aoSalvar: (v) => {
        if (v.situacao === "recebido" && !v.recebido_em) v.recebido_em = P.hojeISO();
        return P.salvar("servico_docs", { ...v, servico_id: servicoId, ordem: d?.ordem ?? (docsDo(servicoId).at(-1)?.ordem || 0) + 1, id: d?.id, version: d?.version });
      },
      aoExcluir: d ? () => P.excluir("servico_docs", d.id, [ "servico_docs" ]) : null, excluirTexto: "Tirar da lista",
    }).then(() => P.redesenhar());
  }
  P.mudancaExtra = async (e) => {
    const c = e.target.closest("[data-doc-ok]"); if (!c) return false;
    const d = P.porId("servico_docs", c.dataset.docOk);
    await P.salvar("servico_docs", { id: d.id, version: d.version, situacao: c.checked ? "recebido" : "pendente", recebido_em: c.checked ? P.hojeISO() : null });
    return true;
  };

  // ---------------- cobrar pelo WhatsApp (pendência) ----------------
  function contatoDaPendencia(x, p) {
    const pe = x.quem_age_pessoa_id && P.porId("pessoas", x.quem_age_pessoa_id);
    if (pe) return pe;
    if (x.quem_age === "cliente") return P.clienteDe(p);
    return null;
  }
  P.extPendencia = (x, p) => {
    if (!P.funcao("cobrar_whatsapp") || x.quem_age === "escritorio" || P.estado.perm.papel === "consulta") return "";
    return `<button type="button" class="botao pequeno zap" data-a="cobrarPend" data-id="${x.id}" title="Abrir o WhatsApp com a mensagem pronta">💬 Cobrar</button>`;
  };
  async function cobrar({ titulo, pessoa, texto, aposEnviar }) {
    const r = await P.form({
      titulo, subtitulo: "Confira a mensagem. Ao tocar em Abrir, o WhatsApp abre com o texto pronto (o envio é por você).",
      campos: [ { id: "numero", rotulo: "Celular / WhatsApp", tipo: "tel", ajuda: pessoa ? pessoa.nome : "Em branco: você escolhe o contato no WhatsApp" },
        { id: "texto", rotulo: "Mensagem", tipo: "textarea", linhas: 9, largura: "inteira" } ],
      valores: { numero: pessoa?.celular || "", texto }, salvarTexto: "💬 Abrir no WhatsApp",
      aoSalvar: (v) => v,
    });
    if (!r) return;
    P.abrirWhatsApp(r.numero, r.texto);
    if (aposEnviar) await aposEnviar(r);
  }

  // ---------------- portal do cliente (ficha da pessoa) ----------------
  const linkPortal = (tok) => `${P.LINK || location.origin + location.pathname.replace(/[^/]*$/, "")}portal.html#t=${tok}`;
  let portalSituacao = {};
  async function carregarPortal(pessoaId) {
    const { data } = await P.sb.from("proc_portal_links").select("id, created_at, ultimo_acesso_em, acessos").eq("pessoa_id", pessoaId).is("revogado_em", null).limit(1);
    portalSituacao[pessoaId] = data?.[0] || null;
    const el = document.getElementById("portalCli"); if (el) el.innerHTML = conteudoPortal(pessoaId);
  }
  function conteudoPortal(pessoaId) {
    const s = portalSituacao[pessoaId];
    if (s === undefined) return P.vazio("Carregando…");
    const pode = P.pode("editar_processos");
    if (!s) return `<p class="ajuda">${P.rot("O cliente ainda não tem link. Gere o link e mande pelo WhatsApp: ele abre no celular, sem senha, e vê o andamento dos processos dele.")}</p>
      ${pode ? `<button type="button" class="botao-principal" data-a="portalGerar">Gerar link do portal</button>` : ""}`;
    return `<p>✅ Link ativo desde ${esc(P.dataBR(s.created_at))} · ${s.acessos ? `aberto ${s.acessos} vez${s.acessos > 1 ? "es" : ""}, a última em ${esc(P.dataHoraBR(s.ultimo_acesso_em))}` : "ainda não foi aberto"}.</p>
      <p class="sub">Por segurança o link só aparece na hora em que é gerado. Para mandar de novo, gere outro (o anterior para de funcionar).</p>
      ${pode ? `<div class="acoes"><button type="button" class="botao" data-a="portalGerar">Gerar link novo</button><button type="button" class="link-botao" data-a="portalCancelar">cancelar o link</button></div>` : ""}`;
  }
  P.extPessoa = (p) => {
    if (!P.funcao("portal")) return "";
    const procs = (P.dados.projetos || []).filter((x) => x.cliente_id === p.id);
    if (!procs.length) return "";
    setTimeout(() => carregarPortal(p.id), 0);
    return `<div class="cartao"><h3>🌐 Portal do cliente</h3><div id="portalCli">${conteudoPortal(p.id)}</div></div>`;
  };
  P.acaoPessoa = async (e, p) => {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "portalGerar") {
      if (portalSituacao[p.id] && !confirm("Gerar um link novo? O link que o cliente já tem para de funcionar.")) return true;
      const { data, error } = await P.sb.rpc("proc_portal_gerar", { p_pessoa: p.id });
      if (error) { P.toast(P.msgErro(error)); return true; }
      const url = linkPortal(data.token);
      await carregarPortal(p.id);
      const nome = P.marcaAtual?.nome || P.estado.escritorio.nome;
      await P.form({ titulo: "Link do portal gerado", subtitulo: "Copie ou mande agora: depois o link não aparece mais.",
        campos: [ { id: "link", rotulo: "Link do cliente", largura: "inteira" } ], valores: { link: url }, salvarTexto: "💬 Mandar pelo WhatsApp",
        aoSalvar: () => { P.abrirWhatsApp(p.celular, `Olá, ${p.apelido || p.nome.split(" ")[0]}${P.rot("! Este é o seu link para acompanhar o andamento dos seus processos com a")} ${nome}:\n\n${url}\n\nNão precisa de senha. Guarde este link; se perder, é só pedir outro.`); return true; } });
      return true;
    }
    if (a === "portalCancelar") {
      if (!confirm("Cancelar o link? O cliente não consegue mais abrir o portal até receber um link novo.")) return true;
      const { error } = await P.sb.rpc("proc_portal_cancelar", { p_pessoa: p.id });
      if (error) P.toast(P.msgErro(error)); else { P.toast("Link cancelado."); await carregarPortal(p.id); }
      return true;
    }
    return false;
  };

  // ---------------- renovação automática (formulário do serviço) ----------------
  P.camposRenovacao = () => P.funcao("renovacao") ? [
    { id: "renovar", rotulo: "Renovação", tipo: "checkbox", texto: P.rot("Abrir sozinho o processo de renovação antes de vencer") },
    { id: "renovar_dias", rotulo: "Quantos dias antes", tipo: "number", passo: "1", ajuda: "Licença ambiental: em geral o pedido de renovação é feito 120 dias antes." },
  ] : [];

  // ---------------- recibo ----------------
  P.extRecebivel = (r) => r.situacao === "recebido" && P.funcao("recibo") ? ` <button type="button" class="link-botao" data-a="recibo" data-id="${r.id}">🧾 recibo</button>` : "";
  const extenso = (v) => {
    const n = Math.round(Number(v || 0) * 100); const reais = Math.floor(n / 100); const cent = n % 100;
    const U = [ "", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove" ];
    const D = [ "", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa" ];
    const C = [ "", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos" ];
    const ate999 = (x) => { if (!x) return ""; if (x === 100) return "cem"; const c = Math.floor(x / 100), r = x % 100; const p = [];
      if (c) p.push(C[c]); if (r) p.push(r < 20 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? " e " + U[r % 10] : "")); return p.join(" e "); };
    const grupos = (x) => { const mi = Math.floor(x / 1e6), mil = Math.floor((x % 1e6) / 1000), r = x % 1000; const p = [];
      if (mi) p.push(ate999(mi) + (mi === 1 ? " milhão" : " milhões")); if (mil) p.push(mil === 1 ? "mil" : ate999(mil) + " mil"); if (r) p.push(ate999(r));
      if (p.length < 2) return p[0] || "";
      const ultimo = p.pop();
      return p.join(" ") + (!r || r < 100 || r % 100 === 0 ? " e " : " ") + ultimo; };
    const partes = [];
    if (reais) partes.push(grupos(reais) + (reais === 1 ? " real" : " reais"));
    if (cent) partes.push(ate999(cent) + (cent === 1 ? " centavo" : " centavos"));
    return partes.join(" e ") || "zero reais";
  };
  function recibo(r) {
    const p = P.porId("projetos", r.projeto_id); const cli = P.clienteDe(p); const E = P.estado.escritorio;
    const valor = r.valor_recebido ?? r.valor;
    P.imprimir(`<div class="doc">${P.cabecalhoDoc()}
      <h1 class="doc-titulo">RECIBO</h1><p class="doc-valor">${esc(P.moeda(valor))}</p>
      <p class="doc-texto">Recebemos de <strong>${esc(cli?.nome || "—")}</strong>${cli?.documento ? `, ${cli.tipo === "pj" ? "CNPJ" : "CPF"} ${esc(cli.documento)}` : ""},
        a importância de <strong>${esc(P.moeda(valor))}</strong> (${esc(extenso(valor))}), referente a <strong>${esc(r.descricao)}</strong>
        ${p ? ` ${P.rot("do processo")} <strong>${esc(p.codigo)} — ${esc(p.titulo)}</strong>` : ""}${r.forma ? `, pago por ${esc(({ pix: "PIX", transferencia: "transferência", dinheiro: "dinheiro", boleto: "boleto", cartao: "cartão", cartao_credito: "cartão de crédito", cartao_debito: "cartão de débito", cheque: "cheque", deposito: "depósito" })[r.forma] || r.forma)}` : ""}${r.pagamento_info && window.SKLPagamento && window.SKLPagamento.resumo(r.pagamento_info, { publico: true }) ? ` (${esc(window.SKLPagamento.resumo(r.pagamento_info, { publico: true }))})` : ""}.</p>
      <p class="doc-texto">Para clareza, firmamos o presente recibo.</p>
      <p class="doc-local">${esc([ E.cidade, E.uf ].filter(Boolean).join("/") || "")}${E.cidade ? ", " : ""}${esc(new Date((r.recebido_em || P.hojeISO()) + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }))}.</p>
      <div class="doc-assinatura"><span></span>${esc(P.marcaAtual?.nome || E.nome)}${E.cnpj ? `<small>CNPJ ${esc(E.cnpj)}</small>` : ""}</div>
    </div>`);
  }

  // ---------------- agenda no celular ----------------
  P.extAgendaBarra = () => P.funcao("agenda_celular") ? `<button type="button" class="botao" data-agcel>📅 Agenda no celular</button>` : "";
  P.acaoAgenda = (e) => {
    if (!e.target.closest("[data-agcel]")) return false;
    agendaCelular();
    return true;
  };
  async function agendaCelular() {
    const { data: ativos } = await P.sb.from("proc_agenda_links").select("id, escopo, created_at, ultimo_uso_em").eq("escritorio_id", P.estado.escritorio.id)
      .eq("usuario_id", P.estado.usuario.id).is("revogado_em", null).limit(1);
    const ativo = ativos?.[0];
    const admin = P.estado.perm.papel === "administrador";
    const r = await P.form({ titulo: "Agenda no celular",
      subtitulo: "Seus compromissos, os dias de conferir pendência, prazos de exigência e vencimentos aparecem na agenda do Google ou do iPhone e se atualizam sozinhos.",
      campos: [
        ...(ativo ? [ { tipo: "titulo", rotulo: `Você já tem um link (desde ${P.dataBR(ativo.created_at)}${ativo.ultimo_uso_em ? ", atualizado pela agenda em " + P.dataHoraBR(ativo.ultimo_uso_em) : ""}). Gerar outro cancela o anterior.` } ] : []),
        ...(admin ? [ { id: "escopo", rotulo: "O que mostrar", tipo: "select", opcoes: [ [ "meus", "Só o que é meu" ], [ "todos", P.rot("Tudo do escritório") ] ], vazio: false } ] : []),
      ], valores: { escopo: "meus" }, salvarTexto: ativo ? "Gerar link novo" : "Gerar meu link",
      aoSalvar: async (v) => { const { data, error } = await P.sb.rpc("proc_agenda_gerar", { p_escritorio: P.estado.escritorio.id, p_escopo: v.escopo || "meus" }); if (error) throw error; return data; } });
    if (!r?.token) return;
    const ics = `${P.sb.supabaseUrl || window.SKL_PROC_CONFIG.supabase_url}/functions/v1/proc-agenda-ics?t=${r.token}`.replace(/^https?:\/\//, "");
    const google = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent("webcal://" + ics)}`;
    const d = document.createElement("dialog"); d.className = "form-dialog";
    d.innerHTML = `<div class="form-corpo"><header><h2>Colocar na agenda do celular</h2><p class="ajuda">Abra esta tela no celular e toque no botão da sua agenda. O link é só seu: não compartilhe.</p></header>
      <div class="form-campos">
        <div class="inteira agcel-botoes"><a class="botao-principal" href="${google}" target="_blank" rel="noopener">📅 Google Agenda (Android)</a>
          <a class="botao" href="webcal://${ics}">🍎 iPhone (Calendário)</a></div>
        <p class="ajuda inteira">Android: o Google Agenda abre; confirme em <b>Adicionar</b>. iPhone: toque em <b>Assinar</b>. Os itens chegam em alguns minutos e se atualizam sozinhos.</p>
        <label class="inteira">Endereço da agenda (para colar em outro aplicativo)<input readonly value="https://${ics}"></label>
      </div><footer><button type="button" class="botao" data-copiar>Copiar endereço</button><span class="espaco"></span><button type="button" class="botao-principal" data-fechar>Pronto</button></footer></div>`;
    document.body.appendChild(d);
    d.addEventListener("close", () => d.remove());
    d.querySelector("[data-fechar]").onclick = () => d.close();
    d.querySelector("[data-copiar]").onclick = async () => { try { await navigator.clipboard.writeText("https://" + ics); P.toast("Endereço copiado."); } catch { d.querySelector("input").select(); } };
    d.showModal();
  }

  // ---------------- ações (ficha do processo e financeiro) ----------------
  P.acaoExtra = async (a, id, p) => {
    switch (a) {
      case "novoDocCli": return formDocCli(id);
      case "editarDocCli": { const d = P.porId("servico_docs", id); return formDocCli(d.servico_id, d); }
      case "copiarDocs": { const s = P.porId("servicos", id); await navigator.clipboard?.writeText(textoDocs(s)); P.toast("Lista copiada."); return; }
      case "pedirDocs": {
        const s = P.porId("servicos", id); const pj = P.porId("projetos", s.projeto_id);
        return cobrar({ titulo: "Pedir documentos ao cliente", pessoa: P.clienteDe(pj), texto: textoDocs(s),
          aposEnviar: () => P.anotar(pj.id, "Pedidos ao cliente pelo WhatsApp: " + docsDo(s.id).filter((d) => d.situacao === "pendente").map((d) => d.nome).join(", "), s.id) });
      }
      case "cobrarPend": {
        const x = P.porId("pendencias", id); const pj = p || P.porId("projetos", x.projeto_id);
        const pe = contatoDaPendencia(x, pj); const nome = P.marcaAtual?.nome || P.estado.escritorio.nome;
        const texto = `Olá${pe ? ", " + (pe.apelido || pe.nome.split(" ")[0]) : ""}! Aqui é da ${nome}${P.rot(". Sobre o processo")} ${pj.codigo} (${pj.titulo}):\n\n${x.descricao}${x.prazo ? `\n\nO prazo é ${P.dataBR(x.prazo)}.` : ""}\n\nPode nos ajudar com isso? Obrigado!`;
        return cobrar({ titulo: "Cobrar pelo WhatsApp", pessoa: pe, texto, aposEnviar: () => P.anotar(pj.id, "Cobrado pelo WhatsApp: " + x.descricao, x.servico_id) });
      }
      case "recibo": return recibo(P.porId("recebiveis", id));
      default: return null;
    }
  };
})();
