// SKL Processos — Orçamentos: proposta com a marca do escritório (PDF), envio pelo WhatsApp e, quando o cliente aceita,
// vira processo com os serviços dos modelos e as parcelas a receber (RPC proc_orcamento_aceitar).
(() => {
  "use strict";
  const P = window.SKLProc; const { esc } = P;
  const SIT = { rascunho: "Rascunho", enviado: "Enviado", aceito: "Aceito", recusado: "Recusado" };
  let filtro = "abertos";

  const total = (o) => (o.itens || []).reduce((s, i) => s + Number(i.valor || 0), 0);
  const nomeCliente = (o) => P.porId("pessoas", o.cliente_id)?.nome || o.cliente_nome || "—";
  const nomeImovel = (o) => { const i = P.porId("imoveis", o.imovel_id); return i ? `${i.denominacao}${i.municipio ? " — " + i.municipio : ""}` : (o.imovel_texto || ""); };

  function render(el) {
    const pode = P.pode("editar_processos");
    const todos = (P.dados.orcamentos || []).slice().sort((a, b) => (b.numero || 0) - (a.numero || 0));
    const lista = todos.filter((o) => filtro === "todos" || (filtro === "abertos" ? [ "rascunho", "enviado" ].includes(o.situacao) : o.situacao === filtro));
    const somaAberto = todos.filter((o) => o.situacao === "enviado").reduce((s, o) => s + Number(o.valor_total || 0), 0);
    const aceitos = todos.filter((o) => o.situacao === "aceito").length; const decididos = todos.filter((o) => [ "aceito", "recusado" ].includes(o.situacao)).length;
    el.innerHTML = `<div class="barra-filtros"><select id="orcFiltro">${[ [ "abertos", "Em aberto" ], [ "aceito", "Aceitos" ], [ "recusado", "Recusados" ], [ "todos", "Todos" ] ]
        .map(([ v, t ]) => `<option value="${v}" ${v === filtro ? "selected" : ""}>${t}</option>`).join("")}</select>
      <span class="sub">${somaAberto ? `Aguardando resposta: <strong>${esc(P.moeda(somaAberto))}</strong>` : ""}${decididos ? ` · aceitos ${Math.round(100 * aceitos / decididos)}% dos respondidos` : ""}</span>
      <span class="espaco"></span>${pode ? `<button type="button" class="botao-principal" data-a="novo">+ Orçamento</button>` : ""}</div>
      <div class="cartao">${lista.length ? `<ul class="lista-itens">${lista.map((o) => `<li><div class="clicavel" data-a="abrir" data-id="${o.id}">
          <div class="titulo">${P.selo("Nº " + o.numero, "codigo")}${esc(o.titulo)}</div>
          <div class="sub">${esc(nomeCliente(o))}${nomeImovel(o) ? " · " + esc(nomeImovel(o)) : ""} · ${esc(P.moeda(o.valor_total))}${o.validade && [ "rascunho", "enviado" ].includes(o.situacao) ? ` · válido até ${esc(P.dataBR(o.validade))}` : ""}</div></div>
        <div class="quando">${P.selo(SIT[o.situacao], "orc-" + o.situacao)}
          <div class="mini-acoes"><button type="button" class="botao pequeno" data-a="pdf" data-id="${o.id}">📄 PDF</button>
          ${P.estado.perm.papel !== "consulta" && [ "rascunho", "enviado" ].includes(o.situacao) ? `<button type="button" class="botao pequeno zap" data-a="enviar" data-id="${o.id}">💬 Enviar</button>` : ""}
          ${pode && [ "rascunho", "enviado" ].includes(o.situacao) ? `<button type="button" class="botao pequeno" data-a="aceitar" data-id="${o.id}">✓ Aceito</button><button type="button" class="link-botao" data-a="recusar" data-id="${o.id}">recusado</button>` : ""}
          ${o.projeto_id ? `<button type="button" class="link-botao" data-a="proc" data-id="${o.projeto_id}">abrir o processo</button>` : ""}</div></div></li>`).join("")}</ul>`
        : P.vazio(filtro === "abertos" ? "Nenhum orçamento em aberto." : "Nada aqui.")}</div>`;
    el.querySelector("#orcFiltro").onchange = (e) => { filtro = e.target.value; render(el); };
    el.onclick = async (e) => {
      const b = e.target.closest("[data-a]"); if (!b) return;
      const o = P.porId("orcamentos", b.dataset.id);
      try {
        switch (b.dataset.a) {
          case "novo": return editar();
          case "abrir": return editar(o);
          case "pdf": return P.imprimir(documento(o));
          case "enviar": return enviar(o);
          case "aceitar": return aceitar(o);
          case "recusar": if (confirm("Marcar como recusado?")) { await P.salvar("orcamentos", { id: o.id, version: o.version, situacao: "recusado" }); P.redesenhar(); } return;
          case "proc": return P.abrirProjeto(b.dataset.id);
        }
      } catch (err) { P.toast(P.msgErro(err)); }
    };
  }

  // ---------------- editor (diálogo próprio: serviços e parcelas em linhas) ----------------
  function editar(o) {
    const pode = P.pode("editar_processos") && (!o || [ "rascunho", "enviado" ].includes(o.situacao));
    const modelos = (P.dados.modelos || []).filter((m) => m.ativo).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    const v = o ? JSON.parse(JSON.stringify(o)) : { titulo: "", itens: [ { modelo_id: "", descricao: "", valor: null } ], parcelas: [],
      validade: P.somarDias(P.hojeISO(), 15), prazo_texto: "", condicoes: P.estado.escritorio.config?.orcamento_condicoes || "", situacao: "rascunho" };
    const d = document.createElement("dialog"); d.className = "form-dialog orc-dialog";
    const opPes = P.opPessoas(); const opIm = P.opImoveis();
    const linhaItem = (it, i) => `<div class="orc-linha" data-i="${i}">
      <select data-c="modelo_id" ${pode ? "" : "disabled"}><option value="">Serviço avulso (sem modelo)</option>${modelos.map((m) => `<option value="${m.id}" ${m.id === it.modelo_id ? "selected" : ""}>${esc(m.nome)}</option>`).join("")}</select>
      <input data-c="descricao" placeholder="Descrição (em branco = nome do modelo)" value="${esc(it.descricao || "")}" ${pode ? "" : "disabled"}>
      <input data-c="valor" type="number" step="0.01" placeholder="Valor R$" value="${it.valor ?? ""}" ${pode ? "" : "disabled"}>
      ${pode ? `<button type="button" class="x" data-rm="itens" data-i="${i}" title="Tirar">×</button>` : ""}</div>`;
    const linhaParc = (pa, i) => `<div class="orc-linha parc" data-i="${i}">
      <input data-c="descricao" placeholder="Ex.: Entrada, Entrega da planta" value="${esc(pa.descricao || "")}" ${pode ? "" : "disabled"}>
      <input data-c="valor" type="number" step="0.01" placeholder="Valor R$" value="${pa.valor ?? ""}" ${pode ? "" : "disabled"}>
      <input data-c="vencimento" type="date" value="${esc(pa.vencimento || "")}" ${pode ? "" : "disabled"} title="Vencimento (opcional)">
      ${pode ? `<button type="button" class="x" data-rm="parcelas" data-i="${i}" title="Tirar">×</button>` : ""}</div>`;
    const desenhar = () => {
      const soma = total(v);
      d.innerHTML = `<form class="form-corpo" method="dialog"><header><h2>${o ? `Orçamento nº ${o.numero}` : "Novo orçamento"}</h2><p class="ajuda">${o ? esc(SIT[o.situacao]) : "Monte a proposta; depois gere o PDF ou mande pelo WhatsApp."}</p></header>
        <div class="form-campos">
          <label class="inteira">Título *<input data-f="titulo" value="${esc(v.titulo)}" placeholder="Ex.: Georreferenciamento e CAR — Fazenda Boa Vista" ${pode ? "" : "disabled"}></label>
          <label>Cliente<select data-f="cliente_id" ${pode ? "" : "disabled"}><option value="">Cliente novo (escrever ao lado)</option>${P.opcoesHtml({ vazio: false }, opPes, v.cliente_id)}</select></label>
          <label>Nome do cliente novo<input data-f="cliente_nome" value="${esc(v.cliente_nome || "")}" placeholder="Nome" ${pode && !v.cliente_id ? "" : "disabled"}></label>
          <label>Imóvel<select data-f="imovel_id" ${pode ? "" : "disabled"}><option value="">Não cadastrado (escrever ao lado)</option>${P.opcoesHtml({ vazio: false }, opIm, v.imovel_id)}</select></label>
          <label>Imóvel não cadastrado<input data-f="imovel_texto" value="${esc(v.imovel_texto || "")}" placeholder="Ex.: Sítio São José, Juscimeira" ${pode && !v.imovel_id ? "" : "disabled"}></label>
          <label>Celular do cliente novo<input data-f="cliente_contato" type="tel" value="${esc(v.cliente_contato || "")}" ${pode && !v.cliente_id ? "" : "disabled"}></label>
          <div class="inteira"><h3 class="form-secao">Serviços</h3>${v.itens.map(linhaItem).join("")}
            ${pode ? `<button type="button" class="link-botao" data-add="itens">+ Serviço</button>` : ""}<p class="orc-total">Total: <strong>${esc(P.moeda(soma))}</strong></p></div>
          <label>Prazo de execução<input data-f="prazo_texto" value="${esc(v.prazo_texto || "")}" placeholder="Ex.: 60 dias após os documentos" ${pode ? "" : "disabled"}></label>
          <label>Válido até<input data-f="validade" type="date" value="${esc(v.validade || "")}" ${pode ? "" : "disabled"}></label>
          <div class="inteira"><h3 class="form-secao">Pagamento</h3>${v.parcelas.map(linhaParc).join("")}
            ${pode ? `<button type="button" class="link-botao" data-add="parcelas">+ Parcela</button>
              <button type="button" class="link-botao" data-dividir="50">dividir 50% entrada + 50% na entrega</button>
              <button type="button" class="link-botao" data-dividir="3">dividir em 3</button>` : ""}
            ${v.parcelas.length && Math.abs(v.parcelas.reduce((s, x) => s + Number(x.valor || 0), 0) - soma) > 0.01 ? `<p class="txt-alerta">A soma das parcelas (${esc(P.moeda(v.parcelas.reduce((s, x) => s + Number(x.valor || 0), 0)))}) é diferente do total.</p>` : ""}</div>
          <label class="inteira">Condições e observações para o cliente<textarea data-f="condicoes" rows="3" ${pode ? "" : "disabled"}>${esc(v.condicoes || "")}</textarea></label>
          <label class="inteira">Anotação interna (não vai no PDF)<textarea data-f="observacoes" rows="2" ${pode ? "" : "disabled"}>${esc(v.observacoes || "")}</textarea></label>
        </div>
        <p class="erro" hidden></p>
        <footer>${o && P.estado.perm.papel === "administrador" && o.situacao !== "aceito" ? `<button type="button" class="link-botao perigo" data-f="excluir">Excluir</button>` : ""}<span class="espaco"></span>
          <button type="button" class="botao" data-f="fechar">${pode ? "Cancelar" : "Fechar"}</button>${pode ? `<button type="submit" class="botao-principal">Salvar</button>` : ""}</footer></form>`;
    };
    const ler = () => {
      d.querySelectorAll("[data-f]").forEach((c) => { if (c.tagName !== "BUTTON") v[c.dataset.f] = c.value; });
      for (const tipo of [ "itens", "parcelas" ]) {
        const linhas = [ ...d.querySelectorAll(tipo === "itens" ? ".orc-linha:not(.parc)" : ".orc-linha.parc") ];
        v[tipo] = linhas.map((l) => { const x = {}; l.querySelectorAll("[data-c]").forEach((c) => { x[c.dataset.c] = c.type === "number" ? (c.value === "" ? null : Number(c.value)) : c.value; }); return x; });
      }
    };
    desenhar();
    document.body.appendChild(d);
    d.addEventListener("close", () => d.remove());
    d.addEventListener("change", (e) => { if (e.target.matches("[data-f=cliente_id],[data-f=imovel_id],[data-c=valor],[data-c=modelo_id]")) { ler(); desenhar(); } });
    d.addEventListener("click", (e) => {
      const add = e.target.closest("[data-add]"); const rm = e.target.closest("[data-rm]"); const div = e.target.closest("[data-dividir]");
      if (add) { ler(); v[add.dataset.add].push({}); desenhar(); }
      if (rm) { ler(); v[rm.dataset.rm].splice(Number(rm.dataset.i), 1); desenhar(); }
      if (div) {
        ler(); const t = total(v);
        if (div.dataset.dividir === "50") v.parcelas = [ { descricao: "Entrada (50%)", valor: Math.round(t * 50) / 100, vencimento: P.hojeISO() }, { descricao: "Na entrega (50%)", valor: Math.round(t * 100 - Math.round(t * 50)) / 100 } ];
        else { const p3 = Math.floor(t * 100 / 3) / 100; v.parcelas = [ 1, 2, 3 ].map((n) => ({ descricao: `Parcela ${n}/3`, valor: n === 3 ? Math.round((t - 2 * p3) * 100) / 100 : p3, vencimento: P.somarDias(P.hojeISO(), 30 * (n - 1)) })); }
        desenhar();
      }
      if (e.target.closest("[data-f=fechar]")) d.close();
      if (e.target.closest("[data-f=excluir]") && confirm("Excluir este orçamento?")) P.excluir("orcamentos", o.id, [ "orcamentos" ]).then(() => { d.close(); P.redesenhar(); }).catch((err) => P.toast(P.msgErro(err)));
    });
    d.addEventListener("submit", async (e) => {
      e.preventDefault(); ler();
      const erro = d.querySelector(".erro");
      try {
        if (!v.titulo.trim()) throw new Error("Escreva o título.");
        if (!v.cliente_id && !String(v.cliente_nome || "").trim()) throw new Error("Escolha o cliente ou escreva o nome do cliente novo.");
        const itens = v.itens.filter((i) => i.modelo_id || i.descricao || i.valor).map((i) => ({ modelo_id: i.modelo_id || null, descricao: i.descricao || P.porId("modelos", i.modelo_id)?.nome || "", valor: Number(i.valor || 0) }));
        if (!itens.length) throw new Error("Coloque pelo menos um serviço.");
        const dados = { titulo: v.titulo.trim(), cliente_id: v.cliente_id || null, cliente_nome: v.cliente_id ? null : v.cliente_nome, cliente_contato: v.cliente_id ? null : v.cliente_contato,
          imovel_id: v.imovel_id || null, imovel_texto: v.imovel_id ? null : v.imovel_texto, itens, valor_total: itens.reduce((s, i) => s + i.valor, 0),
          parcelas: v.parcelas.filter((x) => x.descricao || x.valor), prazo_texto: v.prazo_texto, validade: v.validade || null, condicoes: v.condicoes, observacoes: v.observacoes,
          id: o?.id, version: o?.version };
        await P.salvar("orcamentos", dados); d.close(); P.toast("Orçamento salvo."); P.redesenhar();
      } catch (err) { erro.textContent = P.msgErro(err); erro.hidden = false; }
    });
    d.showModal();
  }

  // ---------------- documento (PDF pela impressão) ----------------
  function documento(o) {
    const linhas = (o.itens || []).map((i) => {
      const m = P.porId("modelos", i.modelo_id);
      const etapas = (m?.etapas || []).map((e) => e.nome);
      return `<tr><td><strong>${esc(i.descricao || m?.nome || "Serviço")}</strong>${etapas.length ? `<br><small>Inclui: ${esc(etapas.join(" · "))}</small>` : ""}</td><td class="num">${esc(P.moeda(i.valor))}</td></tr>`;
    }).join("");
    const parc = (o.parcelas || []).map((x) => `<tr><td>${esc(x.descricao || "Parcela")}</td><td>${esc(x.vencimento ? P.dataBR(x.vencimento) : "")}</td><td class="num">${esc(P.moeda(x.valor))}</td></tr>`).join("");
    const E = P.estado.escritorio; const cli = P.porId("pessoas", o.cliente_id);
    const docs = [ ...new Set((o.itens || []).flatMap((i) => P.porId("modelos", i.modelo_id)?.documentos || [])) ];
    return `<div class="doc">${P.cabecalhoDoc()}
      <div class="doc-linha"><h1 class="doc-titulo">ORÇAMENTO Nº ${esc(o.numero)}</h1><span>${esc(new Date().toLocaleDateString("pt-BR"))}</span></div>
      <table class="doc-dados"><tr><th>Cliente</th><td>${esc(nomeCliente(o))}${cli?.documento ? ` · ${esc(cli.documento)}` : ""}</td></tr>
        ${nomeImovel(o) ? `<tr><th>Imóvel</th><td>${esc(nomeImovel(o))}</td></tr>` : ""}<tr><th>Assunto</th><td>${esc(o.titulo)}</td></tr></table>
      <h2 class="doc-sub">Serviços</h2><table class="doc-tabela"><thead><tr><th>Descrição</th><th class="num">Valor</th></tr></thead><tbody>${linhas}</tbody>
        <tfoot><tr><th>Total</th><th class="num">${esc(P.moeda(o.valor_total))}</th></tr></tfoot></table>
      ${o.prazo_texto ? `<p><strong>Prazo de execução:</strong> ${esc(o.prazo_texto)}</p>` : ""}
      ${parc ? `<h2 class="doc-sub">Forma de pagamento</h2><table class="doc-tabela"><thead><tr><th>Parcela</th><th>Vencimento</th><th class="num">Valor</th></tr></thead><tbody>${parc}</tbody></table>` : ""}
      ${o.condicoes ? `<h2 class="doc-sub">Condições</h2><p class="doc-texto">${esc(o.condicoes).replace(/\n/g, "<br>")}</p>` : ""}
      ${docs.length ? `<h2 class="doc-sub">Documentos que vamos precisar</h2><ul class="doc-lista">${docs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${o.validade ? `<p class="doc-validade">Proposta válida até ${esc(P.dataBR(o.validade))}.</p>` : ""}
      <div class="doc-assinaturas"><div class="doc-assinatura"><span></span>${esc(P.marcaAtual?.nome || E.nome)}</div>
        <div class="doc-assinatura"><span></span>De acordo: ${esc(nomeCliente(o))}</div></div></div>`;
  }

  async function enviar(o) {
    const cli = P.porId("pessoas", o.cliente_id); const nome = P.marcaAtual?.nome || P.estado.escritorio.nome;
    const texto = `Olá${cli ? ", " + (cli.apelido || cli.nome.split(" ")[0]) : o.cliente_nome ? ", " + o.cliente_nome.split(" ")[0] : ""}! Segue o orçamento nº ${o.numero} da ${nome}:\n\n`
      + `${o.titulo}\n` + (o.itens || []).map((i) => `• ${i.descricao}: ${P.moeda(i.valor)}`).join("\n")
      + `\n\nTotal: ${P.moeda(o.valor_total)}` + (o.prazo_texto ? `\nPrazo: ${o.prazo_texto}` : "") + (o.validade ? `\nVálido até ${P.dataBR(o.validade)}.` : "")
      + `\n\nQualquer dúvida estamos à disposição.`;
    const r = await P.form({ titulo: `Enviar o orçamento nº ${o.numero}`, subtitulo: "Para mandar o PDF junto: toque em 📄 PDF, salve e anexe na conversa.",
      campos: [ { id: "numero", rotulo: "Celular / WhatsApp", tipo: "tel" }, { id: "texto", rotulo: "Mensagem", tipo: "textarea", linhas: 10, largura: "inteira" } ],
      valores: { numero: cli?.celular || o.cliente_contato || "", texto }, salvarTexto: "💬 Abrir no WhatsApp", aoSalvar: (v) => v });
    if (!r) return;
    P.abrirWhatsApp(r.numero, r.texto);
    if (o.situacao === "rascunho") { await P.salvar("orcamentos", { id: o.id, version: o.version, situacao: "enviado" }); P.redesenhar(); }
  }

  async function aceitar(o) {
    const r = await P.form({ titulo: `Orçamento nº ${o.numero} aceito`, subtitulo: "O processo é aberto com os serviços do orçamento" + (P.pode("gerir_financeiro") ? " e as parcelas a receber." : ". As parcelas ficam para quem cuida do financeiro."),
      campos: [ { id: "responsavel_id", rotulo: "Responsável pelo processo", tipo: "select", opcoes: P.opEquipe, vazio: false },
        { id: "pasta", rotulo: "Pasta do processo (opcional)", largura: "inteira" } ],
      valores: { responsavel_id: P.estado.usuario.id }, salvarTexto: "Abrir o processo",
      aoSalvar: async (v) => { const { data, error } = await P.sb.rpc("proc_orcamento_aceitar", { p_id: o.id, p_dados: v }); if (error) throw error; return data; } });
    if (!r?.id) return;
    await P.carregar();
    P.toast(`Processo ${r.codigo} aberto.`);
    P.abrirProjeto(r.id);
  }

  P.pagina("orcamentos", { titulo: "Orçamentos", render });
})();
