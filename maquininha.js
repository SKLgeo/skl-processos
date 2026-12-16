// SKL Processos — Financeiro → "💳 Maquininha": lê o relatório de vendas da maquininha (CSV ou Excel) exportado do portal
// (Sipag, Stone, Cielo, Rede, Getnet, PagBank, Mercado Pago, InfinitePay, SumUp...), dá baixa nas parcelas pagas no cartão,
// guarda bandeira, parcelas, NSU, taxa, líquido e a previsão dos depósitos. O extrato do banco reconhece o depósito depois.
// Leitura e casamento em maquininha-ler.js (o mesmo arquivo da Gestão imobiliária). Nada é baixado sem a pessoa confirmar.
(() => {
  "use strict";
  const P = window.SKLProc; const { esc } = P;
  let st = null; // { arquivo, ignoradas, itens:[{v, opcoes, situacao, valor}] }
  let conta = "";
  const AVULSA = "__avulsa", IGNORAR = "__ignorar";
  const MOD = { credito: "Crédito", debito: "Débito", voucher: "Voucher", pix: "PIX" };
  const clienteDoRec = (r) => P.clienteDe(P.porId("projetos", r.projeto_id));
  const rotuloRec = (r) => { const p = P.porId("projetos", r.projeto_id); const c = clienteDoRec(r);
    return `${P.moeda(r.valor)} · ${r.descricao || "Parcela"}${r.vencimento ? " · vence " + P.dataBR(r.vencimento) : ""} · ${c?.nome || p?.titulo || ""}`; };
  const descVenda = (v) => [ v.bandeira, (MOD[v.modalidade] || "") + (v.parcelas > 1 ? ` ${v.parcelas}x` : ""), v.nsu ? "NSU " + v.nsu : "", v.autorizacao ? "Aut. " + v.autorizacao : "", v.maquininha ].filter(Boolean).join(" · ");
  const liquido = (v) => (v.valor_liquido != null ? v.valor_liquido : v.valor_bruto - (v.taxa || 0));

  async function lerArquivo(f) {
    const r = await window.SKLMaquininhaLer.lerArquivo(f);
    if (r.erro) throw new Error(r.erro);
    if (!r.vendas.length) throw new Error("Não encontrei vendas neste arquivo.");
    const ja = new Set(); const chaves = r.vendas.map((v) => v.chave);
    for (let i = 0; i < chaves.length; i += 150) {
      const { data } = await P.sb.from("proc_maquininha_vendas").select("chave").eq("escritorio_id", P.estado.escritorio.id).in("chave", chaves.slice(i, i + 150));
      for (const x of data || []) ja.add(x.chave);
    }
    st = { arquivo: f.name, ignoradas: r.ignoradas, vendas: r.vendas, usados: ja };
    casar();
  }
  function casar() {
    const abertos = (P.dados.recebiveis || []).filter((r) => r.situacao === "aberto").map((r) => ({ id: r.id, vencimento: r.vencimento, valores: [ { valor: Number(r.valor) } ], rec: r }));
    const itens = window.SKLMaquininhaLer.casar(st.vendas, abertos, st.usados);
    itens.forEach((it) => { it.valor = it.escolha ? it.escolha.item.id : (it.situacao === "sem" ? AVULSA : ""); });
    st.itens = itens;
  }

  async function painel() {
    const { data } = await P.sb.from("proc_maquininha_vendas").select("*").eq("escritorio_id", P.estado.escritorio.id).order("data", { ascending: false }).limit(400);
    return data || [];
  }

  async function render(aba, el) {
    if (aba !== "maquininha" || !el) return;
    const contas = (P.dados.contas || []).filter((c) => c.ativo !== false);
    if (!conta && contas.length) conta = contas[0].id;
    let corpo = "";
    if (st) {
      const it = st.itens; const n = (s) => it.filter((x) => x.situacao === s).length;
      const abertos = (P.dados.recebiveis || []).filter((r) => r.situacao === "aberto").sort((a, b) => (a.vencimento || "").localeCompare(b.vencimento || ""));
      const novos = it.filter((x) => x.situacao !== "usado");
      const soma = (f) => novos.reduce((s, x) => s + Number(f(x.v) || 0), 0);
      const marcados = novos.filter((x) => x.valor);
      corpo = `<div class="cartao"><h3>${esc(st.arquivo)} · ${it.length} venda(s)</h3>
        <p class="ajuda">✔ ${n("encontrada")} encontradas · ? ${n("escolher")} para escolher · ${n("sem")} sem parcela${n("usado") ? ` · ${n("usado")} já importadas` : ""}${st.ignoradas?.canceladas ? ` · ${st.ignoradas.canceladas} cancelada(s) ignorada(s)` : ""}.
          Venda "guardada sem parcela" não dá baixa em nada: serve só para conferir o depósito no extrato.</p>
        <div class="numeros"><div class="numero"><span>Vendido</span><strong>${esc(P.moeda(soma((v) => v.valor_bruto)))}</strong></div>
          <div class="numero"><span>Taxas da maquininha</span><strong>${esc(P.moeda(soma((v) => v.taxa)))}</strong></div>
          <div class="numero"><span>Líquido a receber</span><strong>${esc(P.moeda(soma(liquido)))}</strong></div></div>
        <div class="tabela-rol"><table class="tabela ext-tabela"><thead><tr><th>Data</th><th>Valor</th><th>Venda</th><th>Dar baixa em</th></tr></thead><tbody>
        ${it.map((x, i) => { const v = x.v; const prev = (v.recebimentos || []).map((r) => `${P.dataBR(r.data)} ${P.moeda(r.valor)}`);
          return `<tr class="${x.situacao === "usado" ? "feito" : ""}"><td>${esc(P.dataBR(v.data))}${v.hora ? `<br><small>${esc(v.hora)}</small>` : ""}</td><td>${esc(P.moeda(v.valor_bruto))}</td>
          <td>${esc(descVenda(v) || "Venda no cartão")}<div class="sub">${v.taxa != null ? `taxa ${esc(P.moeda(v.taxa))} · ` : ""}líquido ${esc(P.moeda(liquido(v)))}${prev.length ? ` · depósito ${esc(prev.length > 3 ? prev.slice(0, 2).join(", ") + ` e mais ${prev.length - 2}` : prev.join(", "))}` : ""}</div></td>
          <td>${x.situacao === "usado" ? "Já importada" : `<select data-maq="${i}"><option value="">— deixar para depois —</option>
            ${x.opcoes.length ? `<optgroup label="Mesmo valor">${x.opcoes.map((o) => `<option value="${o.item.id}" ${x.valor === o.item.id ? "selected" : ""}>${esc(rotuloRec(o.item.rec))}</option>`).join("")}</optgroup>` : ""}
            <optgroup label="Outras parcelas em aberto">${abertos.filter((r) => !x.opcoes.some((o) => o.item.id === r.id)).map((r) => `<option value="${r.id}" ${x.valor === r.id ? "selected" : ""}>${esc(rotuloRec(r))}</option>`).join("")}</optgroup>
            <option value="${AVULSA}" ${x.valor === AVULSA ? "selected" : ""}>Guardar sem parcela (só para conferir o depósito)</option>
            <option value="${IGNORAR}" ${x.valor === IGNORAR ? "selected" : ""}>Ignorar esta venda</option></select>
            <div class="sub">${x.situacao === "encontrada" ? "✓ valor único em aberto perto da data" : x.situacao === "escolher" ? `⚠ ${x.opcoes.length} parcela(s) com esse valor: confira` : ""}</div>`}</td></tr>`; }).join("")}
        </tbody></table></div>
        <div class="acoes"><label>Conta que recebe os depósitos <select id="maqConta">${contas.map((c) => `<option value="${c.id}" ${c.id === conta ? "selected" : ""}>${esc(c.nome)}</option>`).join("") || `<option value="">(sem conta cadastrada)</option>`}</select></label>
          <button type="button" class="botao-principal" id="maqConfirmar" ${marcados.length ? "" : "disabled"}>Confirmar ${marcados.length} venda(s)</button>
          <button type="button" class="botao" id="maqFechar">Fechar o relatório</button></div></div>`;
    }
    const vendas = await painel();
    const hoje = P.hojeISO(); const porDia = new Map();
    vendas.filter((v) => v.situacao !== "ignorada").forEach((v) => (v.recebimentos || []).forEach((r) => {
      if (r.depositado_em) return; const d = porDia.get(r.data) || { valor: 0, n: 0 }; d.valor += Number(r.valor); d.n++; porDia.set(r.data, d);
    }));
    const dias = [ ...porDia.entries() ].sort((a, b) => a[0].localeCompare(b[0]));
    el.innerHTML = `<div class="cartao"><h3>💳 Relatório da maquininha</h3>
        <p class="ajuda">No portal ou app da sua maquininha (Sipag, Stone, Cielo, Rede, Getnet, PagBank, Mercado Pago, InfinitePay, SumUp…) baixe o <strong>relatório de vendas</strong> em <strong>CSV</strong> ou <strong>Excel</strong> e escolha o arquivo aqui.
          O sistema reconhece as colunas pelo nome (data, valor, taxa, líquido, bandeira, parcelas, NSU, previsão). A leitura é feita neste aparelho.</p>
        <div class="acoes"><label class="botao"><input type="file" id="maqArquivo" accept=".csv,.txt,.xlsx,.xls" hidden>📄 Escolher relatório</label></div></div>
      ${corpo}
      <div class="cartao"><h3>Depósitos previstos da maquininha</h3>${dias.length ? `<p class="ajuda">Quando o depósito cair, importe o extrato na aba "Extrato do banco": o sistema reconhece a soma e marca como depositado.</p>
        <ul class="lista-itens">${dias.slice(0, 60).map(([ d, x ]) => `<li><div><div class="titulo">${esc(P.moeda(x.valor))} · ${esc(P.dataBR(d))}</div><div class="sub">${x.n} recebimento(s)${d < hoje ? " · ainda não conferido no extrato" : ""}</div></div><div class="quando ${d < hoje ? "atrasado" : ""}">${esc(P.quando(d).txt)}</div></li>`).join("")}</ul>` : P.vazio("Nenhum depósito previsto em aberto.")}</div>
      <div class="cartao"><h3>Vendas já importadas</h3>${vendas.length ? `<ul class="lista-itens">${vendas.slice(0, 40).map((v) => `<li><div><div class="titulo">${esc(P.moeda(v.valor_bruto))} · ${esc(descVenda(v) || "Venda no cartão")}</div>
        <div class="sub">${esc(P.dataBR(v.data))} · ${v.situacao === "baixada" ? "baixa de " + esc(P.porId("recebiveis", v.recebivel_id)?.descricao || "parcela") : v.situacao === "avulsa" ? "guardada sem parcela" : "ignorada"}${v.taxa != null ? " · taxa " + esc(P.moeda(v.taxa)) : ""} · ${esc(v.arquivo || "")}</div></div>
        ${v.situacao !== "baixada" ? `<button type="button" class="link-botao" data-maqdesf="${v.id}">desfazer</button>` : ""}</li>`).join("")}</ul>` : P.vazio("Nenhum relatório importado ainda.")}</div>`;
    el.querySelector("#maqArquivo").onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try { await lerArquivo(f); } catch (err) { P.toast(err.message || String(err)); }
      render(aba, el);
    };
    el.querySelectorAll("[data-maq]").forEach((s) => { s.onchange = () => {
      const x = st.itens[Number(s.dataset.maq)];
      if (s.value && s.value !== AVULSA && s.value !== IGNORAR) st.itens.forEach((y) => { if (y !== x && y.valor === s.value) y.valor = ""; });
      x.valor = s.value; render(aba, el);
    }; });
    el.querySelectorAll("[data-maqdesf]").forEach((b) => { b.onclick = async () => {
      try { const { error } = await P.sb.rpc("proc_maquininha_desfazer", { p_id: b.dataset.maqdesf }); if (error) throw error; P.toast("Pronto: a venda volta a aparecer na próxima importação."); }
      catch (err) { P.toast(P.msgErro(err)); }
      if (st) { st.usados.delete((vendas.find((v) => v.id === b.dataset.maqdesf) || {}).chave); casar(); }
      render(aba, el);
    }; });
    const cs = el.querySelector("#maqConta"); if (cs) cs.onchange = () => { conta = cs.value; };
    const fe = el.querySelector("#maqFechar"); if (fe) fe.onclick = () => { st = null; render(aba, el); };
    const ok = el.querySelector("#maqConfirmar");
    if (ok) ok.onclick = async () => {
      const escolhidos = st.itens.filter((x) => x.situacao !== "usado" && x.valor);
      ok.disabled = true; ok.textContent = "Lançando…";
      try {
        const itens = escolhidos.map((x) => { const v = x.v;
          return { chave: v.chave, data: v.data, hora: v.hora, valor_bruto: v.valor_bruto, taxa: v.taxa, valor_liquido: v.valor_liquido, bandeira: v.bandeira,
            modalidade: v.modalidade, parcelas: v.parcelas, nsu: v.nsu, autorizacao: v.autorizacao, maquininha: v.maquininha,
            previsao: v.previsao || (v.recebimentos[0] || {}).data, recebimentos: v.recebimentos,
            acao: x.valor === AVULSA ? "avulsa" : x.valor === IGNORAR ? "ignorar" : "baixar", recebivel_id: x.valor === AVULSA || x.valor === IGNORAR ? null : x.valor }; });
        let feitos = 0; const falhas = [];
        for (let i = 0; i < itens.length; i += 500) {
          const { data, error } = await P.sb.rpc("proc_maquininha_importar", { p_escritorio: P.estado.escritorio.id, p_conta: conta || null, p_arquivo: st.arquivo, p_itens: itens.slice(i, i + 500) });
          if (error) throw error;
          feitos += data.feitos;
          for (const x of data.itens || []) { if (x.ok) st.usados.add(x.chave); else falhas.push(x); }
        }
        await P.carregar([ "recebiveis" ]);
        casar();
        P.toast(`${feitos} venda(s) lançada(s).${falhas.length ? ` ${falhas.length} não entraram: ${P.msgErro(falhas[0].erro)}` : ""}`, 6000);
      } catch (err) { P.toast(P.msgErro(err)); }
      render(aba, el);
    };
  }

  const antigoAbas = P.abasFinanceiro; const antigoRender = P.renderAbaFinanceiro;
  P.abasFinanceiro = () => [ ...(antigoAbas ? antigoAbas() : []), ...(P.funcao("maquininha") && P.pode("gerir_financeiro") ? [ [ "maquininha", "💳 Maquininha" ] ] : []) ];
  P.renderAbaFinanceiro = (aba, el) => { if (aba === "maquininha") return render(aba, el); if (antigoRender) return antigoRender(aba, el); };
})();
