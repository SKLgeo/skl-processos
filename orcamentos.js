// SKL Processos — Orçamentos: proposta com a marca do escritório (PDF), envio pelo WhatsApp e, quando o cliente aceita,
// vira processo com os serviços dos modelos e as parcelas a receber (RPC proc_orcamento_aceitar).
(() => {
  "use strict";
  const P = window.SKLProc; const { esc } = P;
  const SIT = { rascunho: "Rascunho", enviado: "Enviado", aceito: "Aceito", recusado: "Recusado" };
  let filtro = "abertos";

  const r2 = (x) => Math.round(Number(x || 0) * 100) / 100;
  // ---------- orçamento calculado (segmentos com o catálogo de preços: calhas, planejados, eventos) ----------
  const valorLinha = (l) => (l.preco_final != null && l.preco_final !== "") ? Number(l.preco_final) : Number(l.preco_calc || 0);
  function calcular(v) {
    const C = v.calculo; const ctx = { convidados: Number(v.convidados) || 0, canal: C.canal };
    let sub = 0, custo = 0;
    C.linhas = C.linhas.map((l) => {
      if (!l.produto_id && !l.item_id && !l.peca_id) return { ...l, componentes: [], preco_calc: 0, custo: 0 };
      const r = P.Calc.linha(l, ctx);
      const pr = l.produto_id ? P.porId("produtos", l.produto_id) : null; const it = l.item_id ? P.porId("catalogo", l.item_id) : null; const p3 = l.peca_id ? P.porId("i3d_pecas", l.peca_id) : null;
      const x = { ...l, descricao: pr?.nome || it?.nome || (p3 ? p3.nome + (l.cor ? " — " + l.cor : "") : "") || l.descricao || "", descricao_cliente: pr?.descricao || p3?.descricao || "", unidade: pr?.unidade || it?.unidade || (p3 ? "un" : "") || l.unidade || "",
        componentes: r.componentes, custo: r.custo, preco_calc: r.preco, ...(l.peca_id ? { desconto: r.desconto || 0 } : {}) };
      sub += valorLinha(x); custo += r.custo; return x;
    });
    C.subtotal = r2(sub); C.custo_total = r2(custo);
    C.total = r2(sub + Number(C.frete || 0) - Number(C.desconto || 0));
    C.taxas = P.segI3D?.() ? P.I3D.taxas(C.total, C.linhas.reduce((s, l) => s + (l.peca_id ? Number(l.quantidade || 0) : 0), 0), C.canal) : 0;
    C.lucro = r2(C.total - C.custo_total - C.taxas);
    return C.total;
  }
  const total = (o) => o.calculo ? calcular(o) : (o.itens || []).reduce((s, i) => s + Number(i.valor || 0), 0);
  const medidaTxt = (l) => { const un = P.R.unidadeItem?.[l.unidade] || l.unidade || ""; const m = l.medida ? `${P.numero(l.medida)} ${un}` : "";
    return [ m, Number(l.quantidade || 1) !== 1 ? `× ${P.numero(l.quantidade)}` : "" ].filter(Boolean).join(" "); };
  const fotoDe = (l) => l.peca_id ? (P.i3dFotoUrl?.(P.porId("i3d_pecas", l.peca_id)?.fotos?.[0]) || "") : P.fotoUrl?.(l.produto_id ? P.porId("produtos", l.produto_id)?.foto : l.item_id ? P.porId("catalogo", l.item_id)?.foto : "") || "";
  const nomeCliente = (o) => P.porId("pessoas", o.cliente_id)?.nome || o.cliente_nome || "—";
  const nomeImovel = (o) => { const i = P.porId("imoveis", o.imovel_id); return i ? `${i.denominacao}${i.municipio ? " — " + i.municipio : ""}` : (o.imovel_texto || ""); };

  function render(el, param) {
    if (param?.orcamento) { const o = P.porId("orcamentos", param.orcamento); P.estado.param = null; if (o) setTimeout(() => editar(o), 0); }
    const pode = P.pode("editar_processos"); const lk = P.OrcLink?.ligado(); if (lk) P.OrcLink.conferir().catch(() => {});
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
          <div class="sub">${esc(nomeCliente(o))}${nomeImovel(o) ? " · " + esc(nomeImovel(o)) : ""} · ${esc(P.moeda(o.valor_total))}${o.validade && [ "rascunho", "enviado" ].includes(o.situacao) ? ` · válido até ${esc(P.dataBR(o.validade))}` : ""}</div>${lk ? P.OrcLink.selo(o) : ""}</div>
        <div class="quando">${P.selo(SIT[o.situacao], "orc-" + o.situacao)}
          <div class="mini-acoes"><button type="button" class="botao pequeno" data-a="pdf" data-id="${o.id}">📄 PDF</button>
          ${P.estado.perm.papel !== "consulta" && [ "rascunho", "enviado" ].includes(o.situacao) ? `<button type="button" class="botao pequeno zap" data-a="enviar" data-id="${o.id}">💬 Enviar</button>` : ""}
          ${lk && pode && [ "rascunho", "enviado" ].includes(o.situacao) ? `<button type="button" class="link-botao" data-a="link" data-id="${o.id}">🔗 link</button>` : ""}
          ${pode && [ "rascunho", "enviado" ].includes(o.situacao) ? `<button type="button" class="botao pequeno" data-a="aceitar" data-id="${o.id}">✓ Aceito</button><button type="button" class="link-botao" data-a="recusar" data-id="${o.id}">recusado</button>` : ""}
          ${o.projeto_id ? `<button type="button" class="link-botao" data-a="proc" data-id="${o.projeto_id}">${P.rot("abrir o processo")}</button>` : ""}</div></div></li>`).join("")}</ul>`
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
          case "enviar": return await enviar(o);
          case "link": return await copiarLink(o);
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
    const usados = new Set([ o?.calculo?.modelo_id, ...(o?.itens || []).map((i) => i.modelo_id) ].filter(Boolean)); // o que já está no orçamento continua na lista
    const modelos = P.modelosDoRamo(); for (const id of usados) { const m = P.porId("modelos", id); if (m && !modelos.includes(m)) modelos.push(m); }
    const v = o ? JSON.parse(JSON.stringify(o)) : { titulo: "", itens: [ { modelo_id: "", descricao: "", valor: null } ], parcelas: [],
      validade: P.somarDias(P.hojeISO(), 15), prazo_texto: "", condicoes: P.estado.escritorio.config?.orcamento_condicoes || "", situacao: "rascunho" };
    // segmento com preços: orçamento novo já nasce calculado (o antigo, sem cálculo, continua como era)
    if (!o && P.segCalculo?.()) Object.assign(v, { itens: [], calculo: { linhas: [ { quantidade: 1 } ], frete: 0, desconto: 0 }, data_inicio: "", data_fim: "", convidados: "" });
    if (v.calculo) { v.modelo_id = v.calculo.modelo_id || ""; calcular(v); }
    const semImoveis = P.segOculta?.("imoveis");
    const prods = (P.dados.produtos || []).filter((p) => p.ativo).sort((a, b) => (a.ordem - b.ordem) || a.nome.localeCompare(b.nome, "pt-BR"));
    const itensCat = (P.dados.catalogo || []).filter((i) => i.ativo).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    const vc = P.verCusto?.();
    const pecas3 = P.segI3D?.() ? (P.dados.i3d_pecas || []).filter((p) => p.ativo).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")) : [];
    const blocoCalculo = () => {
      const C = v.calculo; const dis = pode ? "" : "disabled";
      const ini = v.data_inicio || null, fim = v.data_fim || null;
      const linhas = C.linhas.map((l, i) => {
        const ref = l.produto_id ? "p:" + l.produto_id : l.item_id ? "i:" + l.item_id : l.peca_id ? "c:" + l.peca_id : "";
        const un = P.R.unidadeItem?.[l.unidade] || l.unidade || "medida";
        const alug = (l.componentes || []).filter((c) => c.tipo === "aluguel").map((c) => {
          const it = P.porId("catalogo", c.item_id); const oc = P.Calc.ocupacao(c.item_id, ini, fim, o?.id); const est = Number(it?.estoque || 0);
          return { c, est, oc, livre: est - oc.reservado }; });
        return `<div class="orc-linha calc" data-i="${i}">
          <select data-k="ref" ${dis}><option value="">— escolha o produto —</option>
            ${pecas3.length || l.peca_id ? `<optgroup label="Peças 3D">${l.peca_id && !pecas3.some((p) => p.id === l.peca_id) ? `<option value="c:${l.peca_id}" selected>${esc(l.descricao || "Peça")}</option>` : ""}${pecas3.map((p) => `<option value="c:${p.id}" ${ref === "c:" + p.id ? "selected" : ""}>${esc(p.nome)}</option>`).join("")}</optgroup>` : ""}
            ${prods.length ? `<optgroup label="Produtos">${prods.map((p) => `<option value="p:${p.id}" ${ref === "p:" + p.id ? "selected" : ""}>${esc(p.nome)}</option>`).join("")}</optgroup>` : ""}
            ${itensCat.length ? `<optgroup label="Item avulso do catálogo">${itensCat.map((it) => `<option value="i:${it.id}" ${ref === "i:" + it.id ? "selected" : ""}>${esc(it.nome)}</option>`).join("")}</optgroup>` : ""}</select>
          ${l.peca_id ? `<input data-k="cor" placeholder="Cor" title="Cor" maxlength="60" value="${esc(l.cor || "")}" ${dis}>` : `<input data-k="medida" type="number" step="any" min="0" placeholder="${esc(un)}" title="Medida (${esc(un)})" value="${l.medida ?? ""}" ${dis}>`}
          <input data-k="quantidade" type="number" step="any" min="0" title="Quantidade (quantas vezes)" value="${l.quantidade ?? 1}" ${dis}>
          <input data-k="preco_final" type="number" step="0.01" title="Valor final da linha (em branco = calculado)" placeholder="${esc(P.moeda(l.preco_calc || 0))}" value="${l.preco_final ?? ""}" ${dis}>
          ${pode ? `<button type="button" class="x" data-rmc="${i}" title="Tirar">×</button>` : ""}</div>
          ${ref ? `<div class="orc-calc-info">${fotoDe(l) ? `<img class="orc-calc-foto" src="${esc(fotoDe(l))}" alt="">` : ""}<span>${esc(un)} · calculado: <strong>${esc(P.moeda(l.preco_calc))}</strong>${vc ? ` · custo ${esc(P.moeda(l.custo))}` : ""}${l.preco_final != null && l.preco_final !== "" ? " · <em>valor ajustado</em>" : ""}${l.desconto ? ` · já com ${esc(P.numero(l.desconto))}% de desconto por quantidade` : ""}</span>
            ${l.peca_id ? "" : `<details><summary>ver os ${(l.componentes || []).length} itens da conta</summary><ul>${(l.componentes || []).map((c) => `<li>${esc(P.numero(c.qtd))} ${esc(P.R.unidadeItem?.[c.unidade] || c.unidade)} — ${esc(c.nome)}: ${esc(P.moeda(c.preco))}</li>`).join("")}</ul></details>`}
            ${alug.map((f) => f.c.qtd > f.livre ? `<span class="txt-alerta">⚠ ${esc(f.c.nome)}: precisa de ${f.c.qtd}, ${Math.max(0, f.livre) === 1 ? "livre" : "livres"} ${Math.max(0, f.livre)} de ${f.est}${ini ? " nesta data" : ""}${f.oc.proposta ? ` (+${f.oc.proposta} em outras propostas)` : ""}</span>`
              : ini ? `<span class="sub">✓ ${esc(f.c.nome)}: ${f.livre} ${f.livre === 1 ? "livre" : "livres"} de ${f.est} nesta data${f.oc.proposta ? ` (${f.oc.proposta} em outras propostas)` : ""}</span>` : "").join("")}</div>` : ""}`;
      }).join("");
      return `<div class="inteira"><h3 class="form-secao">Itens do orçamento</h3>
        ${P.segI3D?.() ? `<label>Canal da venda (define a taxa e o preço)<select data-kc="canal" ${dis}>${P.I3D.canais().map((k) => `<option value="${esc(k.id)}" ${k.id === (C.canal || "direto") ? "selected" : ""}>${esc(k.nome)}</option>`).join("")}</select></label>` : ""}
        <p class="ajuda">Escolha o produto e digite a medida: o sistema calcula. Para ajustar uma linha, escreva o valor final dela.</p>
        <div class="orc-calc-cab"><span>Produto</span><span>Medida</span><span>Qtd</span><span>Valor final</span></div>
        ${linhas}
        ${pode ? `<button type="button" class="link-botao" data-addc>+ Linha</button>` : ""}
        ${!prods.length && !itensCat.length ? `<p class="txt-alerta">Cadastre os preços primeiro (menu ${esc(P.nomeTela("catalogo"))}).</p>` : ""}
        <div class="orc-calc-tot">
          <label>Frete / deslocamento (R$)<input data-kc="frete" type="number" step="0.01" value="${C.frete || ""}" ${dis}></label>
          <label>Desconto (R$)<input data-kc="desconto" type="number" step="0.01" value="${C.desconto || ""}" ${dis}></label>
          <p class="orc-total">Total: <strong>${esc(P.moeda(C.total))}</strong>${vc ? `<br><small>Custo ${esc(P.moeda(C.custo_total))}${C.taxas ? ` · taxas e imposto ${esc(P.moeda(C.taxas))}` : ""} · lucro ${esc(P.moeda(C.lucro))}${C.total ? ` (${Math.round(100 * C.lucro / C.total)}%)` : ""}</small>` : ""}</p></div>
        <label>Etapas quando for aceito<select data-f="modelo_id" ${dis}><option value="">(as do produto da 1ª linha)</option>${modelos.map((m) => `<option value="${m.id}" ${m.id === v.modelo_id ? "selected" : ""}>${esc(m.nome)}</option>`).join("")}</select></label></div>`;
    };
    const d = document.createElement("dialog"); d.className = "form-dialog orc-dialog";
    const opPes = P.opPessoas(); const opIm = P.opImoveis();
    const linhaItem = (it, i) => `<div class="orc-linha ${modelos.length ? "" : "sem-modelo"}" data-i="${i}">
      ${modelos.length ? `<select data-c="modelo_id" ${pode ? "" : "disabled"}><option value="">Serviço avulso (sem modelo)</option>${modelos.map((m) => `<option value="${m.id}" ${m.id === it.modelo_id ? "selected" : ""}>${esc(m.nome)}</option>`).join("")}</select>` : `<input type="hidden" data-c="modelo_id" value="">`}
      <input data-c="descricao" placeholder="${modelos.length ? "Descrição (em branco = nome do modelo)" : "Descrição"}" value="${esc(it.descricao || "")}" ${pode ? "" : "disabled"}>
      <input data-c="valor" type="number" step="0.01" placeholder="Valor R$" value="${it.valor ?? ""}" ${pode ? "" : "disabled"}>
      ${pode ? `<button type="button" class="x" data-rm="itens" data-i="${i}" title="Tirar">×</button>` : ""}</div>`;
    const linhaParc = (pa, i) => `<div class="orc-linha parc" data-i="${i}">
      <input data-c="descricao" placeholder="${esc(P.ex("parcela"))}" value="${esc(pa.descricao || "")}" ${pode ? "" : "disabled"}>
      <input data-c="valor" type="number" step="0.01" placeholder="Valor R$" value="${pa.valor ?? ""}" ${pode ? "" : "disabled"}>
      <input data-c="vencimento" type="date" value="${esc(pa.vencimento || "")}" ${pode ? "" : "disabled"} title="Vencimento (opcional)">
      ${pode ? `<button type="button" class="x" data-rm="parcelas" data-i="${i}" title="Tirar">×</button>` : ""}</div>`;
    const desenhar = () => {
      const soma = total(v);
      d.innerHTML = `<form class="form-corpo" method="dialog"><header><h2>${o ? `Orçamento nº ${o.numero}` : "Novo orçamento"}</h2><p class="ajuda">${o ? esc(SIT[o.situacao]) : "Monte a proposta; depois gere o PDF ou mande pelo WhatsApp."}</p></header>
        <div class="form-campos">
          <label class="inteira">Título *<input data-f="titulo" value="${esc(v.titulo)}" placeholder="${esc(P.ex("titulo"))}" ${pode ? "" : "disabled"}></label>
          <label>Cliente<select data-f="cliente_id" ${pode ? "" : "disabled"}><option value="">Cliente novo (escrever ao lado)</option>${P.opcoesHtml({ vazio: false }, opPes, v.cliente_id)}</select></label>
          <label>Nome do cliente novo<input data-f="cliente_nome" value="${esc(v.cliente_nome || "")}" placeholder="Nome" ${pode && !v.cliente_id ? "" : "disabled"}></label>
          ${semImoveis ? `<label class="inteira">Endereço / local<input data-f="imovel_texto" value="${esc(v.imovel_texto || "")}" placeholder="${esc(P.ex("local"))}" ${pode ? "" : "disabled"}></label>` : `<label>${P.rot("Imóvel")}<select data-f="imovel_id" ${pode ? "" : "disabled"}><option value="">Não cadastrado (escrever ao lado)</option>${P.opcoesHtml({ vazio: false }, opIm, v.imovel_id)}</select></label>
          <label>${P.rot("Imóvel não cadastrado")}<input data-f="imovel_texto" value="${esc(v.imovel_texto || "")}" placeholder="${esc(P.ex("local"))}" ${pode && !v.imovel_id ? "" : "disabled"}></label>`}
          <label>Celular do cliente novo<input data-f="cliente_contato" type="tel" value="${esc(v.cliente_contato || "")}" ${pode && !v.cliente_id ? "" : "disabled"}></label>
          ${v.calculo && P.seg?.().datas ? `<label>Data do evento<input data-f="data_inicio" type="date" value="${esc(v.data_inicio || "")}" ${pode ? "" : "disabled"}></label>
            <label>Até (se for mais de um dia)<input data-f="data_fim" type="date" value="${esc(v.data_fim || "")}" ${pode ? "" : "disabled"}></label>
            <label>Convidados<input data-f="convidados" type="number" step="1" min="0" value="${esc(v.convidados ?? "")}" ${pode ? "" : "disabled"}></label>` : ""}
          ${v.calculo ? blocoCalculo() : `<div class="inteira"><h3 class="form-secao">Serviços</h3>${v.itens.map(linhaItem).join("")}
            ${pode ? `<button type="button" class="link-botao" data-add="itens">+ Serviço</button>` : ""}<p class="orc-total">Total: <strong>${esc(P.moeda(soma))}</strong></p></div>`}
          <label>Prazo de execução<input data-f="prazo_texto" value="${esc(v.prazo_texto || "")}" placeholder="${esc(P.ex("prazo"))}" ${pode ? "" : "disabled"}></label>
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
        const linhas = [ ...d.querySelectorAll(tipo === "itens" ? ".orc-linha:not(.parc):not(.calc):not(.comp)" : ".orc-linha.parc") ];
        v[tipo] = linhas.map((l) => { const x = {}; l.querySelectorAll("[data-c]").forEach((c) => { x[c.dataset.c] = c.type === "number" ? (c.value === "" ? null : Number(c.value)) : c.value; }); return x; });
      }
    };
    const lerCalc = () => {
      if (!v.calculo) return;
      const C = v.calculo;
      C.linhas = [ ...d.querySelectorAll(".orc-linha.calc") ].map((row) => {
        const ant = C.linhas[Number(row.dataset.i)] || {};
        const ref = row.querySelector("[data-k=ref]").value; const num = (k) => { const x = row.querySelector(`[data-k=${k}]`)?.value ?? ""; return x === "" ? null : Number(x); };
        const l = { produto_id: ref.startsWith("p:") ? ref.slice(2) : null, item_id: ref.startsWith("i:") ? ref.slice(2) : null, ...(ref.startsWith("c:") ? { peca_id: ref.slice(2), cor: row.querySelector("[data-k=cor]")?.value.trim() || null, ...(ant.peca_id === ref.slice(2) ? { descricao: ant.descricao } : {}) } : {}),
          medida: num("medida"), quantidade: num("quantidade") ?? 1, preco_final: num("preco_final") };
        if ((ant.produto_id || null) !== l.produto_id || (ant.item_id || null) !== l.item_id || (ant.peca_id || null) !== (l.peca_id || null)) l.preco_final = null; // trocou o produto: volta ao calculado
        return l;
      });
      d.querySelectorAll("[data-kc]").forEach((c) => { C[c.dataset.kc] = c.tagName === "SELECT" ? c.value : c.value === "" ? 0 : Number(c.value); });
      calcular(v);
    };
    // redesenha e devolve o foco para o mesmo campo (Tab entre medida, quantidade e valor continua funcionando)
    const redesenhar = () => setTimeout(() => {
      const a = document.activeElement; let sel = null;
      if (a && d.contains(a)) {
        const row = a.closest(".orc-linha.calc");
        sel = a.dataset.k && row ? `.orc-linha.calc[data-i="${row.dataset.i}"] [data-k="${a.dataset.k}"]` : a.dataset.kc ? `[data-kc="${a.dataset.kc}"]` : a.dataset.f ? `[data-f="${a.dataset.f}"]` : null;
      }
      desenhar(); if (sel) d.querySelector(sel)?.focus();
    }, 0);
    desenhar();
    document.body.appendChild(d);
    d.addEventListener("change", (e) => { if (v.calculo && e.target.matches("[data-k],[data-kc],[data-f=convidados],[data-f=data_inicio],[data-f=data_fim]")) { ler(); lerCalc(); redesenhar(); } });
    d.addEventListener("click", (e) => {
      if (!v.calculo || !pode) return;
      if (e.target.closest("[data-addc]")) { ler(); lerCalc(); v.calculo.linhas.push({ quantidade: 1 }); desenhar(); d.querySelector(`.orc-linha.calc[data-i="${v.calculo.linhas.length - 1}"] [data-k=ref]`)?.focus(); }
      const rm = e.target.closest("[data-rmc]"); if (rm) { ler(); lerCalc(); v.calculo.linhas.splice(Number(rm.dataset.rmc), 1); calcular(v); desenhar(); }
    });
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
        let itens; let extra = {};
        if (v.calculo) {
          lerCalc(); const C = v.calculo;
          C.linhas = C.linhas.filter((l) => l.produto_id || l.item_id || l.peca_id);
          if (!C.linhas.length) throw new Error("Coloque pelo menos um produto.");
          if (C.linhas.some((l) => l.produto_id && P.porId("produtos", l.produto_id)?.unidade !== "un" && !(Number(l.medida) > 0) && !(P.porId("produtos", l.produto_id)?.unidade === "convidado" && Number(v.convidados) > 0)))
            throw new Error("Falta a medida em alguma linha.");
          calcular(v); C.modelo_id = v.modelo_id || null;
          const modelo = v.modelo_id || P.porId("produtos", C.linhas.find((l) => l.produto_id)?.produto_id)?.modelo_id || (P.segI3D?.() ? modelos[0]?.id : null) || null;
          itens = [ { modelo_id: modelo, descricao: v.titulo.trim(), valor: C.total } ];
          extra = { calculo: C, data_inicio: v.data_inicio || null, data_fim: v.data_fim || null, convidados: v.convidados === "" || v.convidados == null ? null : Number(v.convidados) };
        } else {
          itens = v.itens.filter((i) => i.modelo_id || i.descricao || i.valor).map((i) => ({ modelo_id: i.modelo_id || null, descricao: i.descricao || P.porId("modelos", i.modelo_id)?.nome || "", valor: Number(i.valor || 0) }));
          if (!itens.length) throw new Error("Coloque pelo menos um serviço.");
        }
        const dados = { titulo: v.titulo.trim(), cliente_id: v.cliente_id || null, cliente_nome: v.cliente_id ? null : v.cliente_nome, cliente_contato: v.cliente_id ? null : v.cliente_contato,
          imovel_id: v.imovel_id || null, imovel_texto: v.imovel_id ? null : v.imovel_texto, itens, valor_total: itens.reduce((s, i) => s + i.valor, 0),
          parcelas: v.parcelas.filter((x) => x.descricao || x.valor), prazo_texto: v.prazo_texto, validade: v.validade || null, condicoes: v.condicoes, observacoes: v.observacoes,
          id: o?.id, version: o?.version, ...extra };
        await P.salvar("orcamentos", dados); d.close(); P.toast("Orçamento salvo."); P.redesenhar();
      } catch (err) { erro.textContent = P.msgErro(err); erro.hidden = false; }
    });
    d.showModal();
  }

  // ---------------- documento (PDF pela impressão) ----------------
  function documento(o) {
    if (o.calculo) return documentoCalculado(o);
    const linhas = (o.itens || []).map((i) => {
      const m = P.porId("modelos", i.modelo_id);
      const etapas = (m?.etapas || []).map((e) => e.nome);
      return `<tr><td><strong>${esc(i.descricao || m?.nome || "Serviço")}</strong>${etapas.length ? `<br><small>Inclui: ${esc(etapas.join(" · "))}</small>` : ""}</td><td class="num">${esc(P.moeda(i.valor))}</td></tr>`;
    }).join("");
    const parc = (o.parcelas || []).map((x) => `<tr><td>${esc(x.descricao || "Parcela")}</td><td>${esc(x.vencimento ? P.dataBR(x.vencimento) : "")}</td><td class="num">${esc(P.moeda(x.valor))}</td></tr>`).join("");
    const E = P.estado.escritorio; const cli = P.porId("pessoas", o.cliente_id);
    const docs = [ ...new Set((o.itens || []).flatMap((i) => P.porId("modelos", i.modelo_id)?.documentos || [])) ];
    return `<div class="doc">${P.cabecalhoDoc()}
      <div class="doc-linha"><h1 class="doc-titulo">ORÇAMENTO Nº ${esc(o.numero)}</h1><span>${esc(P.dataBR(P.hojeISO()))}</span></div>
      <table class="doc-dados"><tr><th>Cliente</th><td>${esc(nomeCliente(o))}${cli?.documento ? ` · ${esc(cli.documento)}` : ""}</td></tr>
        ${nomeImovel(o) ? `<tr><th>${P.rot("Imóvel")}</th><td>${esc(nomeImovel(o))}</td></tr>` : ""}<tr><th>Assunto</th><td>${esc(o.titulo)}</td></tr></table>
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

  // PDF do orçamento calculado: itens com medida e valor (o cliente não vê custo nem a lista de materiais)
  function documentoCalculado(o) {
    let C = o.calculo; const E = P.estado.escritorio; const cli = P.porId("pessoas", o.cliente_id);
    // linha sem descrição (gravada incompleta): recalcula numa cópia, sem mexer no orçamento guardado
    if ((C.linhas || []).some((l) => !l.descricao && (l.produto_id || l.item_id || l.peca_id))) { const c = { ...o, calculo: JSON.parse(JSON.stringify(C)) }; calcular(c); C = c.calculo; }
    const datas = o.data_inicio ? P.dataBR(o.data_inicio) + (o.data_fim && o.data_fim !== o.data_inicio ? " a " + P.dataBR(o.data_fim) : "") : "";
    const linhas = (C.linhas || []).map((l) => `<tr><td>${fotoDe(l) ? `<img class="doc-foto" src="${esc(fotoDe(l))}" alt="">` : ""}<strong>${esc(l.descricao)}</strong>${l.descricao_cliente ? `<br><small>${esc(l.descricao_cliente)}</small>` : ""}</td>
      <td>${esc(medidaTxt(l))}</td><td class="num">${esc(P.moeda(valorLinha(l)))}</td></tr>`).join("");
    const parc = (o.parcelas || []).map((x) => `<tr><td>${esc(x.descricao || "Parcela")}</td><td>${esc(x.vencimento ? P.dataBR(x.vencimento) : "")}</td><td class="num">${esc(P.moeda(x.valor))}</td></tr>`).join("");
    return `<div class="doc">${P.cabecalhoDoc()}
      <div class="doc-linha"><h1 class="doc-titulo">ORÇAMENTO Nº ${esc(o.numero)}</h1><span>${esc(P.dataBR(P.hojeISO()))}</span></div>
      <table class="doc-dados"><tr><th>Cliente</th><td>${esc(nomeCliente(o))}${cli?.documento ? ` · ${esc(cli.documento)}` : ""}</td></tr>
        ${o.imovel_texto ? `<tr><th>Local</th><td>${esc(o.imovel_texto)}</td></tr>` : ""}
        ${datas ? `<tr><th>Data</th><td>${esc(datas)}</td></tr>` : ""}${o.convidados ? `<tr><th>Convidados</th><td>${esc(o.convidados)}</td></tr>` : ""}
        <tr><th>Assunto</th><td>${esc(o.titulo)}</td></tr></table>
      <h2 class="doc-sub">Itens</h2><table class="doc-tabela"><thead><tr><th>Descrição</th><th>Medida</th><th class="num">Valor</th></tr></thead><tbody>${linhas}
        ${Number(C.frete) ? `<tr><td>Frete / deslocamento</td><td></td><td class="num">${esc(P.moeda(C.frete))}</td></tr>` : ""}
        ${Number(C.desconto) ? `<tr><td>Desconto</td><td></td><td class="num">− ${esc(P.moeda(C.desconto))}</td></tr>` : ""}</tbody>
        <tfoot><tr><th colspan="2">Total</th><th class="num">${esc(P.moeda(o.valor_total))}</th></tr></tfoot></table>
      ${o.prazo_texto ? `<p><strong>Prazo:</strong> ${esc(o.prazo_texto)}</p>` : ""}
      ${parc ? `<h2 class="doc-sub">Forma de pagamento</h2><table class="doc-tabela"><thead><tr><th>Parcela</th><th>Vencimento</th><th class="num">Valor</th></tr></thead><tbody>${parc}</tbody></table>` : ""}
      ${o.condicoes ? `<h2 class="doc-sub">Condições</h2><p class="doc-texto">${esc(o.condicoes).replace(/\n/g, "<br>")}</p>` : ""}
      ${o.validade ? `<p class="doc-validade">Proposta válida até ${esc(P.dataBR(o.validade))}.</p>` : ""}
      <div class="doc-assinaturas"><div class="doc-assinatura"><span></span>${esc(P.marcaAtual?.nome || E.nome)}</div>
        <div class="doc-assinatura"><span></span>De acordo: ${esc(nomeCliente(o))}</div></div></div>`;
  }

  async function copiarLink(o) {
    const url = await P.OrcLink.gerar(o);
    const r = await P.form({ titulo: `Link do orçamento nº ${o.numero}`, subtitulo: "O cliente abre sem senha, confere e aprova. Os links já enviados continuam valendo.", campos: [ { id: "link", rotulo: "Link", largura: "inteira" } ], valores: { link: url }, salvarTexto: "Copiar o link",
      aoSalvar: async () => { try { await navigator.clipboard.writeText(url); } catch { throw new Error("Selecione o link acima e copie."); } return { ok: true }; }, aoExcluir: () => P.OrcLink.cancelar(o), excluirTexto: "Cancelar todos os links" });
    if (r?.ok) { P.toast("Link copiado."); if (o.situacao === "rascunho") await P.salvar("orcamentos", { id: o.id, version: o.version, situacao: "enviado" }); }
    await P.carregar([ "orcamento_links" ]); P.redesenhar();
  }
  async function enviar(o) {
    let url = ""; if (P.OrcLink?.ligado() && P.pode("editar_processos")) try { url = await P.OrcLink.gerar(o); } catch (e) { P.toast("O link de aprovação não foi criado: " + P.msgErro(e)); }
    const cli = P.porId("pessoas", o.cliente_id); const nome = P.marcaAtual?.nome || P.estado.escritorio.nome;
    const texto = `Olá${cli ? ", " + (cli.apelido || cli.nome.split(" ")[0]) : o.cliente_nome ? ", " + o.cliente_nome.split(" ")[0] : ""}! Segue o orçamento nº ${o.numero} da ${nome}:\n\n`
      + `${o.titulo}\n` + (o.calculo ? (o.calculo.linhas || []).map((l) => `• ${l.descricao}${medidaTxt(l) ? " (" + medidaTxt(l) + ")" : ""}: ${P.moeda(valorLinha(l))}`)
        .concat(Number(o.calculo.frete) ? [ `• Frete / deslocamento: ${P.moeda(o.calculo.frete)}` ] : [], Number(o.calculo.desconto) ? [ `• Desconto: − ${P.moeda(o.calculo.desconto)}` ] : [])
        : (o.itens || []).map((i) => `• ${i.descricao}: ${P.moeda(i.valor)}`)).join("\n")
      + `\n\nTotal: ${P.moeda(o.valor_total)}` + (o.prazo_texto ? `\nPrazo: ${o.prazo_texto}` : "") + (o.validade ? `\nVálido até ${P.dataBR(o.validade)}.` : "")
      + (url ? `\n\nVeja as fotos e os detalhes e aprove por aqui, sem senha:\n${url}` : "") + `\n\nQualquer dúvida estamos à disposição.`;
    const r = await P.form({ titulo: `Enviar o orçamento nº ${o.numero}`, subtitulo: "Para mandar o PDF junto: toque em 📄 PDF, salve e anexe na conversa.",
      campos: [ { id: "numero", rotulo: "Celular / WhatsApp", tipo: "tel" }, { id: "texto", rotulo: "Mensagem", tipo: "textarea", linhas: 10, largura: "inteira" } ],
      valores: { numero: cli?.celular || o.cliente_contato || "", texto }, salvarTexto: "💬 Abrir no WhatsApp", aoSalvar: (v) => v });
    if (!r) return;
    P.abrirWhatsApp(r.numero, r.texto);
    if (o.situacao === "rascunho") { await P.salvar("orcamentos", { id: o.id, version: o.version, situacao: "enviado" }); }
    if (url) await P.carregar([ "orcamento_links" ]); P.redesenhar();
  }

  async function aceitar(o) {
    const r = await P.form({ titulo: `Orçamento nº ${o.numero} aceito`, subtitulo: P.rot("O processo é aberto com os serviços do orçamento") + (P.pode("gerir_financeiro") ? " e as parcelas a receber." : ". As parcelas ficam para quem cuida do financeiro."),
      campos: [ { id: "responsavel_id", rotulo: P.rot("Responsável pelo processo"), tipo: "select", opcoes: P.opEquipe, vazio: false },
        { id: "pasta", rotulo: P.rot("Pasta do processo (opcional)"), largura: "inteira" } ],
      valores: { responsavel_id: P.estado.usuario.id }, salvarTexto: P.rot("Abrir o processo"),
      aoSalvar: async (v) => { const { data, error } = await P.sb.rpc("proc_orcamento_aceitar", { p_id: o.id, p_dados: v }); if (error) throw error; return data; } });
    if (!r?.id) return;
    await P.carregar();
    P.toast(`${P.rot("Processo")} ${r.codigo} aberto.`);
    P.abrirProjeto(r.id);
  }

  P.pagina("orcamentos", { titulo: "Orçamentos", render });
})();
