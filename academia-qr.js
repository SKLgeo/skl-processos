// SKL Processos e Gestão — ramo Academia: QR-Codes dos aparelhos.
// Cada aparelho tem um código aleatório (qr_codigo). A etiqueta impressa leva o QR para <link>/aparelho.html?c=<código>,
// uma página pública (sem login, sem dado de aluno) com as dicas de uso que a academia cadastrou.
// "Novo código" invalida a etiqueta antiga (ex.: etiqueta arrancada ou fotografada fora da academia).
(() => {
  "use strict";
  const P = window.SKLProc; if (!P) return;
  const { esc } = P;
  const D = (n) => P.dados[n] || [];
  const podeEditar = () => P.pode("editar_processos");
  const linkBase = () => P.LINK || location.origin + location.pathname.replace(/[^/]*$/, "");
  const urlDe = (x) => `${linkBase()}aparelho.html?c=${x.qr_codigo}`;
  const CAT = { musculacao: "Musculação", cardio: "Cardio", aulas: "Aulas", funcional: "Funcional", outro: "Outro" };
  const selecionados = new Set(); let tamanho = "media";

  function qrSvg(texto) {
    if (typeof window.qrcode !== "function") return `<div class="ac-sub">QR indisponível</div>`;
    const q = window.qrcode(0, "M"); q.addData(texto); q.make();
    return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: "QR-Code" });
  }
  const contaDicas = (d) => { d = d || {}; return [ "musculos", "respiracao", "serie", "video" ].filter((k) => d[k]).length
    + [ "ajustes", "passos", "erros", "seguranca" ].reduce((s, k) => s + (Array.isArray(d[k]) ? d[k].length : 0), 0); };

  function render(el, abasAp, voltar) {
    if (!P.funcao("acad_qr_aparelhos")) {
      el.innerHTML = `<div class="ac ac-pagina">${abasAp}<div class="ac-vazio">Os QR-Codes dos aparelhos estão desligados. Ligue em Configurações → Funções → “QR-Code nos aparelhos”.</div></div>`;
      return;
    }
    const ap = D("acad_aparelhos").slice().sort((a, b) => (contaDicas(b.dicas) > 0) - (contaDicas(a.dicas) > 0) || a.nome.localeCompare(b.nome, "pt-BR"));
    for (const id of [ ...selecionados ]) if (!ap.some((x) => x.id === id)) selecionados.delete(id);
    const comDicas = ap.filter((x) => contaDicas(x.dicas) > 0).length;
    el.innerHTML = `<div class="ac ac-pagina">${abasAp}
      <div class="ac-cartao ac-qr-intro"><div class="ac-qr-intro-ic">📱</div><div><h3>Etiqueta com QR-Code em cada aparelho</h3>
        <p class="ac-sub">O aluno aponta a câmera do celular para a etiqueta e abre uma página com <b>como usar o aparelho</b>: músculos trabalhados, regulagem, passo a passo, erros comuns, segurança e vídeo. Não precisa de login nem de aplicativo, e a página não mostra nada do aluno.</p>
        <p class="ac-sub">1) Escreva as dicas (botão ✏️). 2) Marque os aparelhos. 3) Imprima as etiquetas em papel adesivo e cole num lugar visível.</p></div></div>
      <div class="ac-barra"><span class="ac-sub">${comDicas} de ${ap.length} aparelhos com dicas · ${selecionados.size} marcado(s)</span><span class="espaco"></span>
        <button type="button" class="link-botao" data-q="marcarDicas">marcar os com dicas</button><button type="button" class="link-botao" data-q="desmarcar">desmarcar</button>
        <select id="acQrTam"><option value="media" ${tamanho === "media" ? "selected" : ""}>Etiqueta média (6 por folha A4)</option><option value="grande" ${tamanho === "grande" ? "selected" : ""}>Etiqueta grande (2 por folha A4)</option></select>
        <button type="button" class="botao-principal" data-q="imprimir" ${selecionados.size ? "" : "disabled"}>🖨️ Imprimir etiquetas (${selecionados.size})</button></div>
      ${ap.length ? `<div class="ac-qr-grade">${ap.map((x) => { const n = contaDicas(x.dicas);
        return `<article class="ac-qr-card ${selecionados.has(x.id) ? "marcado" : ""} ${x.qr_ativo === false ? "desligado" : ""}">
          <label class="ac-qr-marca"><input type="checkbox" data-sel="${x.id}" ${selecionados.has(x.id) ? "checked" : ""} ${x.qr_ativo === false ? "disabled" : ""}> imprimir</label>
          <div class="ac-qr-img">${x.qr_ativo === false ? `<div class="ac-qr-off">QR desligado</div>` : qrSvg(urlDe(x))}</div>
          <strong>${esc(x.nome)}</strong><small class="ac-sub">${esc([ CAT[x.categoria], x.sala ].filter(Boolean).join(" · "))}</small>
          <div class="ac-chips">${n ? `<span class="ac-chip verde">✓ ${n} dica${n > 1 ? "s" : ""}</span>` : `<span class="ac-chip ambar">sem dicas</span>`}<span class="ac-chip" title="Código da etiqueta">#${esc(String(x.qr_codigo || "").slice(0, 6))}</span></div>
          <div class="mini-acoes">${podeEditar() ? `<button type="button" class="botao pequeno" data-q="dicas" data-id="${x.id}">✏️ Dicas</button>` : ""}
            <a class="botao pequeno" href="${esc(urlDe(x))}" target="_blank" rel="noopener">👁️ Ver como o aluno vê</a>
            ${podeEditar() ? `<button type="button" class="link-botao" data-q="mais" data-id="${x.id}">mais…</button>` : ""}</div></article>`; }).join("")}</div>`
        : `<p class="ac-vazio">Nenhum aparelho cadastrado. Cadastre na aba “Aparelhos e manutenção”.</p>`}</div>`;
    el.querySelector("#acQrTam")?.addEventListener("change", (e) => { tamanho = e.target.value; });
    el.onchange = (e) => { const c = e.target.closest("[data-sel]"); if (!c) return; if (c.checked) selecionados.add(c.dataset.sel); else selecionados.delete(c.dataset.sel); render(el, abasAp, voltar); };
    el.onclick = async (e) => {
      const ab = e.target.closest("[data-apaba]"); if (ab) { if (ab.dataset.apaba === "lista" && voltar) voltar(); return; }
      const b = e.target.closest("[data-q]"); if (!b) return;
      const op = b.dataset.q; const x = b.dataset.id && P.porId("acad_aparelhos", b.dataset.id);
      if (op === "marcarDicas") { ap.filter((a) => contaDicas(a.dicas) > 0 && a.qr_ativo !== false).forEach((a) => selecionados.add(a.id)); return render(el, abasAp, voltar); }
      if (op === "desmarcar") { selecionados.clear(); return render(el, abasAp, voltar); }
      if (op === "imprimir") return imprimir(ap.filter((a) => selecionados.has(a.id)));
      if (op === "dicas") return editarDicas(x);
      if (op === "mais") return opcoes(x);
    };
  }

  async function opcoes(x) {
    await P.form({ titulo: "QR-Code do aparelho", subtitulo: x.nome, campos: [
      { id: "qr_ativo", rotulo: "Etiqueta", tipo: "checkbox", texto: "QR-Code ligado (desligado = a etiqueta mostra “não vale mais”)" },
      { id: "novo", rotulo: "Trocar o código", tipo: "checkbox", texto: "Gerar um código novo: a etiqueta colada hoje deixa de funcionar e é preciso imprimir outra" } ],
    valores: { qr_ativo: x.qr_ativo !== false, novo: false },
    aoSalvar: (v) => {
      const dados = { id: x.id, version: x.version, qr_ativo: !!v.qr_ativo };
      if (v.novo) { const b = new Uint8Array(8); crypto.getRandomValues(b); dados.qr_codigo = [ ...b ].map((n) => n.toString(16).padStart(2, "0")).join(""); }
      return P.salvar("acad_aparelhos", dados);
    } });
    P.redesenhar();
  }

  const linhas = (t) => String(t || "").split("\n").map((s) => s.trim()).filter(Boolean);
  async function editarDicas(x) {
    if (!x) return;
    const d = x.dicas || {};
    await P.form({ titulo: "Dicas de uso", subtitulo: `${x.nome} · aparece para o aluno ao escanear o QR-Code (uma linha = um item)`, campos: [
      { id: "musculos", rotulo: "Músculos trabalhados", placeholder: "Quadríceps, glúteos e posteriores de coxa", largura: "inteira" },
      { id: "ajustes", rotulo: "Antes de começar: regulagem", tipo: "textarea", linhas: 3, placeholder: "Encosto inclinado de forma que a lombar fique apoiada\nPés na largura do quadril" },
      { id: "passos", rotulo: "Passo a passo", tipo: "textarea", linhas: 5, placeholder: "Destrave a plataforma\nDesça até os joelhos formarem 90°\nEmpurre sem travar os joelhos" },
      { id: "erros", rotulo: "Erros comuns", tipo: "textarea", linhas: 3 },
      { id: "seguranca", rotulo: "Segurança", tipo: "textarea", linhas: 3 },
      { id: "respiracao", rotulo: "Respiração", placeholder: "Solte o ar ao empurrar e puxe ao descer", largura: "inteira" },
      { id: "serie", rotulo: "Sugestão para iniciantes", placeholder: "3 séries de 12 a 15 repetições, carga leve, 60 s de descanso", largura: "inteira" },
      { id: "video", rotulo: "Vídeo no YouTube (opcional)", placeholder: "https://www.youtube.com/watch?v=…", largura: "inteira", ajuda: "O aluno vê a capa e abre o vídeo. Use um vídeo da própria academia ou com permissão." } ],
    valores: { ...d, ajustes: (d.ajustes || []).join("\n"), passos: (d.passos || []).join("\n"), erros: (d.erros || []).join("\n"), seguranca: (d.seguranca || []).join("\n") },
    aoSalvar: (v) => {
      if (v.video && !/(youtube\.com\/(watch\?v=|shorts\/|embed\/)|youtu\.be\/)[\w-]{11}/.test(v.video)) throw new Error("Por enquanto só link do YouTube.");
      const dicas = {};
      for (const k of [ "musculos", "respiracao", "serie", "video" ]) if (v[k]) dicas[k] = v[k];
      for (const k of [ "ajustes", "passos", "erros", "seguranca" ]) { const l = linhas(v[k]); if (l.length) dicas[k] = l; }
      return P.salvar("acad_aparelhos", { id: x.id, version: x.version, dicas });
    } });
    P.redesenhar();
  }

  function imprimir(lista) {
    if (!lista.length) return;
    const nomeAcad = P.marcaAtual?.nome || P.estado.escritorio?.nome || "";
    const logo = P.marcaAtual?.logo;
    P.imprimir(`<div class="acq acq-${tamanho}">${lista.map((x) => `<div class="acq-etq">
      <div class="acq-topo">${logo ? `<img src="${esc(logo)}" alt="">` : ""}<span>${esc(nomeAcad)}</span></div>
      <div class="acq-nome">${esc(x.nome)}</div>
      <div class="acq-qr">${qrSvg(urlDe(x))}</div>
      <div class="acq-cta">📱 Aponte a câmera do celular</div>
      <div class="acq-sub">Veja como usar este aparelho: regulagem, passo a passo e cuidados</div>
      <div class="acq-cod">#${esc(String(x.qr_codigo).slice(0, 6))}</div></div>`).join("")}</div>`);
  }

  window.SKLAcadQR = { render, editarDicas, qrSvg };
})();
