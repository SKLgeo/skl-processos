// SKL Gestão — Preços: catálogo (materiais, serviços e peças de aluguel) e produtos com fórmula, usados pelo orçamento calculado.
// Fórmula de um produto = componentes [{item_id, modo, qtd}]:
//   modo "medida": qtd × medida (ex.: 1,1 m de chapa por metro de calha)
//   modo "cada":   arredonda para cima (medida ÷ qtd) (ex.: 1 suporte a cada 0,6 m; 1 mesa a cada 8 convidados)
//   modo "fixo":   qtd por linha (ex.: 2 cabeceiras por calha)
// A perda (%) do item soma na quantidade; peça, unidade e aluguel arredondam para cima.
// O preço de cada item é o de venda do catálogo; o custo serve só para mostrar o lucro (quem vê o financeiro).
(() => {
  "use strict";
  const P = window.SKLProc; const { esc } = P;

  P.R.unidadeItem = { m: "metro", m2: "m²", un: "unidade", kg: "kg", h: "hora", diaria: "diária", convidado: "convidado", conjunto: "conjunto", chapa: "chapa", rolo: "rolo", l: "litro" };
  P.R.tipoItem = { material: "Material", servico: "Serviço / mão de obra", aluguel: "Peça de aluguel" };
  P.R.modoComp = { medida: "× medida", cada: "1 a cada", fixo: "fixo por linha" };
  const UN_INTEIRA = new Set([ "un", "conjunto", "chapa", "rolo", "diaria" ]);
  const r2 = (v) => Math.round(Number(v || 0) * 100) / 100;
  P.verCusto = () => P.estado.perm.papel === "administrador" || P.pode("ver_financeiro");

  // ---------------- motor de cálculo (o mesmo para a tela de preços e para o orçamento) ----------------
  P.Calc = {
    // linha de orçamento: { produto_id | item_id, medida, quantidade } → componentes, custo e preço
    linha(l, ctx = {}) {
      if (l.peca_id) return P.I3D ? P.I3D.linha(l, ctx) : { componentes: [], custo: 0, preco: Number(l.preco_final) || 0 };
      const mult = Math.max(0, Number(l.quantidade ?? 1) || 0);
      let comps = [];
      if (l.produto || l.produto_id) {
        const pr = l.produto || P.porId("produtos", l.produto_id); if (!pr) return { componentes: [], custo: 0, preco: 0, erro: "Produto não existe mais" };
        let medida = Number(l.medida); if (!(medida > 0) && pr.unidade === "convidado") medida = Number(ctx.convidados) || 0;
        if (!(medida > 0) && pr.unidade !== "un") medida = 0; else if (!(medida > 0)) medida = 1;
        for (const c of pr.componentes || []) {
          const it = P.porId("catalogo", c.item_id); if (!it) continue;
          const q = Number(c.qtd) || 0;
          let base = c.modo === "cada" ? (q > 0 ? Math.ceil(medida / q - 1e-9) : 0) : c.modo === "fixo" ? q : q * medida;
          comps.push({ it, qtd: base * mult });
        }
      } else if (l.item_id) {
        const it = P.porId("catalogo", l.item_id); if (it) comps.push({ it, qtd: (Number(l.medida) || 1) * mult });
      }
      const componentes = comps.map(({ it, qtd }) => {
        let q = qtd * (1 + (Number(it.perda_pct) || 0) / 100);
        q = (UN_INTEIRA.has(it.unidade) || it.tipo === "aluguel") ? Math.ceil(q - 1e-9) : Math.round(q * 100) / 100;
        return { item_id: it.id, nome: it.nome, tipo: it.tipo, unidade: it.unidade, qtd: q,
          custo: r2(q * Number(it.custo || 0)), preco: r2(q * Number(it.preco || 0)) };
      });
      const custo = r2(componentes.reduce((s, c) => s + c.custo, 0));
      const preco = r2(componentes.reduce((s, c) => s + c.preco, 0));
      return { componentes, custo, preco };
    },
    // peças de aluguel reservadas por outros orçamentos nas mesmas datas (aceito = reservado; enviado = em proposta)
    ocupacao(itemId, ini, fim, foraId) {
      const r = { reservado: 0, proposta: 0 };
      if (!ini) return r;
      const f = fim || ini;
      for (const o of P.dados.orcamentos || []) {
        if (o.id === foraId || !o.data_inicio || ![ "aceito", "enviado" ].includes(o.situacao)) continue;
        const oi = o.data_inicio, of = o.data_fim || o.data_inicio;
        if (of < ini || oi > f) continue;
        for (const l of o.calculo?.linhas || []) for (const c of l.componentes || []) {
          if (c.item_id === itemId) r[o.situacao === "aceito" ? "reservado" : "proposta"] += Number(c.qtd) || 0;
        }
      }
      return r;
    },
  };

  // ---------------- tela Preços ----------------
  let aba = "produtos"; let busca = ""; let dataPecas = "";
  function render(el) {
    const pode = P.pode("configurar");
    const itens = (P.dados.catalogo || []).slice().sort((a, b) => (a.categoria || "").localeCompare(b.categoria || "", "pt-BR") || a.nome.localeCompare(b.nome, "pt-BR"));
    const prods = (P.dados.produtos || []).slice().sort((a, b) => (a.ordem - b.ordem) || a.nome.localeCompare(b.nome, "pt-BR"));
    const vc = P.verCusto();
    let corpo = "";
    if (aba === "produtos") {
      const lista = prods.filter((p) => P.contem(p.nome + " " + (p.categoria || ""), busca)); const cf = lista.some((p) => p.foto);
      corpo = lista.length ? `<div class="tabela-rol"><table class="tabela"><thead><tr><th>Produto</th><th>Cobra por</th><th class="num">Preço (1 unid.)</th>${vc ? `<th class="num">Custo</th><th class="num">Lucro</th>` : ""}<th>Itens da fórmula</th></tr></thead><tbody>
        ${lista.map((p) => { const c = P.Calc.linha({ produto_id: p.id, medida: 1, quantidade: 1 }, { convidados: 1 });
          const luc = c.preco ? Math.round(100 * (c.preco - c.custo) / c.preco) : 0;
          return `<tr class="clicavel ${p.ativo ? "" : "inativo"}" data-a="prod" data-id="${p.id}"><td><div class="com-foto">${cf ? P.miniFoto(p.foto) : ""}<div><strong>${esc(p.nome)}</strong>${p.categoria ? `<br><small class="sub">${esc(p.categoria)}</small>` : ""}${p.ativo ? "" : " " + P.selo("inativo")}</div></div></td>
            <td>${esc(P.R.unidadeItem[p.unidade] || p.unidade)}</td><td class="num">${esc(P.moeda(c.preco))}</td>
            ${vc ? `<td class="num">${esc(P.moeda(c.custo))}</td><td class="num ${luc < 20 ? "txt-alerta" : ""}">${luc}%</td>` : ""}
            <td><small>${esc((p.componentes || []).map((x) => P.porId("catalogo", x.item_id)?.nome).filter(Boolean).join(" · ")) || "—"}</small></td></tr>`; }).join("")}</tbody></table></div>`
        : P.vazio(prods.length ? "Nada com essa busca." : "Nenhum produto ainda. Cadastre primeiro os itens (materiais, mão de obra) e depois o produto com a fórmula.");
    } else {
      const lista = itens.filter((i) => i.tipo === aba && P.contem(i.nome + " " + (i.categoria || "") + " " + (i.codigo || ""), busca)); const cf = lista.some((i) => i.foto);
      const alu = aba === "aluguel"; if (alu && !dataPecas) dataPecas = P.hojeISO();
      const livres = (i) => { const oc = P.Calc.ocupacao(i.id, dataPecas, dataPecas); const l = Number(i.estoque || 0) - oc.reservado;
        return `<span class="${l > 0 ? "livres-ok" : "livres-falta"}">${l > 0 ? l : 0}</span>${oc.proposta ? `<br><small class="sub">+${oc.proposta} em proposta</small>` : ""}`; };
      corpo = lista.length ? `<div class="tabela-rol"><table class="tabela"><thead><tr><th>Item</th><th>Unidade</th>${vc ? `<th class="num">Custo</th>` : ""}<th class="num">Preço de venda</th>${alu ? `<th class="num">Peças</th><th class="num">Livres em ${esc(P.dataBR(dataPecas))}</th>` : `<th class="num">Perda</th>`}</tr></thead><tbody>
        ${lista.map((i) => `<tr class="clicavel ${i.ativo ? "" : "inativo"}" data-a="item" data-id="${i.id}"><td><div class="com-foto">${cf ? P.miniFoto(i.foto) : ""}<div>${i.codigo ? P.selo(i.codigo, "codigo") : ""}<strong>${esc(i.nome)}</strong>${i.categoria ? `<br><small class="sub">${esc(i.categoria)}</small>` : ""}${i.ativo ? "" : " " + P.selo("inativo")}</div></div></td>
          <td>${esc(P.R.unidadeItem[i.unidade] || i.unidade)}</td>${vc ? `<td class="num">${esc(P.moeda(i.custo))}</td>` : ""}<td class="num">${esc(P.moeda(i.preco))}</td>
          <td class="num">${alu ? esc(P.numero(i.estoque ?? 0, 0)) : esc(P.numero(i.perda_pct, 1)) + "%"}</td>${alu ? `<td class="num">${livres(i)}</td>` : ""}</tr>`).join("")}</tbody></table></div>`
        : P.vazio("Nenhum item aqui ainda.");
      if (alu) corpo += agendaPecas();
    }
    const ABAS = [ [ "produtos", "Produtos (fórmulas)" ], [ "material", "Materiais" ], [ "servico", "Mão de obra e serviços" ] ];
    if (P.segmentoDe(P.estado.escritorio) === "eventos" || itens.some((i) => i.tipo === "aluguel")) ABAS.push([ "aluguel", "Peças de aluguel" ]);
    el.innerHTML = `<p class="ajuda">Cadastre o que a empresa compra, faz ou aluga e monte os produtos com a fórmula. No orçamento, basta escolher o produto e digitar a medida: o sistema calcula materiais, preço${vc ? ", custo e lucro" : ""}. O valor final sempre pode ser ajustado antes de imprimir.</p>
      <div class="abas">${ABAS.map(([ k, t ]) => `<button type="button" data-aba="${k}" class="${k === aba ? "ativo" : ""}">${t}</button>`).join("")}</div>
      <div class="barra-filtros"><input type="search" id="precoBusca" placeholder="Buscar…" value="${esc(busca)}">${aba === "aluguel" ? `<label class="sub">Ver livres em <input type="date" id="precoData" value="${esc(dataPecas)}"></label>` : ""}<span class="espaco"></span>
        ${pode ? (aba === "produtos" ? `<button type="button" class="botao-principal" data-a="novoProd">+ Produto</button>` : `<button type="button" class="botao-principal" data-a="novoItem">+ Item</button>`) : ""}</div>
      <div class="cartao">${corpo}</div>
      ${pode ? "" : `<p class="ajuda">Só o administrador altera preços.</p>`}`;
    const dt = el.querySelector("#precoData"); if (dt) dt.onchange = () => { dataPecas = dt.value || P.hojeISO(); render(el); };
    const bus = el.querySelector("#precoBusca");
    bus.oninput = () => { busca = bus.value; const pos = bus.selectionStart; render(el); const b2 = el.querySelector("#precoBusca"); b2.focus(); b2.setSelectionRange(pos, pos); };
    el.onclick = (e) => {
      const ab = e.target.closest("[data-aba]"); if (ab) { aba = ab.dataset.aba; busca = ""; render(el); return; }
      const b = e.target.closest("[data-a]"); if (!b) return;
      if (b.dataset.a === "orc") { P.estado.param = { orcamento: b.dataset.id }; return P.ir?.("orcamentos", { orcamento: b.dataset.id }); }
      if (b.dataset.a === "novoItem") formItem(null, aba);
      if (b.dataset.a === "item") formItem(P.porId("catalogo", b.dataset.id));
      if (b.dataset.a === "novoProd") formProduto(null);
      if (b.dataset.a === "prod") formProduto(P.porId("produtos", b.dataset.id));
    };
  }

  // próximas datas com peças de aluguel: aceito = reservado; enviado = em proposta (ainda pode virar)
  function agendaPecas() {
    const hoje = P.hojeISO();
    const orcs = (P.dados.orcamentos || []).filter((o) => o.data_inicio && (o.data_fim || o.data_inicio) >= hoje && [ "aceito", "enviado" ].includes(o.situacao))
      .map((o) => { const pecas = {}; for (const l of o.calculo?.linhas || []) for (const c of l.componentes || []) if (c.tipo === "aluguel") pecas[c.nome] = (pecas[c.nome] || 0) + Number(c.qtd || 0);
        return { o, pecas }; }).filter((x) => Object.keys(x.pecas).length).sort((a, b) => a.o.data_inicio.localeCompare(b.o.data_inicio));
    if (!orcs.length) return "";
    return `<h3 class="form-secao" style="margin-top:18px">Próximas datas com peças separadas</h3><ul class="agenda-pecas">${orcs.slice(0, 30).map(({ o, pecas }) => `<li>
      <div><strong>${esc(P.dataBR(o.data_inicio))}${o.data_fim && o.data_fim !== o.data_inicio ? " a " + esc(P.dataBR(o.data_fim)) : ""}</strong> · ${esc(o.titulo)}
        ${P.selo(o.situacao === "aceito" ? "reservado" : "em proposta", "orc-" + o.situacao)} <button type="button" class="link-botao" data-a="orc" data-id="${o.id}">abrir</button></div>
      <div class="pecas">${Object.entries(pecas).map(([ n, q ]) => `<span>${esc(P.numero(q, 0))} × ${esc(n)}</span>`).join("")}</div></li>`).join("")}</ul>`;
  }

  async function formItem(x, tipo) {
    const pode = P.pode("configurar");
    const vc = P.verCusto();
    const r = await P.form({
      titulo: x ? x.nome : "Novo item", subtitulo: pode ? "Preço de venda é o que entra no orçamento; o custo serve para mostrar o lucro." : "Só leitura.",
      campos: [
        { id: "tipo", rotulo: "Tipo", tipo: "select", opcoes: P.opcoes(P.R.tipoItem), vazio: false },
        { id: "nome", rotulo: "Nome", obrig: true, placeholder: "Ex.: Chapa galvanizada nº 26 (corte 30 cm)" },
        { id: "categoria", rotulo: "Categoria", placeholder: "Ex.: Chapas, Ferragens, Mão de obra" },
        { id: "codigo", rotulo: "Código (opcional)" },
        { id: "unidade", rotulo: "Unidade", tipo: "select", opcoes: P.opcoes(P.R.unidadeItem), vazio: false },
        ...(vc ? [ { id: "custo", rotulo: "Custo (R$ por unidade)", tipo: "number", passo: "0.01" } ] : []),
        { id: "preco", rotulo: "Preço de venda (R$ por unidade)", tipo: "number", passo: "0.01", obrig: true },
        { id: "perda_pct", rotulo: "Perda / sobra (%)", tipo: "number", passo: "0.1", ajuda: "Somada na quantidade. Ex.: 5% de retalho." },
        { id: "estoque", rotulo: "Peças que a empresa tem (aluguel)", tipo: "number", passo: "1", ajuda: "Só para peças de aluguel: o orçamento avisa quando faltar peça na data." },
        { id: "ativo", rotulo: "Situação", tipo: "checkbox", texto: "Ativo (aparece nos orçamentos)" },
        { id: "foto", rotulo: "Foto", tipo: "foto", largura: "inteira" },
        { id: "observacoes", rotulo: "Observações", tipo: "textarea" },
      ],
      valores: x || { tipo: tipo && tipo !== "produtos" ? tipo : "material", unidade: tipo === "servico" ? "m" : tipo === "aluguel" ? "un" : "m", ativo: true, perda_pct: 0 },
      salvarTexto: pode ? "Salvar" : "Fechar",
      aoSalvar: pode ? (v) => P.salvar("catalogo", { ...v, custo: v.custo ?? x?.custo ?? 0, preco: v.preco ?? 0, perda_pct: v.perda_pct ?? 0, id: x?.id, version: x?.version }) : null,
      aoExcluir: pode && x ? () => P.excluir("catalogo", x.id, [ "catalogo" ]) : null,
    });
    if (r) P.redesenhar();
  }

  function formProduto(x) {
    const pode = P.pode("configurar"); const vc = P.verCusto();
    const v = x ? JSON.parse(JSON.stringify(x)) : { nome: "", categoria: "", unidade: P.segmentoDe(P.estado.escritorio) === "eventos" ? "convidado" : "m", descricao: "", componentes: [ { item_id: "", modo: "medida", qtd: 1 } ], modelo_id: "", ativo: true, ordem: 0 };
    const itens = (P.dados.catalogo || []).filter((i) => i.ativo || v.componentes.some((c) => c.item_id === i.id)).sort((a, b) => (a.categoria || "").localeCompare(b.categoria || "", "pt-BR") || a.nome.localeCompare(b.nome, "pt-BR"));
    const modelos = (P.dados.modelos || []).filter((m) => m.ativo);
    const d = document.createElement("dialog"); d.className = "form-dialog orc-dialog";
    const dis = pode ? "" : "disabled";
    const linhaComp = (c, i) => `<div class="orc-linha comp" data-i="${i}">
      <select data-c="item_id" ${dis}><option value="">— item do catálogo —</option>${itens.map((it) => `<option value="${it.id}" ${it.id === c.item_id ? "selected" : ""}>${esc(it.nome)} (${esc(P.R.unidadeItem[it.unidade] || it.unidade)})</option>`).join("")}</select>
      <select data-c="modo" ${dis}>${P.opcoes(P.R.modoComp).map(([ k, t ]) => `<option value="${k}" ${k === c.modo ? "selected" : ""}>${t}</option>`).join("")}</select>
      <input data-c="qtd" type="number" step="any" value="${c.qtd ?? ""}" ${dis} title="Quantidade">
      ${pode ? `<button type="button" class="x" data-rm="${i}" title="Tirar">×</button>` : ""}</div>`;
    const simular = () => {
      const med = Number(d.querySelector("[data-sim]")?.value) || 1;
      return { med, c: P.Calc.linha({ produto: v, medida: med, quantidade: 1 }, { convidados: med }) };
    };
    const desenhar = (med = 10) => {
      d.innerHTML = `<form class="form-corpo" method="dialog"><header><h2>${x ? esc(x.nome) : "Novo produto"}</h2><p class="ajuda">A fórmula diz quanto de cada item entra por medida. Teste com uma medida abaixo para conferir a conta.</p></header>
        <div class="form-campos">
          <label class="inteira">Nome *<input data-f="nome" value="${esc(v.nome)}" ${dis} placeholder="Ex.: Calha moldura 30 cm galvanizada"></label>
          <label>Categoria<input data-f="categoria" value="${esc(v.categoria || "")}" ${dis}></label>
          <label>Cobra por<select data-f="unidade" ${dis}>${P.opcoes(P.R.unidadeItem).map(([ k, t ]) => `<option value="${k}" ${k === v.unidade ? "selected" : ""}>${t}</option>`).join("")}</select></label>
          <label class="inteira">Descrição para o cliente (vai no PDF)<textarea data-f="descricao" rows="2" ${dis}>${esc(v.descricao || "")}</textarea></label>
          <label>Etapas quando o orçamento for aceito<select data-f="modelo_id" ${dis}><option value="">—</option>${modelos.map((m) => `<option value="${m.id}" ${m.id === v.modelo_id ? "selected" : ""}>${esc(m.nome)}</option>`).join("")}</select></label>
          <label>Ordem na lista<input data-f="ordem" type="number" step="1" value="${v.ordem ?? 0}" ${dis}></label>
          <div class="campo inteira">Foto (aparece na lista, no orçamento e no PDF)${P.campoFotoHtml("foto", v.foto)}</div>
          <label class="check inteira"><input type="checkbox" data-f="ativo" ${v.ativo ? "checked" : ""} ${dis}> Ativo (aparece nos orçamentos)</label>
          <div class="inteira"><h3 class="form-secao">Fórmula</h3>${v.componentes.map(linhaComp).join("")}
            ${pode ? `<button type="button" class="link-botao" data-add>+ Item na fórmula</button>` : ""}</div>
          <div class="inteira simulador"><h3 class="form-secao">Teste a conta</h3>
            <label>Medida (${esc(P.R.unidadeItem[v.unidade] || v.unidade)})<input data-sim type="number" step="any" value="${med}"></label>
            <div id="simRes"></div></div>
        </div>
        <p class="erro" hidden></p>
        <footer>${pode && x ? `<button type="button" class="link-botao perigo" data-f="excluir">Excluir</button>` : ""}<span class="espaco"></span>
          <button type="button" class="botao" data-f="fechar">${pode ? "Cancelar" : "Fechar"}</button>${pode ? `<button type="submit" class="botao-principal">Salvar</button>` : ""}</footer></form>`;
      mostrarSim(); P.ligarFotos(d);
      if (!pode) d.querySelectorAll(".campo-foto button").forEach((b) => { b.hidden = true; });
    };
    const mostrarSim = () => {
      const { med, c } = simular();
      const luc = c.preco ? Math.round(100 * (c.preco - c.custo) / c.preco) : 0;
      d.querySelector("#simRes").innerHTML = `<div class="tabela-rol"><table class="tabela compacta"><thead><tr><th>Item</th><th class="num">Qtd</th><th class="num">Preço</th>${vc ? `<th class="num">Custo</th>` : ""}</tr></thead><tbody>
        ${c.componentes.map((k) => `<tr><td>${esc(k.nome)}</td><td class="num">${esc(P.numero(k.qtd))} ${esc(P.R.unidadeItem[k.unidade] || k.unidade)}</td><td class="num">${esc(P.moeda(k.preco))}</td>${vc ? `<td class="num">${esc(P.moeda(k.custo))}</td>` : ""}</tr>`).join("")}</tbody>
        <tfoot><tr><th>Total para ${esc(P.numero(med))} ${esc(P.R.unidadeItem[v.unidade] || v.unidade)}</th><th></th><th class="num">${esc(P.moeda(c.preco))}</th>${vc ? `<th class="num">${esc(P.moeda(c.custo))}</th>` : ""}</tr></tfoot></table></div>
        ${vc && c.preco ? `<p class="sub">Lucro: <strong>${esc(P.moeda(c.preco - c.custo))}</strong> (${luc}%)</p>` : ""}`;
    };
    const ler = () => {
      d.querySelectorAll("[data-f]").forEach((c) => { if (c.tagName === "BUTTON") return; v[c.dataset.f] = c.type === "checkbox" ? c.checked : c.type === "number" ? Number(c.value || 0) : c.value; });
      v.foto = d.querySelector(".campo-foto input[type=hidden]")?.value || "";
      v.componentes = [ ...d.querySelectorAll(".orc-linha.comp") ].map((l) => ({ item_id: l.querySelector("[data-c=item_id]").value, modo: l.querySelector("[data-c=modo]").value, qtd: Number(l.querySelector("[data-c=qtd]").value || 0) }));
    };
    desenhar(); document.body.appendChild(d);
    d.addEventListener("close", () => d.remove());
    d.addEventListener("input", (e) => { if (e.target.matches("[data-sim],[data-c=qtd]")) { ler(); mostrarSim(); } });
    d.addEventListener("change", (e) => { if (e.target.matches("[data-c],[data-f=unidade]")) { const m = d.querySelector("[data-sim]")?.value; ler(); desenhar(m); } });
    d.addEventListener("click", (e) => {
      if (e.target.closest("[data-add]")) { const m = d.querySelector("[data-sim]").value; ler(); v.componentes.push({ item_id: "", modo: "medida", qtd: 1 }); desenhar(m); }
      const rm = e.target.closest("[data-rm]"); if (rm) { const m = d.querySelector("[data-sim]").value; ler(); v.componentes.splice(Number(rm.dataset.rm), 1); desenhar(m); }
      if (e.target.closest("[data-f=fechar]")) d.close();
      if (e.target.closest("[data-f=excluir]") && confirm("Excluir este produto? Orçamentos já feitos não mudam.")) P.excluir("produtos", x.id, [ "produtos" ]).then(() => { d.close(); P.redesenhar(); }).catch((err) => P.toast(P.msgErro(err)));
    });
    d.addEventListener("submit", async (e) => {
      e.preventDefault(); ler(); const erro = d.querySelector(".erro");
      try {
        if (!v.nome.trim()) throw new Error("Escreva o nome do produto.");
        const comps = v.componentes.filter((c) => c.item_id && c.qtd > 0);
        if (!comps.length) throw new Error("Coloque pelo menos um item na fórmula.");
        await P.salvar("produtos", { nome: v.nome.trim(), categoria: v.categoria || null, unidade: v.unidade, descricao: v.descricao || null, foto: v.foto || null, componentes: comps,
          modelo_id: v.modelo_id || null, ativo: !!v.ativo, ordem: Number(v.ordem) || 0, id: x?.id, version: x?.version });
        d.close(); P.toast("Produto salvo."); P.redesenhar();
      } catch (err) { erro.textContent = P.msgErro(err); erro.hidden = false; }
    });
    d.showModal();
  }

  P.pagina("catalogo", { titulo: "Preços", render });
})();
