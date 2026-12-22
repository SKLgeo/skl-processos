// Orçamentos: envio do link de aprovação e situação da resposta do cliente (página pública orcamento.html).
(() => {
  "use strict";
  const P = window.SKLProc; if (!P) return; const { esc } = P; let hashes = {}, chave = "";
  const base = () => (P.LINK && !/^https?:\/\/(localhost|127\.)/.test(location.href) ? P.LINK : location.href.split(/[?#]/)[0].replace(/[^/]*$/, "")).replace(/\/?$/, "/");
  const ligado = () => P.funcao("orcamento_link"); const doOrc = (id) => (P.dados.orcamento_links || []).filter((l) => l.orcamento_id === id);
  const ultima = (id) => doOrc(id).filter((l) => l.resposta).sort((a, b) => String(b.respondido_em).localeCompare(String(a.respondido_em)))[0];
  // confere se o que o cliente aprovou ainda é o que está no orçamento
  async function conferir() { const k = JSON.stringify([ P.estado.escritorio.id, (P.dados.orcamento_links || []).map((l) => l.respondido_em), (P.dados.orcamentos || []).map((o) => o.version) ]); if (k === chave || !(P.dados.orcamento_links || []).some((l) => l.resposta)) return; chave = k; const { data } = await P.sb.rpc("proc_orcamento_hashes", { p_escritorio: P.estado.escritorio.id }); hashes = data || {}; if (P.estado.pagina === "orcamentos" && !document.querySelector("dialog[open]")) P.redesenhar(); }
  P.OrcLink = {
    ligado, conferir,
    async gerar(o) { const { data, error } = await P.sb.rpc("proc_orcamento_link_gerar", { p_orcamento: o.id }); if (error) throw error; return `${base()}orcamento.html#t=${data.token}`; },
    selo(o) {
      const l = ultima(o.id), v = doOrc(o.id).filter((x) => x.visto_em).sort((a, b) => String(b.ultimo_acesso_em).localeCompare(String(a.ultimo_acesso_em)))[0]; if (!l) return v ? `<div class="sub">👁 cliente abriu em ${esc(P.dataHoraBR(v.ultimo_acesso_em))}</div>` : doOrc(o.id).length && o.situacao === "enviado" ? `<div class="sub">🔗 link enviado, ainda não aberto</div>` : "";
      const t = { aprovado: "✅ Aprovado pelo cliente", ajuste: "✏️ Cliente pediu ajuste", recusado: "✗ Recusado pelo cliente" }[l.resposta]; const mudou = o.situacao !== "aceito" && hashes[o.id] && hashes[o.id] !== l.conteudo_hash;
      return `<div class="orc-resp ${l.resposta}"><strong>${t}</strong> · ${esc(l.respondente_nome)}, ${esc(P.dataHoraBR(l.respondido_em))}${l.mensagem ? `<br>“${esc(l.mensagem)}”` : ""}${mudou ? `<br><em>${l.resposta === "aprovado" ? "⚠️ O orçamento mudou depois da aprovação: mande o link de novo." : "Orçamento já alterado depois dessa resposta."}</em>` : ""}</div>`;
    },
    async cancelar(o) { const { data, error } = await P.sb.rpc("proc_orcamento_link_cancelar", { p_orcamento: o.id }); if (error) throw error; await P.carregar([ "orcamento_links" ]); P.toast(data ? "Links cancelados. O cliente não abre mais." : "Este orçamento não tem link ativo."); },
  };
})();
