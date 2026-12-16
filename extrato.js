// SKL Processos — Financeiro → "🏦 Extrato do banco": dar baixa nas parcelas pelo extrato do internet banking (OFX ou CSV).
// O arquivo é lido aqui no aparelho e não sobe para lugar nenhum. Cada crédito é casado com uma parcela em aberto pelo
// valor, pela data e pelo nome do cliente no histórico; nada é baixado sem a pessoa confirmar. A linha usada fica guardada
// (proc_extrato_lancamentos), então importar o mesmo extrato de novo não baixa duas vezes.
(() => {
  "use strict";
  const P = window.SKLProc; const { esc } = P;
  let st = null; // { arquivo, itens:[{chave,data,valor,descricao, ja, escolha, sugestao, motivo}] }
  let conta = "";
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const normal = (t) => P.semAcento(t).toLowerCase();
  const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000);
  function decodificar(buffer) {
    try { return new TextDecoder("utf-8", { fatal: true }).decode(buffer); } catch { return new TextDecoder("windows-1252").decode(buffer); }
  }
  function lerValor(txt) {
    let s = String(txt || "").trim(); if (!s) return null;
    const neg = /^-|-$|\(.*\)|\s[dD]$/.test(s);
    s = s.replace(/[^\d.,]/g, ""); if (!s) return null;
    const v = s.lastIndexOf(","), p = s.lastIndexOf(".");
    s = v > p ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    const n = Number(s); if (!Number.isFinite(n)) return null;
    return neg ? -n : n;
  }
  function lerData(txt) {
    const s = String(txt || "").trim();
    let m = s.match(/^(\d{4})-?(\d{2})-?(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
    if (m) { const a = m[3].length === 2 ? "20" + m[3] : m[3]; return `${a}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`; }
    return null;
  }
  function lerOfx(texto) {
    const conta = (texto.match(/<ACCTID>([^<\r\n]+)/i) || [])[1] || "";
    const campo = (b, t) => { const m = b.match(new RegExp(`<${t}>([^<\\r\\n]*)`, "i")); return m ? m[1].trim() : ""; };
    const vistos = new Map();
    return texto.split(/<STMTTRN>/i).slice(1).map((b) => {
      const data = lerData(campo(b, "DTPOSTED")); const valor = lerValor(campo(b, "TRNAMT").replace(/^\+/, ""));
      const descricao = [ campo(b, "NAME"), campo(b, "MEMO") ].filter(Boolean).join(" · ") || campo(b, "TRNTYPE");
      const fitid = campo(b, "FITID"); let chave;
      if (fitid) chave = `ofx:${conta.trim()}:${fitid}`;
      else { const base = `ofx:${data}|${valor}|${normal(descricao).slice(0, 80)}`; const n = (vistos.get(base) || 0) + 1; vistos.set(base, n); chave = `${base}|#${n}`; }
      return { chave, data, valor: valor == null ? null : r2(valor), descricao };
    }).filter((l) => l.data && l.valor != null);
  }
  function lerCsv(texto) {
    const linhas = texto.split(/\r?\n/).filter((l) => l.trim());
    const amostra = linhas.slice(0, 10).join("\n");
    const sep = [ ";", "\t", "," ].map((s) => [ s, amostra.split(s).length ]).sort((a, b) => b[1] - a[1])[0][0];
    const partir = (l) => { const out = []; let cur = "", q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out.map((c) => c.trim()); };
    let ini = -1, col = null;
    for (let i = 0; i < Math.min(linhas.length, 20); i++) {
      const cab = partir(linhas[i]).map(normal);
      const iData = cab.findIndex((c) => /^data|dt\.? ?lanc|date/.test(c));
      const iCred = cab.findIndex((c) => /credito|entrada/.test(c) && !/debito/.test(c));
      const iDeb = cab.findIndex((c) => /debito|saida/.test(c) && !/credito/.test(c));
      const iValor = cab.findIndex((c) => /^valor|quantia|montante|amount/.test(c));
      const iDesc = cab.findIndex((c) => /descri|historico|lancamento|memo|detalhe|identifica/.test(c));
      if (iData >= 0 && (iValor >= 0 || iCred >= 0)) { ini = i; col = { iData, iValor, iCred, iDeb, iDesc }; break; }
    }
    if (ini < 0) col = { iData: 0, iValor: -2, iCred: -1, iDeb: -1, iDesc: -2 };
    const vistos = new Map(); const out = [];
    for (const l of linhas.slice(ini + 1)) {
      const c = partir(l); const data = lerData(c[col.iData]); if (!data) continue;
      let valor = null;
      if (col.iValor === -2) { for (let k = c.length - 1; k > 0; k--) { const v = lerValor(c[k]); if (v != null && /\d/.test(c[k])) { valor = v; break; } } }
      else if (col.iValor >= 0 && c[col.iValor]) valor = lerValor(c[col.iValor]);
      else if (col.iCred >= 0 && lerValor(c[col.iCred])) valor = Math.abs(lerValor(c[col.iCred]));
      else if (col.iDeb >= 0 && lerValor(c[col.iDeb])) valor = -Math.abs(lerValor(c[col.iDeb]));
      if (valor == null) continue;
      const descricao = col.iDesc >= 0 ? c[col.iDesc] : (c.slice(1).filter((x) => !/^[-\d.,R$\s()]+$/.test(x)).sort((a, b) => b.length - a.length)[0] || "");
      const base = `csv:${data}|${valor.toFixed(2)}|${normal(descricao).replace(/\s+/g, " ").slice(0, 80)}`;
      const n = (vistos.get(base) || 0) + 1; vistos.set(base, n);
      out.push({ chave: `${base}|#${n}`, data, valor: r2(valor), descricao });
    }
    return out;
  }

  // ---- casamento com as parcelas em aberto
  const clienteDoRec = (r) => P.clienteDe(P.porId("projetos", r.projeto_id));
  function nomeBate(desc, r) {
    const cli = clienteDoRec(r); if (!cli) return false;
    const d = normal(desc);
    const partes = normal(cli.nome).split(/\s+/).filter((p) => p.length >= 4 && ![ "silva", "souza", "santos", "oliveira", "pereira", "lima", "costa" ].includes(p));
    return partes.length > 0 && partes.some((p) => d.includes(p));
  }
  function casar(itens) {
    const abertos = (P.dados.recebiveis || []).filter((r) => r.situacao === "aberto");
    const usados = new Set();
    for (const it of itens) {
      it.escolha = ""; it.sugestao = null; it.motivo = "";
      if (it.ja || it.valor <= 0) continue;
      const mesmos = abertos.filter((r) => !usados.has(r.id) && Math.abs(Number(r.valor) - it.valor) < 0.01 && (!r.vencimento || (diasEntre(r.vencimento, it.data) >= -40 && diasEntre(r.vencimento, it.data) <= 120)));
      const comNome = mesmos.filter((r) => nomeBate(it.descricao, r));
      let r = null;
      if (comNome.length === 1) { r = comNome[0]; it.motivo = "valor + nome do cliente"; }
      else if (mesmos.length === 1) { r = mesmos[0]; it.motivo = "valor único em aberto"; }
      else if (comNome.length > 1 || mesmos.length > 1) {
        const lista = comNome.length ? comNome : mesmos;
        const perto = lista.filter((x) => x.vencimento && Math.abs(diasEntre(x.vencimento, it.data)) <= 15);
        if (perto.length === 1) { r = perto[0]; it.motivo = (comNome.length ? "valor + nome" : "valor") + " + vencimento perto da data"; usados.add(r.id); it.escolha = r.id; continue; }
        it.sugestao = lista.slice().sort((a, b) => Math.abs(diasEntre(a.vencimento || it.data, it.data)) - Math.abs(diasEntre(b.vencimento || it.data, it.data)))[0];
        it.motivo = `${lista.length} parcelas com esse valor: confira`;
      } else {
        const aprox = abertos.filter((x) => !usados.has(x.id) && nomeBate(it.descricao, x));
        if (aprox.length) { it.sugestao = aprox[0]; it.motivo = "nome do cliente, valor diferente: confira"; }
      }
      if (r) { it.escolha = r.id; usados.add(r.id); }
    }
  }
  // crédito sem parcela que bate com a soma dos líquidos previstos da maquininha (aba Maquininha) = depósito da maquininha
  async function acharDepositosMaq(itens) {
    if (!window.SKLMaquininhaLer || !P.funcao("maquininha")) return;
    const sem = itens.filter((i) => !i.ja && i.valor > 0 && !i.escolha && !i.sugestao);
    if (!sem.length) return;
    const { data } = await P.sb.from("proc_maquininha_vendas").select("id, recebimentos").eq("escritorio_id", P.estado.escritorio.id).neq("situacao", "ignorada").limit(5000);
    const recs = [];
    (data || []).forEach((v) => (v.recebimentos || []).forEach((r, idx) => { if (!r.depositado_em) recs.push({ venda_id: v.id, idx, data: r.data, valor: Number(r.valor) }); }));
    if (!recs.length) return;
    const achados = window.SKLMaquininhaLer.acharDepositos(sem.map((i) => ({ chave: i.chave, data: i.data, valor: i.valor })), recs);
    sem.forEach((i) => { const a = achados.get(i.chave); if (a) i.deposito = a; });
    marcarMaq(itens);
  }
  function marcarMaq(itens) {
    itens.forEach((i) => { if (i.deposito && !i.ja && !i.escolha) { i.escolha = "__maq"; i.motivo = `depósito da maquininha: ${i.deposito.length} recebimento(s) previsto(s) somam ${P.moeda(i.deposito.reduce((s, r) => s + Number(r.valor), 0))}`; } });
  }
  const rotuloRec = (r) => { const p = P.porId("projetos", r.projeto_id); const c = clienteDoRec(r);
    return `${P.moeda(r.valor)} · ${r.descricao || "Parcela"}${r.vencimento ? " · vence " + P.dataBR(r.vencimento) : ""} · ${c?.nome || p?.titulo || ""}`; };

  async function lerArquivo(f) {
    const texto = decodificar(await f.arrayBuffer());
    const itens = /<OFX>|<STMTTRN>/i.test(texto) ? lerOfx(texto) : lerCsv(texto);
    if (!itens.length) throw new Error("Não achei lançamentos nesse arquivo. Use o extrato em OFX ou CSV do internet banking.");
    const chaves = itens.map((i) => i.chave); const ja = new Set();
    for (let i = 0; i < chaves.length; i += 150) {
      const { data } = await P.sb.from("proc_extrato_lancamentos").select("chave").eq("escritorio_id", P.estado.escritorio.id).in("chave", chaves.slice(i, i + 150));
      for (const x of data || []) ja.add(x.chave);
    }
    for (const it of itens) it.ja = ja.has(it.chave);
    casar(itens);
    await acharDepositosMaq(itens);
    st = { arquivo: f.name, itens };
  }

  async function historico() {
    const { data } = await P.sb.from("proc_extrato_lancamentos").select("data, valor, descricao, acao, recebivel_id, created_at, arquivo")
      .eq("escritorio_id", P.estado.escritorio.id).order("created_at", { ascending: false }).limit(30);
    return data || [];
  }

  async function render(aba, el) {
    if (aba !== "extrato" || !el) return;
    const contas = (P.dados.contas || []).filter((c) => c.ativo !== false);
    if (!conta && contas.length) conta = contas[0].id;
    let corpo = "";
    if (st) {
      const creditos = st.itens.filter((i) => i.valor > 0);
      const abertos = (P.dados.recebiveis || []).filter((r) => r.situacao === "aberto").sort((a, b) => (a.vencimento || "").localeCompare(b.vencimento || ""));
      const marcados = creditos.filter((i) => !i.ja && i.escolha).length;
      corpo = `<div class="cartao"><h3>${esc(st.arquivo)} · ${creditos.length} entrada(s)</h3>
        <p class="ajuda">Confira cada linha. "Ignorar" guarda a linha como vista (não é de cliente) e ela não volta na próxima importação. Saídas (débitos) não aparecem.</p>
        <div class="tabela-rol"><table class="tabela ext-tabela"><thead><tr><th>Data</th><th>Valor</th><th>Histórico do banco</th><th>Dar baixa em</th></tr></thead><tbody>
        ${creditos.map((it, i) => `<tr class="${it.ja ? "feito" : ""}"><td>${esc(P.dataBR(it.data))}</td><td>${esc(P.moeda(it.valor))}</td><td>${esc(it.descricao)}</td>
          <td>${it.ja ? "Já lançado antes" : `<select data-ext="${i}"><option value="">— deixar para depois —</option><option value="__ignorar" ${it.escolha === "__ignorar" ? "selected" : ""}>Ignorar (não é de cliente)</option>${it.deposito ? `<option value="__maq" ${it.escolha === "__maq" ? "selected" : ""}>💳 Depósito da maquininha</option>` : ""}
            ${abertos.map((r) => `<option value="${r.id}" ${it.escolha === r.id ? "selected" : ""}>${esc(rotuloRec(r))}</option>`).join("")}</select>
            ${it.motivo ? `<div class="sub">${it.escolha && it.escolha !== "__ignorar" ? "✓ " : "⚠ "}${esc(it.motivo)}${!it.escolha && it.sugestao ? ` · sugestão: <button type="button" class="link-botao" data-usar="${i}">${esc(rotuloRec(it.sugestao))}</button>` : ""}</div>` : ""}`}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="acoes"><label>Conta que recebeu <select id="extConta">${contas.map((c) => `<option value="${c.id}" ${c.id === conta ? "selected" : ""}>${esc(c.nome)}</option>`).join("") || `<option value="">(sem conta cadastrada)</option>`}</select></label>
          <button type="button" class="botao-principal" id="extConfirmar" ${creditos.some((i) => !i.ja && i.escolha) ? "" : "disabled"}>Confirmar ${marcados} linha(s)</button>
          <button type="button" class="botao" id="extFechar">Fechar o extrato</button></div></div>`;
    }
    const hist = await historico();
    el.innerHTML = `<div class="cartao"><h3>🏦 Baixa pelo extrato do banco</h3>
        <p class="ajuda">Baixe o extrato no internet banking em <strong>OFX</strong> (Money/Quicken) ou <strong>CSV</strong> e escolha o arquivo aqui. A leitura é feita neste aparelho: o extrato não é enviado para lugar nenhum.</p>
        <div class="acoes"><label class="botao"><input type="file" id="extArquivo" accept=".ofx,.csv,.txt" hidden>📄 Escolher extrato</label></div></div>
      ${corpo}
      <div class="cartao"><h3>Últimas linhas lançadas</h3>${hist.length ? `<ul class="lista-itens">${hist.map((x) => `<li><div><div class="titulo">${esc(P.moeda(x.valor))} · ${esc(x.descricao || "")}</div>
        <div class="sub">${esc(P.dataBR(x.data))} · ${x.acao === "baixar" ? "baixa de " + esc(P.porId("recebiveis", x.recebivel_id)?.descricao || "parcela") : x.acao === "maquininha" ? "💳 depósito da maquininha" : "ignorada"} · ${esc(x.arquivo || "")}</div></div></li>`).join("")}</ul>` : P.vazio("Nada lançado pelo extrato ainda.")}</div>`;
    el.querySelector("#extArquivo").onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try { await lerArquivo(f); } catch (err) { P.toast(err.message || String(err)); }
      render(aba, el);
    };
    el.querySelectorAll("[data-ext]").forEach((s) => { s.onchange = () => { st.itens.filter((i) => i.valor > 0)[Number(s.dataset.ext)].escolha = s.value; render(aba, el); }; });
    el.querySelectorAll("[data-usar]").forEach((b) => { b.onclick = () => { const it = st.itens.filter((i) => i.valor > 0)[Number(b.dataset.usar)]; it.escolha = it.sugestao.id; render(aba, el); }; });
    const cs = el.querySelector("#extConta"); if (cs) cs.onchange = () => { conta = cs.value; };
    const fe = el.querySelector("#extFechar"); if (fe) fe.onclick = () => { st = null; render(aba, el); };
    const ok = el.querySelector("#extConfirmar");
    if (ok) ok.onclick = async () => {
      const todosEsc = st.itens.filter((i) => i.valor > 0 && !i.ja && i.escolha);
      const maq = todosEsc.filter((i) => i.escolha === "__maq"), escolhidos = todosEsc.filter((i) => i.escolha !== "__maq");
      const repetido = escolhidos.filter((i) => i.escolha !== "__ignorar").map((i) => i.escolha).find((id, k, a) => a.indexOf(id) !== k);
      if (repetido) { P.toast("A mesma parcela foi escolhida em duas linhas. Corrija antes de confirmar."); return; }
      ok.disabled = true; ok.textContent = "Lançando…";
      try {
        let maqFeitos = 0;
        if (maq.length) {
          const r = await P.sb.rpc("proc_maquininha_depositos", { p_escritorio: P.estado.escritorio.id, p_arquivo: st.arquivo,
            p_itens: maq.map((i) => ({ chave: i.chave, data: i.data, valor: i.valor, descricao: i.descricao, recebimentos: i.deposito.map((d) => ({ venda_id: d.venda_id, idx: d.idx })) })) });
          if (r.error) throw r.error;
          maqFeitos = r.data.feitos; maq.forEach((i) => { i.ja = true; });
        }
        const { data, error } = escolhidos.length ? await P.sb.rpc("proc_conciliar_extrato", { p_escritorio: P.estado.escritorio.id, p_conta: conta || null, p_arquivo: st.arquivo,
          p_itens: escolhidos.map((i) => ({ chave: i.chave, data: i.data, valor: i.valor, descricao: i.descricao,
            recebivel_id: i.escolha === "__ignorar" ? null : i.escolha, acao: i.escolha === "__ignorar" ? "ignorar" : "baixar" })) }) : { data: { feitos: 0, itens: [] }, error: null };
        if (error) throw error;
        const falhas = (data.itens || []).filter((x) => !x.ok);
        for (const x of data.itens || []) { const it = st.itens.find((i) => i.chave === x.chave); if (it && x.ok) it.ja = true; }
        await P.carregar([ "recebiveis" ]);
        casar(st.itens); marcarMaq(st.itens);
        P.toast(`${data.feitos} linha(s) lançada(s).${maqFeitos ? ` ${maqFeitos} depósito(s) da maquininha conferido(s).` : ""}${falhas.length ? ` ${falhas.length} não entraram: ${P.msgErro(falhas[0].erro)}` : ""}`, 6000);
      } catch (err) { P.toast(P.msgErro(err)); }
      render(aba, el);
    };
  }

  const antigoAbas = P.abasFinanceiro; const antigoRender = P.renderAbaFinanceiro;
  P.abasFinanceiro = () => [ ...(antigoAbas ? antigoAbas() : []), ...(P.funcao("extrato") && P.pode("gerir_financeiro") ? [ [ "extrato", "🏦 Extrato do banco" ] ] : []) ];
  P.renderAbaFinanceiro = (aba, el) => { if (aba === "extrato") return render(aba, el); if (antigoRender) return antigoRender(aba, el); };
})();
