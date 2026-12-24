// Portal do cliente (página pública, sem senha): o link pessoal portal.html#t=<token> mostra ao cliente onde está cada
// processo dele, o que falta ele enviar, protocolos, vencimento das licenças e (se o escritório ligar) as parcelas.
// Só leitura. O token fica depois do "#" (não vai para o servidor da página nem para o histórico de quem hospeda);
// no banco só existe o sha256 dele. Nome, logo e cores = marca do escritório (aplicada pela SKL na implantação).
(() => {
  "use strict";
  const CFG = window.SKL_PROC_CONFIG;
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dataBR = (iso) => { if (!iso) return ""; const [ a, m, d ] = String(iso).slice(0, 10).split("-"); return `${d}/${m}/${a}`; };
  const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const hoje = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Cuiaba" }); // dia da empresa (o mesmo do banco), não o do aparelho
  const diasAte = (iso) => Math.round((new Date(String(iso).slice(0, 10) + "T12:00:00") - new Date(hoje() + "T12:00:00")) / 86400000);
  const SIT_PROJ = { ativo: "Em andamento", pausado: "Pausado", concluido: "Concluído" };
  const SIT_SERV = { nao_iniciado: "Ainda não iniciado", em_andamento: "Em andamento", aguardando: "Aguardando", concluido: "Concluído" };
  const SIT_PROT = { em_analise: "Em análise", exigencia: "Em exigência", deferido: "Deferido", indeferido: "Indeferido", registrado: "Registrado" };
  const ORGAO = { cartorio: "Cartório", incra_sigef: "INCRA / SIGEF", intermat: "INTERMAT", prefeitura: "Prefeitura", ambiental: "Órgão ambiental", outro: "Órgão" };

  const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [ (n >> 16) & 255, (n >> 8) & 255, n & 255 ]; };
  const rgbHex = (r) => "#" + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const misturar = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); return rgbHex(x.map((v, i) => v + (y[i] - v) * t)); };
  function marca(e) {
    const c1 = /^#[0-9a-f]{6}$/i.test(e.cor_primaria || "") ? e.cor_primaria : "#1f4d2e";
    const c2 = /^#[0-9a-f]{6}$/i.test(e.cor_destaque || "") ? e.cor_destaque : "#d9a21b";
    const r = document.documentElement.style;
    r.setProperty("--cor", c1); r.setProperty("--cor-escura", misturar(c1, "#000000", .25)); r.setProperty("--cor-clara", misturar(c1, "#ffffff", .88));
    r.setProperty("--destaque", c2);
    document.querySelector('meta[name="theme-color"]').setAttribute("content", c1);
    if (e.logo) { $("logo").src = e.logo; document.querySelector('link[rel="icon"]').href = e.logo; }
    $("nomeEscritorio").textContent = e.nome || "Acompanhe seu processo";
    document.title = `${e.nome || "Processos"} · Acompanhe seu processo`;
  }

  function token() {
    const h = new URLSearchParams(location.hash.slice(1)).get("t") || new URLSearchParams(location.search).get("t") || "";
    return /^[0-9a-f]{48}$/.test(h) ? h : "";
  }
  function aviso(titulo, texto) { $("conteudo").innerHTML = `<section class="cartao aviso"><h2>${esc(titulo)}</h2><p>${esc(texto)}</p></section>`; }

  function etapas(lista) {
    if (!lista?.length) return "";
    const feitas = lista.filter((e) => e.situacao === "concluida").length;
    const pct = Math.round(100 * feitas / lista.length);
    return `<div class="progresso"><div class="barra"><span data-pct="${pct}"></span></div><small>${feitas} de ${lista.length} etapas concluídas</small></div>
      <details><summary>Ver as etapas</summary><ol class="etapas">${lista.map((e) => `<li class="${e.situacao}">${esc(e.nome)}${e.situacao === "concluida" && e.concluida_em ? ` <small>· ${esc(dataBR(e.concluida_em))}</small>` : e.situacao === "andamento" ? " <small>· em andamento</small>" : ""}</li>`).join("")}</ol></details>`;
  }
  function servico(s) {
    const docsFaltam = (s.documentos || []).filter((d) => d.situacao === "pendente");
    const venc = s.vence_em ? diasAte(s.vence_em) : null;
    return `<div class="servico">
      <div class="servico-cab"><strong>${esc(s.titulo)}</strong><span class="selo ${s.situacao}">${esc(SIT_SERV[s.situacao] || s.situacao)}</span></div>
      ${s.situacao === "concluido" ? `<p class="sub">Concluído${s.concluido_em ? " em " + esc(dataBR(s.concluido_em)) : ""}${s.documento_emitido ? ` · ${esc(s.documento_emitido)}` : ""}</p>`
        : s.previsao ? `<p class="sub">Previsão: ${esc(dataBR(s.previsao))}</p>` : ""}
      ${venc != null ? `<p class="${venc < 0 ? "alerta" : venc <= 90 ? "atencao" : "sub"}">${venc < 0 ? "Venceu em" : "Vale até"} ${esc(dataBR(s.vence_em))}${venc >= 0 && venc <= 90 ? ` · faltam ${venc} dias: fale com o escritório sobre a renovação` : ""}</p>` : ""}
      ${s.situacao !== "concluido" ? etapas(s.etapas) : ""}
      ${docsFaltam.length ? `<div class="faltam"><strong>📎 Documentos que faltam você enviar</strong><ul>${docsFaltam.map((d) => `<li>${esc(d.nome)}</li>`).join("")}</ul></div>` : ""}
      ${(s.documentos || []).some((d) => d.situacao === "recebido") ? `<details><summary>Documentos já recebidos (${s.documentos.filter((d) => d.situacao === "recebido").length})</summary><ul class="ok">${s.documentos.filter((d) => d.situacao === "recebido").map((d) => `<li>✓ ${esc(d.nome)}</li>`).join("")}</ul></details>` : ""}
      ${(s.protocolos || []).length ? `<div class="protocolos"><strong>Protocolos</strong><ul>${s.protocolos.map((p) => `<li>${esc(ORGAO[p.orgao] || p.orgao)}${p.numero ? " · nº " + esc(p.numero) : ""}${p.protocolado_em ? " · " + esc(dataBR(p.protocolado_em)) : ""} — <em>${esc(SIT_PROT[p.situacao] || p.situacao)}</em></li>`).join("")}</ul></div>` : ""}
    </div>`;
  }
  function processo(p, financeiro) {
    const parc = p.parcelas || [];
    const aberto = parc.filter((x) => x.situacao === "aberto");
    return `<section class="cartao processo">
      <div class="proc-cab"><div><h2>${esc(p.titulo)}</h2>${p.codigo ? `<small>Processo ${esc(p.codigo)}</small>` : ""}</div><span class="selo ${p.situacao}">${esc(SIT_PROJ[p.situacao] || p.situacao)}</span></div>
      ${(p.imoveis || []).length ? `<p class="sub">📍 ${p.imoveis.map(esc).join(" · ")}</p>` : ""}
      ${p.situacao === "concluido" ? `<p class="sub">Concluído${p.concluido_em ? " em " + esc(dataBR(p.concluido_em)) : ""}.</p>` : p.previsao ? `<p class="sub">Previsão de entrega: <strong>${esc(dataBR(p.previsao))}</strong></p>` : ""}
      ${(p.pendencias || []).length ? `<div class="faltam"><strong>⏳ Estamos esperando você</strong><ul>${p.pendencias.map((x) => `<li>${esc(x.descricao)}${x.prazo ? ` <small>· até ${esc(dataBR(x.prazo))}</small>` : ""}</li>`).join("")}</ul></div>` : ""}
      ${(p.servicos || []).map(servico).join("")}
      ${financeiro && parc.length ? `<details class="parcelas" ${aberto.some((x) => x.vencimento && x.vencimento < hoje()) ? "open" : ""}><summary>💰 Pagamentos (${parc.length - aberto.length} de ${parc.length} pagos)</summary>
        <table><tbody>${parc.map((x) => `<tr class="${x.situacao === "aberto" && x.vencimento && x.vencimento < hoje() ? "vencida" : ""}"><td>${esc(x.descricao || "Parcela")}</td><td>${esc(dataBR(x.vencimento))}</td><td>${esc(moeda(x.valor))}</td>
          <td>${x.situacao === "recebido" ? `✓ pago${x.recebido_em ? " " + esc(dataBR(x.recebido_em)) : ""}` : x.vencimento && x.vencimento < hoje() ? "em atraso" : "a pagar"}</td></tr>`).join("")}</tbody></table></details>` : ""}
    </section>`;
  }

  async function iniciar() {
    const t = token();
    if (!t) { aviso("Link incompleto", "Abra o link exatamente como o escritório enviou (ele termina com uma sequência de letras e números)."); return; }
    let d;
    try {
      const r = await fetch(`${CFG.supabase_url}/rest/v1/rpc/proc_portal_dados`, {
        method: "POST", headers: { "Content-Type": "application/json", apikey: CFG.supabase_anon_key, Authorization: `Bearer ${CFG.supabase_anon_key}` },
        body: JSON.stringify({ p_token: t }),
      });
      if (!r.ok) throw new Error(String(r.status));
      d = await r.json();
    } catch { aviso("Sem conexão", "Não consegui falar com o servidor. Confira a internet e abra o link de novo."); return; }
    if (d?.erro === "PORTAL_DESLIGADO") { aviso("Portal indisponível", "O acompanhamento pela internet está desligado neste escritório. Fale com ele pelo telefone ou WhatsApp."); return; }
    if (!d || d.erro) { aviso("Link não vale mais", "Este link foi trocado ou cancelado pelo escritório. Peça um link novo."); return; }
    const E = d.escritorio || {};
    marca(E);
    const pal = String(d.pessoa?.nome || "").trim().split(/\s+/);
    const trat = /^(seu|sr\.?|sra\.?|dona|dr\.?|dra\.?)$/i.test(pal[0] || "");
    $("saudacao").textContent = pal[0] ? `Olá, ${pal.slice(0, trat ? 2 : 1).join(" ")}` : "";
    const ativos = (d.processos || []).filter((p) => p.situacao !== "concluido");
    const concl = (d.processos || []).filter((p) => p.situacao === "concluido");
    $("conteudo").innerHTML = (d.processos || []).length
      ? `${ativos.map((p) => processo(p, d.financeiro)).join("")}
         ${concl.length ? `<details class="cartao concluidos"><summary>Processos concluídos (${concl.length})</summary>${concl.map((p) => processo(p, d.financeiro)).join("")}</details>` : ""}`
      : `<section class="cartao"><p>Nenhum processo em seu nome por enquanto.</p></section>`;
    document.querySelectorAll("[data-pct]").forEach((s) => { s.style.width = s.dataset.pct + "%"; });
    const contato = [ E.telefone, E.email ].filter(Boolean);
    $("rodape").innerHTML = `<p><strong>${esc(E.nome || "")}</strong>${E.cidade ? ` · ${esc(E.cidade)}${E.uf ? "/" + esc(E.uf) : ""}` : ""}</p>
      ${contato.length ? `<p>Dúvidas: ${contato.map(esc).join(" · ")}</p>` : ""}
      <p class="mini">Atualizado agora · ${esc(dataBR(hoje()))}. Esta página é pessoal: não repasse o link.</p>`;
  }
  window.addEventListener("hashchange", iniciar);
  iniciar();
})();
