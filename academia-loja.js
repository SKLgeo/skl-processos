// SKL Processos e Gestão — ramo Academia: LOJA E ESTOQUE (suplementos, luvas, acessórios, bebidas, roupas…).
// Produto: preço, custo, estoque mínimo e validade. O estoque só muda por movimento (entrada/compra, venda, perda, uso
// interno, contagem/ajuste), pelas funções do banco: o histórico de cada produto fica completo.
// Venda: carrinho → PIX/dinheiro/cartão (paga) ou "na conta do aluno" (vira uma cobrança no financeiro do aluno, junto das
// mensalidades). Cancelar devolve os itens ao estoque e cancela a cobrança ainda não recebida.
// Quem vende e movimenta: quem gere o financeiro (recepção/gerência). A equipe toda consulta produtos e estoque.
(() => {
  "use strict";
  const P = window.SKLProc; if (!P) return;
  const { esc } = P;
  const D = (n) => P.dados[n] || [];
  const hoje = () => P.hojeISO();
  const E = () => P.estado.escritorio.id;
  const pode = () => P.pode("gerir_financeiro");
  const CAT = { suplemento: [ "💊", "Suplementos" ], acessorio: [ "🥊", "Acessórios" ], vestuario: [ "👕", "Roupas" ], bebida: [ "🥤", "Bebidas" ], higiene: [ "🧴", "Higiene" ], outro: [ "📦", "Outros" ] };
  const FORMAS = { pix: "PIX", dinheiro: "Dinheiro", debito: "Cartão de débito", credito: "Cartão de crédito", conta_aluno: "Na conta do aluno" };
  const MOV = { inicial: "Estoque inicial", entrada: "Entrada (compra)", venda: "Venda", cancelamento: "Venda cancelada", ajuste: "Contagem / ajuste", perda: "Perda / vencido", uso: "Uso interno" };
  const qtdTxt = (v, u) => `${Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 })}${u && u !== "un" ? " " + u : ""}`;
  const chip = (t, cls = "") => `<span class="ac-chip ${cls}">${esc(t)}</span>`;
  const pessoaDe = (a) => P.porId("pessoas", a?.pessoa_id) || {};
  const nomeAluno = (id) => pessoaDe(P.porId("acad_alunos", id)).nome || "";
  const prods = () => D("acad_produtos");
  const baixo = (p) => p.ativo && Number(p.estoque) <= Number(p.estoque_minimo || 0);
  const vencendo = (p) => p.ativo && p.validade && Number(p.estoque) > 0 && P.diasAte(p.validade) <= 30;
  const inicioMes = () => hoje().slice(0, 8) + "01";
  let aba = "vendas"; let busca = ""; let filtroCat = ""; let filtroProd = "";

  function kpis() {
    const vs = D("acad_vendas").filter((v) => v.situacao !== "cancelada" && v.data >= inicioMes());
    const fat = vs.reduce((s, v) => s + Number(v.total || 0), 0);
    const cmv = vs.reduce((s, v) => s + (v.itens || []).reduce((t, i) => t + Number(i.qtd) * Number(i.custo || 0), 0), 0);
    const valorEst = prods().filter((p) => p.ativo).reduce((s, p) => s + Math.max(0, Number(p.estoque)) * Number(p.custo || 0), 0);
    const naConta = D("acad_vendas").filter((v) => v.situacao === "na_conta" && (P.porId("recebiveis", v.recebivel_id)?.situacao || "aberto") === "aberto").reduce((s, v) => s + Number(v.total || 0), 0);
    const k = (ic, rot, val, sub, cls = "", alvo = "") => `<button type="button" class="ac-kpi ${cls}" ${alvo ? `data-ir="${alvo}"` : ""}><div class="ac-kpi-ic">${ic}</div><span>${esc(rot)}</span><strong>${esc(val)}</strong>${sub ? `<small class="ac-sub">${esc(sub)}</small>` : ""}</button>`;
    const nb = prods().filter(baixo).length, nv = prods().filter(vencendo).length;
    return `<div class="ac-kpis">${P.pode("ver_financeiro") ? k("🛒", "Vendas no mês", P.moeda(fat), `${vs.length} venda(s)`, "", "vendas")
        + k("📈", "Lucro bruto no mês", P.moeda(fat - cmv), fat ? `margem ${Math.round((fat - cmv) / fat * 100)}%` : "") : ""}
      ${k("📦", "Valor em estoque", P.moeda(valorEst), "pelo custo", "", "produtos")}
      ${k("⚠️", "Abaixo do mínimo", String(nb), nb ? "hora de repor" : "tudo em dia", nb ? "alerta" : "ok", "baixo")}
      ${k("⏳", "Validade em 30 dias", String(nv), nv ? "vender antes ou trocar" : "", nv ? "alerta" : "", "validade")}
      ${P.pode("ver_financeiro") ? k("🧾", "Na conta dos alunos", P.moeda(naConta), "a receber", "", "conta") : ""}</div>`;
  }

  function pagina(el) {
    if (!P.funcao("acad_loja")) { el.innerHTML = `<div class="ac ac-pagina"><div class="ac-vazio">A loja está desligada. Ligue em Configurações → Funções → “Loja e estoque”.</div></div>`; return; }
    const abas = [ [ "vendas", "🛒 Vendas" ], [ "produtos", "📦 Produtos e estoque" ], [ "movimentos", "🔁 Movimentos" ] ];
    el.innerHTML = `<div class="ac ac-pagina">${kpis()}
      <div class="ac-barra"><nav class="ac-abas">${abas.map(([ k, t ]) => `<button type="button" data-aba="${k}" class="${aba === k ? "ativo" : ""}">${t}</button>`).join("")}</nav><span class="espaco"></span>
        ${pode() ? `<button type="button" class="botao" data-a="produto">+ Produto</button><button type="button" class="botao-principal" data-a="venda">🛒 Nova venda</button>` : ""}</div>
      <div id="acLojaAba"></div></div>`;
    const alvo = el.querySelector("#acLojaAba");
    ({ vendas: abaVendas, produtos: abaProdutos, movimentos: abaMovimentos }[aba] || abaVendas)(alvo);
    el.onclick = (e) => {
      const ab = e.target.closest("[data-aba]"); if (ab && !ab.closest("#acLojaAba")) { aba = ab.dataset.aba; return pagina(el); }
      const ir = e.target.closest("[data-ir]");
      if (ir) { const x = ir.dataset.ir;
        if (x === "vendas" || x === "conta") { aba = "vendas"; filtroVenda = x === "conta" ? "na_conta" : ""; }
        else { aba = "produtos"; filtroCat = x === "baixo" ? "__baixo" : x === "validade" ? "__validade" : ""; }
        return pagina(el); }
      const b = e.target.closest("[data-a]"); if (!b) return;
      const op = b.dataset.a; const id = b.dataset.id;
      if (op === "venda") return novaVenda();
      if (op === "vender1") return novaVenda(id);
      if (op === "produto") return formProduto(id ? P.porId("acad_produtos", id) : null);
      if (op === "mov") return movimentar(P.porId("acad_produtos", id));
      if (op === "historico") { aba = "movimentos"; filtroProd = id; return pagina(el); }
      if (op === "cancelar") return cancelar(P.porId("acad_vendas", id));
      if (op === "recibo") return recibo(P.porId("acad_vendas", id));
      if (op === "limparProd") { filtroProd = ""; return pagina(el); }
    };
  }

  // ---------- vendas ----------
  let filtroVenda = "";
  function abaVendas(alvo) {
    if (!P.pode("ver_financeiro") && !D("acad_vendas").length) { alvo.innerHTML = `<p class="ac-vazio">As vendas aparecem para a recepção e a gerência.</p>`; return; }
    const vs = D("acad_vendas").filter((v) => !filtroVenda || v.situacao === filtroVenda).sort((a, b) => b.data.localeCompare(a.data) || b.numero - a.numero).slice(0, 200);
    alvo.innerHTML = `<div class="ac-barra"><select id="acVendaFiltro"><option value="">Todas as vendas</option><option value="paga" ${filtroVenda === "paga" ? "selected" : ""}>Pagas</option>
        <option value="na_conta" ${filtroVenda === "na_conta" ? "selected" : ""}>Na conta do aluno</option><option value="cancelada" ${filtroVenda === "cancelada" ? "selected" : ""}>Canceladas</option></select>
        <span class="ac-sub">As vendas “na conta do aluno” entram como cobrança no financeiro dele, junto das mensalidades.</span></div>
      ${vs.length ? `<div class="ac-cartao tabela-rol"><table class="tabela"><thead><tr><th>Nº</th><th>Data</th><th>Cliente</th><th>Itens</th><th class="num">Total</th><th>Pagamento</th><th></th></tr></thead><tbody>
        ${vs.map((v) => { const rec = v.recebivel_id ? P.porId("recebiveis", v.recebivel_id) : null;
          const sit = v.situacao === "cancelada" ? chip("cancelada", "vermelho") : v.situacao === "na_conta" ? chip(rec?.situacao === "recebido" ? "na conta · recebida" : `na conta · vence ${P.dataBR(rec?.vencimento) || ""}`, rec?.situacao === "recebido" ? "verde" : "ambar") : chip("paga", "verde");
          return `<tr class="${v.situacao === "cancelada" ? "inativo" : ""}"><td>${v.numero}</td><td>${esc(P.dataBR(v.data))}</td><td>${esc(v.aluno_id ? nomeAluno(v.aluno_id) : v.cliente_nome || "Cliente avulso")}</td>
            <td><small>${esc((v.itens || []).map((i) => `${qtdTxt(i.qtd)}× ${i.nome}`).join(", "))}</small></td><td class="num"><strong>${esc(P.moeda(v.total))}</strong>${Number(v.desconto) ? `<br><small class="ac-sub">desc. ${esc(P.moeda(v.desconto))}</small>` : ""}</td>
            <td>${esc(FORMAS[v.forma] || v.forma)}<br>${sit}${v.cancelado_motivo ? `<br><small class="ac-sub">${esc(v.cancelado_motivo)}</small>` : ""}</td>
            <td class="acoes-linha"><button type="button" class="link-botao" data-a="recibo" data-id="${v.id}">recibo</button>${pode() && v.situacao !== "cancelada" && rec?.situacao !== "recebido" ? ` <button type="button" class="link-botao perigo" data-a="cancelar" data-id="${v.id}">cancelar</button>` : ""}</td></tr>`; }).join("")}
        </tbody></table></div>` : `<p class="ac-vazio">Nenhuma venda${filtroVenda ? " com esse filtro" : ""}.</p>`}`;
    alvo.querySelector("#acVendaFiltro").onchange = (e) => { filtroVenda = e.target.value; abaVendas(alvo); };
  }

  async function novaVenda(prePreenchido) {
    const disponiveis = prods().filter((p) => p.ativo && Number(p.estoque) > 0).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    if (!disponiveis.length) return P.toast("Nenhum produto com estoque. Cadastre ou dê entrada primeiro.");
    const alunos = D("acad_alunos").filter((a) => a.situacao !== "cancelado").map((a) => [ a.id, pessoaDe(a).nome || "—" ]).sort((x, y) => x[1].localeCompare(y[1], "pt-BR"));
    const carrinho = new Map(); if (prePreenchido) carrinho.set(prePreenchido, 1);
    let filtro = "", forma = "pix", alunoId = "", desconto = 0, cliente = "", venc = "", obs = "";
    const d = document.createElement("dialog"); d.className = "ac-dialogo ac-venda";
    const total = () => { let s = 0; for (const [ id, q ] of carrinho) s += q * Number(P.porId("acad_produtos", id).preco); return { sub: s, tot: Math.max(0, s - Number(desconto || 0)) }; };
    const desenhar = () => {
      const lista = disponiveis.filter((p) => !filtro || `${p.nome} ${p.marca || ""} ${p.codigo || ""}`.toLowerCase().includes(filtro.toLowerCase()));
      const t = total();
      d.innerHTML = `<form method="dialog"><header><h2>🛒 Nova venda</h2><p class="ajuda">Toque nos produtos para pôr no carrinho.</p></header>
        <div class="ac-corpo"><div class="ac-venda-grade">
          <div><input type="search" id="vBusca" placeholder="Buscar produto, marca ou código" value="${esc(filtro)}">
            <div class="ac-prod-lista">${lista.map((p) => { const q = carrinho.get(p.id) || 0;
              return `<button type="button" class="ac-prod-bt ${q ? "no-carrinho" : ""}" data-add="${p.id}" ${q >= Number(p.estoque) ? "disabled" : ""}>${P.miniFoto(p.foto)}<span><strong>${esc(p.nome)}</strong><small>${esc(P.moeda(p.preco))} · ${esc(qtdTxt(p.estoque, p.unidade))} em estoque</small></span>${q ? `<b>${q}</b>` : ""}</button>`; }).join("") || `<p class="ac-sub">Nada encontrado.</p>`}</div></div>
          <div class="ac-carrinho"><h3>Carrinho</h3>
            ${carrinho.size ? `<ul>${[ ...carrinho ].map(([ id, q ]) => { const p = P.porId("acad_produtos", id);
              return `<li><span>${esc(p.nome)}<small>${esc(P.moeda(p.preco))} cada</small></span><span class="ac-qtd"><button type="button" data-menos="${id}">−</button><b>${q}</b><button type="button" data-mais="${id}" ${q >= Number(p.estoque) ? "disabled" : ""}>+</button></span><strong>${esc(P.moeda(q * Number(p.preco)))}</strong></li>`; }).join("")}</ul>` : `<p class="ac-sub">Vazio.</p>`}
            <label>Forma de pagamento<select id="vForma">${Object.entries(FORMAS).map(([ k, l ]) => `<option value="${k}" ${forma === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
            <label>Aluno ${forma === "conta_aluno" ? "*" : "(opcional)"}<select id="vAluno"><option value="">${forma === "conta_aluno" ? "Escolha o aluno" : "Cliente avulso / não é aluno"}</option>${alunos.map(([ id, n ]) => `<option value="${id}" ${alunoId === id ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
            ${!alunoId && forma !== "conta_aluno" ? `<label>Nome do cliente (opcional)<input id="vCliente" value="${esc(cliente)}"></label>` : ""}
            ${forma === "conta_aluno" ? `<label>Vencimento da cobrança<input type="date" id="vVenc" value="${esc(venc)}"><small class="ac-sub">Vazio = junto da próxima mensalidade em aberto.</small></label>` : ""}
            <label>Desconto (R$)<input type="number" step="0.01" min="0" id="vDesc" value="${esc(desconto || "")}"></label>
            <label>Observação<input id="vObs" value="${esc(obs)}"></label>
            <div class="ac-total"><span>Subtotal ${esc(P.moeda(t.sub))}</span><strong>Total ${esc(P.moeda(t.tot))}</strong></div></div>
        </div><p class="erro" hidden></p></div>
        <footer><button type="button" class="botao" data-v="fechar">Cancelar</button><span class="espaco"></span><button type="button" class="botao-principal" data-v="ok" ${carrinho.size ? "" : "disabled"}>Concluir venda · ${esc(P.moeda(t.tot))}</button></footer></form>`;
      const b = d.querySelector("#vBusca"); b.oninput = () => { filtro = b.value; const pos = b.selectionStart; desenhar(); const nb = d.querySelector("#vBusca"); nb.focus(); nb.setSelectionRange(pos, pos); };
    };
    d.addEventListener("change", (e) => {
      const id = e.target.id;
      if (id === "vForma") { forma = e.target.value; desenhar(); }
      if (id === "vAluno") { alunoId = e.target.value; desenhar(); }
    });
    d.addEventListener("input", (e) => {
      const id = e.target.id;
      if (id === "vDesc") { desconto = Number(e.target.value || 0); const t = total(); d.querySelector(".ac-total strong").textContent = "Total " + P.moeda(t.tot); d.querySelector('[data-v="ok"]').textContent = "Concluir venda · " + P.moeda(t.tot); }
      if (id === "vCliente") cliente = e.target.value; if (id === "vVenc") venc = e.target.value; if (id === "vObs") obs = e.target.value;
    });
    d.addEventListener("click", async (e) => {
      const a = e.target.closest("[data-add]"), m = e.target.closest("[data-mais]"), n = e.target.closest("[data-menos]"), v = e.target.closest("[data-v]");
      if (a) { carrinho.set(a.dataset.add, (carrinho.get(a.dataset.add) || 0) + 1); return desenhar(); }
      if (m) { carrinho.set(m.dataset.mais, carrinho.get(m.dataset.mais) + 1); return desenhar(); }
      if (n) { const q = carrinho.get(n.dataset.menos) - 1; if (q <= 0) carrinho.delete(n.dataset.menos); else carrinho.set(n.dataset.menos, q); return desenhar(); }
      if (!v) return;
      if (v.dataset.v === "fechar") return d.close();
      const er = d.querySelector(".erro");
      if (forma === "conta_aluno" && !alunoId) { er.textContent = "Para lançar na conta, escolha o aluno."; er.hidden = false; return; }
      if (Number(desconto || 0) > total().sub) { er.textContent = "O desconto é maior que o valor da venda."; er.hidden = false; return; }
      v.disabled = true;
      const { data, error } = await P.sb.rpc("proc_acad_venda_registrar", { p_escritorio: E(), p_dados: {
        itens: [ ...carrinho ].map(([ produto_id, qtd ]) => ({ produto_id, qtd })), forma, aluno_id: alunoId || null, cliente_nome: cliente || null,
        desconto: Number(desconto || 0), data: hoje(), vencimento: venc || null, observacao: obs || null } });
      if (error) { const msg = String(error.message || ""); er.textContent = msg.includes("ESTOQUE_INSUFICIENTE") ? `Estoque insuficiente: ${msg.split("ESTOQUE_INSUFICIENTE:")[1]?.trim() || ""}` : P.msgErro(error); er.hidden = false; v.disabled = false; return; }
      d.close();
      await P.carregar([ "acad_vendas", "acad_produtos", "acad_estoque_mov", ...(forma === "conta_aluno" ? [ "recebiveis" ] : []) ]);
      P.toast(`Venda nº ${data.numero} registrada: ${P.moeda(data.total)}.`);
      P.redesenhar();
      if (confirm("Imprimir o recibo da venda?")) recibo(P.porId("acad_vendas", data.id) || data);
    });
    d.addEventListener("close", () => d.remove());
    document.body.appendChild(d); desenhar(); d.showModal();
  }

  async function cancelar(v) {
    const motivo = prompt(`Cancelar a venda nº ${v.numero} (${P.moeda(v.total)})?\nOs itens voltam ao estoque${v.recebivel_id ? " e a cobrança na conta do aluno é cancelada" : ""}.\n\nMotivo:`);
    if (motivo == null) return;
    const { error } = await P.sb.rpc("proc_acad_venda_cancelar", { p_venda: v.id, p_motivo: motivo });
    if (error) return P.toast(String(error.message).includes("VENDA_JA_RECEBIDA") ? "Essa venda já foi recebida na conta do aluno: estorne o recebimento no Financeiro primeiro."
      : String(error.message).includes("MOTIVO_OBRIGATORIO") ? "Escreva o motivo do cancelamento." : P.msgErro(error));
    await P.carregar([ "acad_vendas", "acad_produtos", "acad_estoque_mov", "recebiveis" ]);
    P.toast("Venda cancelada e estoque devolvido."); P.redesenhar();
  }

  function recibo(v) {
    P.imprimir(`<div class="acr acr-recibo">${P.cabecalhoDoc()}<h1>Recibo de venda nº ${v.numero}</h1>
      <div class="acr-sub">${esc(P.dataBR(v.data))} · ${esc(v.aluno_id ? nomeAluno(v.aluno_id) : v.cliente_nome || "Cliente")} · ${esc(FORMAS[v.forma] || v.forma)}${v.situacao === "cancelada" ? " · CANCELADA" : ""}</div>
      <table><thead><tr><th>Produto</th><th class="num">Qtd.</th><th class="num">Preço</th><th class="num">Total</th></tr></thead><tbody>
      ${(v.itens || []).map((i) => `<tr><td>${esc(i.nome)}</td><td class="num">${esc(qtdTxt(i.qtd))}</td><td class="num">${esc(P.moeda(i.preco))}</td><td class="num">${esc(P.moeda(Number(i.qtd) * Number(i.preco)))}</td></tr>`).join("")}
      </tbody></table>
      <p class="acr-totais">${Number(v.desconto) ? `Subtotal ${esc(P.moeda(v.subtotal))} · desconto ${esc(P.moeda(v.desconto))} · ` : ""}<b>Total ${esc(P.moeda(v.total))}</b></p>
      ${v.forma === "conta_aluno" ? `<p>Valor lançado na conta do aluno, para pagar junto da cobrança${P.porId("recebiveis", v.recebivel_id)?.vencimento ? ` com vencimento em ${esc(P.dataBR(P.porId("recebiveis", v.recebivel_id).vencimento))}` : ""}.</p>` : `<p>Recebemos o valor acima.</p>`}
      <div class="acr-rodape">Emitido em ${esc(P.dataBR(hoje()))}${v.vendedor_id ? ` · atendido por ${esc(P.nomeUsuario(v.vendedor_id))}` : ""}</div></div>`);
  }

  // ---------- produtos ----------
  function abaProdutos(alvo) {
    const q = busca.toLowerCase();
    const lista = prods().filter((p) => (!q || `${p.nome} ${p.marca || ""} ${p.codigo || ""}`.toLowerCase().includes(q))
      && (!filtroCat || (filtroCat === "__baixo" ? baixo(p) : filtroCat === "__validade" ? vencendo(p) : p.categoria === filtroCat)))
      .sort((a, b) => (b.ativo - a.ativo) || (baixo(b) - baixo(a)) || a.nome.localeCompare(b.nome, "pt-BR"));
    alvo.innerHTML = `<div class="ac-barra"><input type="search" id="acProdBusca" placeholder="Buscar produto, marca ou código" value="${esc(busca)}">
        <select id="acProdCat"><option value="">Todas as categorias</option><option value="__baixo" ${filtroCat === "__baixo" ? "selected" : ""}>⚠️ Abaixo do mínimo</option><option value="__validade" ${filtroCat === "__validade" ? "selected" : ""}>⏳ Validade em 30 dias</option>
        ${Object.entries(CAT).map(([ k, [ ic, t ] ]) => `<option value="${k}" ${filtroCat === k ? "selected" : ""}>${ic} ${t}</option>`).join("")}</select></div>
      ${lista.length ? `<div class="ac-produtos">${lista.map((p) => { const dv = p.validade ? P.diasAte(p.validade) : null; const margem = p.custo && Number(p.preco) ? Math.round((p.preco - p.custo) / p.preco * 100) : null;
        return `<article class="ac-produto ${p.ativo ? "" : "inativo"} ${baixo(p) ? "baixo" : ""}"><div class="ac-produto-cab">${P.miniFoto(p.foto)}<div><strong>${esc(p.nome)}</strong><small class="ac-sub">${esc([ CAT[p.categoria]?.[1], p.marca, p.codigo ].filter(Boolean).join(" · "))}</small></div></div>
          <div class="ac-produto-num"><div><span>Preço</span><b>${esc(P.moeda(p.preco))}</b></div><div><span>Estoque</span><b class="${baixo(p) ? "ruim" : ""}">${esc(qtdTxt(p.estoque, p.unidade))}</b><small>mín. ${esc(qtdTxt(p.estoque_minimo))}</small></div>
            ${P.pode("ver_financeiro") && p.custo != null ? `<div><span>Custo</span><b>${esc(P.moeda(p.custo))}</b>${margem != null ? `<small>margem ${margem}%</small>` : ""}</div>` : ""}</div>
          <div class="ac-chips">${!p.ativo ? chip("fora de venda") : ""}${baixo(p) ? chip("repor", "vermelho") : ""}${dv != null ? (dv < 0 ? chip(`vencido há ${-dv} dias`, "vermelho") : dv <= 30 ? chip(`vence em ${dv} dias`, "ambar") : chip(`validade ${P.dataBR(p.validade)}`)) : ""}</div>
          <div class="mini-acoes">${pode() && p.ativo && Number(p.estoque) > 0 ? `<button type="button" class="botao pequeno" data-a="vender1" data-id="${p.id}">🛒 Vender</button>` : ""}
            ${pode() ? `<button type="button" class="botao pequeno" data-a="mov" data-id="${p.id}">🔁 Entrada / ajuste</button><button type="button" class="link-botao" data-a="produto" data-id="${p.id}">editar</button>` : ""}
            <button type="button" class="link-botao" data-a="historico" data-id="${p.id}">histórico</button></div></article>`; }).join("")}</div>`
        : `<p class="ac-vazio">${prods().length ? "Nenhum produto com esse filtro." : "Nenhum produto. Cadastre os itens que a academia vende: suplementos, luvas, bebidas, toalhas…"}</p>`}`;
    const b = alvo.querySelector("#acProdBusca"); b.oninput = () => { busca = b.value; const pos = b.selectionStart; abaProdutos(alvo); const nb = alvo.querySelector("#acProdBusca"); nb.focus(); nb.setSelectionRange(pos, pos); };
    alvo.querySelector("#acProdCat").onchange = (e) => { filtroCat = e.target.value; abaProdutos(alvo); };
  }
  async function formProduto(p) {
    await P.form({ titulo: p ? "Editar produto" : "Novo produto", campos: [
      { id: "nome", rotulo: "Nome", obrig: true, placeholder: "Whey protein 900 g — baunilha" },
      { id: "categoria", rotulo: "Categoria", tipo: "select", vazio: false, opcoes: Object.entries(CAT).map(([ k, [ ic, t ] ]) => [ k, `${ic} ${t}` ]) },
      { id: "marca", rotulo: "Marca" }, { id: "codigo", rotulo: "Código / código de barras" },
      { id: "unidade", rotulo: "Unidade", tipo: "select", vazio: false, opcoes: [ [ "un", "unidade" ], [ "par", "par" ], [ "cx", "caixa" ], [ "kg", "kg" ], [ "L", "litro" ] ] },
      { id: "preco", rotulo: "Preço de venda (R$)", tipo: "number", passo: "0.01", obrig: true }, { id: "custo", rotulo: "Custo (R$)", tipo: "number", passo: "0.01", ajuda: "Quanto a academia paga. Usado na margem e no valor do estoque." },
      ...(p ? [] : [ { id: "estoque", rotulo: "Estoque inicial", tipo: "number", passo: "1", ajuda: "Depois, o estoque muda só por entrada, venda ou contagem." } ]),
      { id: "estoque_minimo", rotulo: "Estoque mínimo (avisar abaixo de)", tipo: "number", passo: "1" },
      { id: "validade", rotulo: "Validade do lote atual", tipo: "date" },
      { id: "foto", rotulo: "Foto", tipo: "foto" }, { id: "observacoes", rotulo: "Observações", tipo: "textarea" },
      ...(p ? [ { id: "ativo", rotulo: "Situação", tipo: "checkbox", texto: "À venda" } ] : []) ],
    valores: p || { categoria: "suplemento", unidade: "un", estoque_minimo: 2, ativo: true },
    aoSalvar: (v) => { const dados = { ...v, id: p?.id, version: p?.version }; if (p) delete dados.estoque; return P.salvar("acad_produtos", dados, { recarregar: false })
      .then(async (r) => { await P.carregar([ "acad_produtos", "acad_estoque_mov" ]); return r; }); },
    aoExcluir: p && !D("acad_estoque_mov").some((m) => m.produto_id === p.id && m.tipo !== "inicial") ? () => P.excluir("acad_produtos", p.id, [ "acad_produtos", "acad_estoque_mov" ]) : null });
    P.redesenhar();
  }
  async function movimentar(p) {
    await P.form({ titulo: "Movimentar estoque", subtitulo: `${p.nome} · hoje: ${qtdTxt(p.estoque, p.unidade)}`, campos: [
      { id: "tipo", rotulo: "O que aconteceu", tipo: "select", vazio: false, opcoes: [ [ "entrada", "Entrada (compra / reposição)" ], [ "ajuste", "Contagem (informar quanto tem)" ], [ "perda", "Perda / vencido / avaria" ], [ "uso", "Uso interno (ex.: água da equipe)" ] ] },
      { id: "qtd", rotulo: "Quantidade (na contagem: quanto tem agora)", tipo: "number", passo: "1", obrig: true },
      { id: "custo", rotulo: "Custo unitário desta compra (R$)", tipo: "number", passo: "0.01", ajuda: "Só na entrada. Atualiza o custo do produto." },
      { id: "fornecedor", rotulo: "Fornecedor (entrada)" }, { id: "data", rotulo: "Data", tipo: "date", obrig: true }, { id: "obs", rotulo: "Observação" } ],
    valores: { tipo: "entrada", data: hoje(), custo: p.custo },
    aoSalvar: async (v) => {
      const { error } = await P.sb.rpc("proc_acad_estoque_movimentar", { p_produto: p.id, p_tipo: v.tipo, p_qtd: Number(v.qtd), p_custo: v.tipo === "entrada" ? v.custo : null, p_data: v.data, p_obs: v.obs, p_fornecedor: v.fornecedor });
      if (error) throw new Error(String(error.message).includes("ESTOQUE_INSUFICIENTE") ? "Não há estoque suficiente para essa saída." : P.msgErro(error));
      await P.carregar([ "acad_produtos", "acad_estoque_mov" ]); P.toast("Estoque atualizado."); return true;
    } });
    P.redesenhar();
  }

  // ---------- movimentos ----------
  function abaMovimentos(alvo) {
    const p = filtroProd && P.porId("acad_produtos", filtroProd);
    const ms = D("acad_estoque_mov").filter((m) => !filtroProd || m.produto_id === filtroProd).sort((a, b) => b.data.localeCompare(a.data) || String(b.created_at).localeCompare(String(a.created_at))).slice(0, 300);
    alvo.innerHTML = `${p ? `<div class="ac-barra"><span>Histórico de <b>${esc(p.nome)}</b> · estoque ${esc(qtdTxt(p.estoque, p.unidade))}</span><button type="button" class="link-botao" data-a="limparProd">ver todos</button></div>` : ""}
      ${ms.length ? `<div class="ac-cartao tabela-rol"><table class="tabela"><thead><tr><th>Data</th>${p ? "" : "<th>Produto</th>"}<th>Movimento</th><th class="num">Qtd.</th><th class="num">Saldo</th><th>Detalhe</th></tr></thead><tbody>
        ${ms.map((m) => `<tr><td>${esc(P.dataBR(m.data))}</td>${p ? "" : `<td>${esc(P.porId("acad_produtos", m.produto_id)?.nome || "—")}</td>`}<td>${esc(MOV[m.tipo] || m.tipo)}</td>
          <td class="num ${Number(m.quantidade) < 0 ? "ruim" : "bom"}">${Number(m.quantidade) > 0 ? "+" : ""}${esc(qtdTxt(m.quantidade))}</td><td class="num">${esc(qtdTxt(m.saldo))}</td>
          <td><small>${esc([ m.fornecedor, m.observacao, m.custo_unit != null && m.tipo === "entrada" && P.pode("ver_financeiro") ? `custo ${P.moeda(m.custo_unit)}` : "" ].filter(Boolean).join(" · "))}</small></td></tr>`).join("")}</tbody></table></div>
        <p class="ac-sub">Últimos 12 meses.</p>` : `<p class="ac-vazio">Nenhum movimento.</p>`}`;
  }

  P.pagina("loja", { titulo: "Loja e estoque", render: pagina });

  // aba "Loja" no Financeiro (resumo das vendas, ligado à mesma página)
  const antigoAbas = P.abasFinanceiro; const antigoRender = P.renderAbaFinanceiro;
  P.abasFinanceiro = () => [ ...(antigoAbas ? antigoAbas() : []), ...(P.segAcademia?.() && P.funcao("acad_loja") && P.pode("ver_financeiro") ? [ [ "loja", "🛒 Loja" ] ] : []) ];
  P.renderAbaFinanceiro = (a, el) => {
    if (a !== "loja") return antigoRender ? antigoRender(a, el) : undefined;
    const meses = Array.from({ length: 6 }, (_, i) => { const d = new Date(hoje() + "T12:00:00"); d.setDate(1); d.setMonth(d.getMonth() - (5 - i)); return d.toISOString().slice(0, 7); });
    const vs = D("acad_vendas").filter((v) => v.situacao !== "cancelada");
    const linhas = meses.map((m) => { const x = vs.filter((v) => v.data.startsWith(m)); const fat = x.reduce((s, v) => s + Number(v.total), 0);
      const cmv = x.reduce((s, v) => s + (v.itens || []).reduce((t, i) => t + Number(i.qtd) * Number(i.custo || 0), 0), 0); return { m, n: x.length, fat, cmv }; });
    const porForma = {}; for (const v of vs.filter((v) => v.data >= inicioMes())) porForma[v.forma] = (porForma[v.forma] || 0) + Number(v.total);
    el.innerHTML = `<div class="ac"><div class="ac-cartao tabela-rol"><h3>🛒 Vendas da loja por mês</h3><table class="tabela"><thead><tr><th>Mês</th><th class="num">Vendas</th><th class="num">Faturamento</th><th class="num">Custo dos produtos</th><th class="num">Lucro bruto</th></tr></thead><tbody>
      ${linhas.map((l) => `<tr><td>${esc(l.m.slice(5) + "/" + l.m.slice(0, 4))}</td><td class="num">${l.n}</td><td class="num">${esc(P.moeda(l.fat))}</td><td class="num">${esc(P.moeda(l.cmv))}</td><td class="num"><b>${esc(P.moeda(l.fat - l.cmv))}</b></td></tr>`).join("")}</tbody></table>
      <p class="ac-sub">Este mês por forma: ${Object.entries(porForma).map(([ k, v ]) => `${esc(FORMAS[k] || k)} ${esc(P.moeda(v))}`).join(" · ") || "—"}. As vendas na conta do aluno também aparecem em “A receber”.</p>
      <div class="mini-acoes"><button type="button" class="botao" id="acIrLoja">Abrir a loja</button></div></div></div>`;
    el.querySelector("#acIrLoja").onclick = () => P.ir("loja");
  };

  window.SKLAcadLoja = { baixo, vencendo, novaVenda };
})();
