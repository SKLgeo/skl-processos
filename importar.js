// SKL Processos — Importar planilha (Configurações → Importar planilha): traz de uma vez os clientes, imóveis
// e processos que o escritório já controlava no Excel. A leitura é feita no aparelho; o banco (proc_importar)
// não duplica cliente (mesmo CPF/CNPJ ou nome) nem imóvel (mesma denominação + município).
(() => {
  "use strict";
  const P = window.SKLProc; const { esc } = P;
  const COLUNAS = [
    [ "titulo", "Título do processo *", [ "titulo", "processo", "descricao", "servico contratado", "nome do processo" ] ],
    [ "cliente", "Cliente", [ "cliente", "nome do cliente", "proprietario", "requerente", "contratante" ] ],
    [ "documento", "CPF/CNPJ", [ "cpf", "cnpj", "cpf/cnpj", "documento", "cpf cnpj" ] ],
    [ "celular", "Celular", [ "celular", "telefone", "whatsapp", "fone", "contato" ] ],
    [ "email", "E-mail", [ "email", "e-mail" ] ],
    [ "imovel", "Imóvel (nome)", [ "imovel", "fazenda", "denominacao", "propriedade", "lote", "nome do imovel" ] ],
    [ "municipio", "Município", [ "municipio", "cidade" ] ],
    [ "uf", "UF", [ "uf", "estado" ] ],
    [ "tipo_imovel", "Rural ou urbano", [ "tipo do imovel", "tipo imovel", "rural/urbano", "zona" ] ],
    [ "area", "Área", [ "area", "area total", "tamanho" ] ],
    [ "unidade", "Unidade da área (ha, m2…)", [ "unidade", "unidade da area" ] ],
    [ "ccir", "CCIR", [ "ccir" ] ],
    [ "car", "CAR", [ "car", "recibo car", "numero car" ] ],
    [ "matricula", "Matrícula", [ "matricula", "n matricula", "numero da matricula" ] ],
    [ "cartorio", "Cartório", [ "cartorio", "oficio", "cri" ] ],
    [ "servico", "Serviço (nome do modelo)", [ "servico", "tipo de servico", "tipo", "modelo" ] ],
    [ "responsavel", "Responsável (e-mail da equipe)", [ "responsavel", "tecnico", "e-mail do responsavel" ] ],
    [ "situacao", "Situação (ativo, concluído…)", [ "situacao", "status", "andamento" ] ],
    [ "codigo", "Código", [ "codigo", "numero", "n", "no", "os", "n os", "no os", "numero os", "ordem de servico", "n processo" ] ],
    [ "valor", "Valor contratado", [ "valor", "valor contratado", "preco", "honorarios" ] ],
    [ "contrato_em", "Data do contrato", [ "data do contrato", "contrato", "data", "inicio", "contratado em" ] ],
    [ "previsao", "Previsão de entrega", [ "previsao", "prazo", "entrega", "previsao de entrega" ] ],
    [ "pasta", "Pasta no computador", [ "pasta", "caminho", "diretorio" ] ],
    [ "observacoes", "Observações", [ "observacoes", "obs", "observacao", "anotacoes" ] ],
  ];
  const NUMERICOS = new Set([ "area", "valor" ]); const DATAS = new Set([ "contrato_em", "previsao" ]);
  let st = null; let st_unidadeCab = ""; // { arquivo, cab:[], linhas:[[]], mapa:{chave: índice} , resultado }

  const norm = (t) => P.semAcento(String(t ?? "")).toLowerCase().replace(/[º°ª.#:]/g, "").replace(/\s+/g, " ").trim();
  function adivinhar(cab) {
    const mapa = {}; const usados = new Set();
    const semParenteses = (c) => norm(c).replace(/\(.*?\)/g, "").replace(/\s+/g, " ").trim(); // "Área (ha)" → "area"
    for (const teste of [ norm, semParenteses ]) {
      for (const [ k, , sin ] of COLUNAS) {
        if (mapa[k] != null) continue;
        const i = cab.findIndex((c, j) => !usados.has(j) && sin.includes(teste(c)));
        if (i >= 0) { mapa[k] = i; usados.add(i); }
      }
    }
    // unidade escrita no cabeçalho da área: "Área (ha)", "Área m²"
    if (mapa.area != null && mapa.unidade == null) st_unidadeCab = unidade(String(cab[mapa.area]).replace(/^[^(]*\(?/, "").replace(/\)$/, "")); else st_unidadeCab = "";
    return mapa;
  }
  const pad = (n) => String(n).padStart(2, "0");
  function dataISO(v) {
    if (v == null || v === "") return "";
    if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
    const s = String(v).trim();
    let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
    if (m) { const a = m[3].length === 2 ? "20" + m[3] : m[3]; return `${a}-${pad(m[2])}-${pad(m[1])}`; }
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    if (/^\d{5}$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000); return d.toISOString().slice(0, 10); }
    return "";
  }
  function numero(v) {
    if (v == null || v === "") return "";
    if (typeof v === "number") return String(v);
    let s = String(v).replace(/[R$\s]/g, "").replace(/(ha|m2|m²)$/i, "");
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); // 1.500 = mil e quinhentos
    return isFinite(Number(s)) ? String(Number(s)) : "";
  }
  function unidade(v) {
    const t = norm(v).replace(/²/g, "2");
    if (!t) return "";
    if (/^(m2|m|metro)/.test(t)) return "m2";
    if (/^ha|hect/.test(t)) return "ha";
    if (/mineir/.test(t)) return "alq_mineiro"; if (/goian/.test(t)) return "alq_goiano"; if (/paulist/.test(t)) return "alq_paulista";
    if (/baian/.test(t)) return "alq_baiano"; if (/norte/.test(t)) return "alq_norte";
    return "ha";
  }
  function montarLinhas() {
    const out = [];
    for (const l of st.linhas) {
      const o = {};
      for (const [ k ] of COLUNAS) {
        const i = st.mapa[k]; if (i == null || i === "") continue;
        let v = l[i];
        if (DATAS.has(k)) v = dataISO(v); else if (NUMERICOS.has(k)) v = numero(v); else if (k === "unidade") v = unidade(v);
        else v = v instanceof Date ? dataISO(v) : String(v ?? "").trim();
        if (v !== "") o[k] = v;
      }
      if (!o.unidade && o.area && st_unidadeCab) o.unidade = st_unidadeCab;
      if (Object.keys(o).length) out.push(o);
    }
    return out;
  }

  function baixar(nome, bytes, tipo) {
    const url = URL.createObjectURL(new Blob([ bytes ], { type: tipo }));
    const a = document.createElement("a"); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  function baixarModelo() {
    const X = window.XLSX;
    const cab = COLUNAS.map(([ , r ]) => r.replace(" *", ""));
    const ex = !P.segAgri() ? [
      [ P.ex("titulo").replace(/^Ex\.: /, ""), "Maria Souza", "123.456.789-09", "(66) 99999-0000", "maria@exemplo.com", "", "Rondonópolis", "MT", "", "", "",
        "", "", "", "", P.modelosDoRamo()[0]?.nome || "", "", "Ativo", "2026-001", "1.800,00", "10/11/2026", "28/11/2026", "", "Exemplo: apague esta linha" ],
    ] : [
      [ "Georreferenciamento Fazenda Boa Vista", "João da Silva", "123.456.789-09", "(66) 99999-0000", "joao@exemplo.com", "Fazenda Boa Vista", "Rondonópolis", "MT", "Rural", "152,35", "ha",
        "", "", "12.345", "1º Ofício de Rondonópolis", "Georreferenciamento", "", "Ativo", "2026-001", "8.500,00", "10/11/2026", "28/02/2027", "", "Exemplo: apague esta linha" ],
      [ "CAR Sítio Água Limpa", "Maria Souza", "", "(66) 98888-1111", "", "Sítio Água Limpa", "Juscimeira", "MT", "Rural", "38", "ha",
        "", "MT-1234567-ABCD", "", "", "CAR", "", "Ativo", "2026-002", "1.800,00", "15/11/2026", "", "", "" ],
    ];
    const ws = X.utils.aoa_to_sheet([ cab, ...ex ]);
    ws["!cols"] = cab.map((c) => ({ wch: Math.max(12, c.length + 2) }));
    const lg = X.utils.aoa_to_sheet([ [ "Coluna", "Como preencher" ], ...COLUNAS.map(([ k, r ]) => [ P.rot(r), {
      titulo: P.rot("Obrigatório. Um processo por linha."), cliente: "Nome. Se já existir (mesmo CPF/CNPJ ou mesmo nome), usa o cadastro que já está no sistema.",
      servico: "Nome do modelo de etapas (Configurações → Modelos de etapas). Com o nome certo, as etapas e a lista de documentos já entram.",
      responsavel: "E-mail de quem é da equipe no sistema.", situacao: "Ativo, Pausado, Concluído ou Cancelado (vazio = Ativo).",
      contrato_em: "Data: 10/11/2026", previsao: "Data: 28/02/2027", valor: "Número: 8.500,00", area: "Número: 152,35",
      unidade: "ha, m2, alqueire mineiro, alqueire goiano, alqueire paulista, alqueire baiano ou alqueire do norte", tipo_imovel: "Rural ou Urbano (vazio = Rural)",
      imovel: P.rot("Se já existir um imóvel com o mesmo nome no mesmo município, usa o que já está no sistema."),
    }[k] || "" ]) ]);
    lg["!cols"] = [ { wch: 32 }, { wch: 110 } ];
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, P.rot("Processos")); X.utils.book_append_sheet(wb, lg, "Como preencher");
    baixar("modelo-importacao-processos.xlsx", X.write(wb, { type: "array", bookType: "xlsx" }), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }

  async function lerArquivo(f) {
    const buf = await f.arrayBuffer();
    const wb = window.XLSX.read(buf, { type: "array", cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = window.XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", blankrows: false });
    // cabeçalho = 1ª linha com 2+ células escritas (pula títulos de planilha)
    const ic = rows.findIndex((r) => r.filter((c) => String(c ?? "").trim() !== "").length >= 2);
    if (ic < 0) throw new Error("Não achei o cabeçalho da planilha.");
    const cab = rows[ic].map((c) => String(c ?? "").trim());
    const linhas = rows.slice(ic + 1).filter((r) => r.some((c) => String(c ?? "").trim() !== ""));
    st = { arquivo: f.name, cab, linhas, mapa: adivinhar(cab), resultado: null };
  }

  function render(el) {
    if (!P.pode("configurar")) { el.innerHTML = P.vazio(P.rot("Só quem configura o escritório pode importar.")); return; }
    let corpo = "";
    if (st && !st.resultado) {
      const linhas = montarLinhas(); const validas = linhas.filter((l) => l.titulo);
      const opc = (k) => `<select data-col="${k}"><option value="">— não importar —</option>${st.cab.map((c, i) => `<option value="${i}" ${st.mapa[k] === i ? "selected" : ""}>${esc(c || "(coluna " + (i + 1) + ")")}</option>`).join("")}</select>`;
      const mostrar = COLUNAS.filter(([ k ]) => st.mapa[k] != null).map(([ k ]) => k);
      corpo = `<div class="cartao"><h3>2 · Confira as colunas</h3><p class="ajuda">Arquivo <strong>${esc(st.arquivo)}</strong> · ${st.linhas.length} linha(s). Ajuste se alguma coluna não foi reconhecida.</p>
        <div class="imp-mapa">${COLUNAS.map(([ k, r ]) => `<label><span>${esc(P.rot(r))}</span>${opc(k)}</label>`).join("")}</div></div>
        <div class="cartao"><h3>3 · Prévia (primeiras 8 linhas)</h3>
          ${st.mapa.titulo == null ? `<p class="aviso">Escolha qual coluna é o <strong>${P.rot("Título do processo")}</strong>: sem ela nada é importado.</p>` : ""}
          <div class="tabela-rol"><table class="tabela"><thead><tr>${mostrar.map((k) => `<th>${esc(P.rot(COLUNAS.find((c) => c[0] === k)[1].replace(" *", "")))}</th>`).join("")}</tr></thead>
          <tbody>${linhas.slice(0, 8).map((l) => `<tr class="${l.titulo ? "" : "txt-alerta"}">${mostrar.map((k) => `<td>${esc(DATAS.has(k) ? P.dataBR(l[k]) : l[k] ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
          <p class="sub">${validas.length} ${P.rot("processo(s) para importar")}${linhas.length - validas.length ? ` · ${linhas.length - validas.length} linha(s) sem título serão puladas` : ""}${P.rot(`.
            Cliente e imóvel que já existem no sistema não são duplicados.`)}</p>
          <div class="acoes"><button type="button" class="botao-principal" id="impIr" ${validas.length ? "" : "disabled"}>Importar ${validas.length} ${P.rot("processo(s)")}</button>
            <button type="button" class="botao" id="impCancelar">Escolher outro arquivo</button></div></div>`;
    } else if (st?.resultado) {
      const r = st.resultado;
      corpo = `<div class="cartao"><h3>✓ Importação concluída</h3>
        <div class="numeros"><div class="numero"><span>${P.rot("Processos criados")}</span><strong>${r.processos}</strong></div><div class="numero"><span>Clientes novos</span><strong>${r.clientes}</strong></div>
        <div class="numero"><span>${P.rot("Imóveis novos")}</span><strong>${r.imoveis}</strong></div><div class="numero ${r.erros.length ? "alerta" : ""}"><span>Linhas com erro</span><strong>${r.erros.length}</strong></div></div>
        ${r.erros.length ? `<details open><summary>Linhas que não entraram</summary><ul class="lista-itens">${r.erros.slice(0, 60).map((x) => `<li><div class="titulo">${esc(x.titulo || "Linha " + x.linha)}</div><div class="sub">${esc(P.msgErro(x.erro))}</div></li>`).join("")}</ul></details>` : ""}
        <div class="acoes"><button type="button" class="botao" id="impVer">${P.rot("Ver os processos")}</button> <button type="button" class="botao" id="impCancelar">Importar outra planilha</button></div></div>`;
    }
    el.innerHTML = `<div class="cartao"><h3>1 · Escolha a planilha</h3>
        <p class="ajuda">${P.rot(`Excel (.xlsx) ou CSV, uma linha por processo. Pode usar a sua planilha de sempre: o sistema reconhece as colunas pelo nome.
          Se preferir, baixe o modelo, copie os dados para ele e envie.`)}</p>
        <div class="acoes"><label class="botao"><input type="file" id="impArquivo" accept=".xlsx,.xls,.csv" hidden>📄 Escolher planilha</label>
          <button type="button" class="botao" id="impModelo">⬇ Baixar planilha modelo</button></div></div>${corpo}`;
    el.querySelector("#impModelo").onclick = baixarModelo;
    el.querySelector("#impArquivo").onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try { await lerArquivo(f); } catch (err) { P.toast("Não consegui ler a planilha: " + (err.message || err)); st = null; }
      render(el);
    };
    el.querySelectorAll("[data-col]").forEach((s) => { s.onchange = () => { st.mapa[s.dataset.col] = s.value === "" ? null : Number(s.value); render(el); }; });
    const cancel = el.querySelector("#impCancelar"); if (cancel) cancel.onclick = () => { st = null; render(el); };
    const ver = el.querySelector("#impVer"); if (ver) ver.onclick = () => { st = null; P.ir("processos"); };
    const ir = el.querySelector("#impIr");
    if (ir) ir.onclick = async () => {
      const linhas = montarLinhas().filter((l) => l.titulo);
      ir.disabled = true; const tot = { linhas: 0, processos: 0, clientes: 0, imoveis: 0, erros: [] };
      try {
        for (let i = 0; i < linhas.length; i += 400) {
          ir.textContent = `Importando… ${Math.min(i + 400, linhas.length)} de ${linhas.length}`;
          const { data, error } = await P.sb.rpc("proc_importar", { p_escritorio: P.estado.escritorio.id, p_linhas: linhas.slice(i, i + 400) });
          if (error) throw error;
          for (const k of [ "linhas", "processos", "clientes", "imoveis" ]) tot[k] += data[k] || 0;
          tot.erros.push(...(data.erros || []).map((x) => ({ ...x, linha: x.linha + i, titulo: linhas[i + x.linha - 1]?.titulo })));
        }
        st.resultado = tot;
        await P.carregar();
        P.toast(`${tot.processos} ${P.rot("processo(s) importado(s).")}`);
      } catch (err) { P.toast(P.msgErro(err)); }
      render(el);
    };
  }
  P.renderImportar = render;
})();
