// Visual novo no sistema: ícones do menu (que é remontado a cada empresa) e a escolha Dia/Noite em Configurações.
(() => {
  if (!window.SKLTema || !window.SKLIcones) return;
  const M = { hoje: "sol", processos: "pasta", imoveis: "mapa", pessoas: "pessoas", agenda: "calendario", financeiro: "dinheiro", tutoriais: "livro", config: "ajustes", eventos: "novo", orcamentos: "doc", catalogo: "etiqueta", mapa: "local", indicadores: "grafico", equipamentos: "ajustes", pecas3d: "cubo", producao3d: "camadas", filamentos: "alvo", impressoras3d: "impressora", alunos: "pessoas", aulas: "calendario", treinos: "prancheta", modalidades: "trofeu", aparelhos: "ajustes", planos: "cartao", loja: "cesta" };
  const menu = document.getElementById("menu");
  const por = () => menu.querySelectorAll("button[data-pagina]").forEach((b) => { if (!b.querySelector(".ico-c")) b.prepend(window.SKLIcones.icone(M[b.dataset.pagina] || "doc", "")); });
  por(); new MutationObserver(por).observe(menu, { childList: true });
  // Configurações: escolha da aparência, no alto da aba que mostra "Sobre"
  const paginas = document.getElementById("paginas");
  const cartao = () => {
    const pg = document.getElementById("page-config"); if (!pg || pg.hidden || pg.querySelector(".tema-cartao")) return;
    const sobre = [...pg.querySelectorAll(".cartao > h3")].find((h) => h.textContent.trim() === "Sobre"); if (!sobre) return;
    const c = document.createElement("div"); c.className = "cartao tema-cartao";
    c.innerHTML = '<h3>Aparência: Dia ou Noite</h3><p class="ajuda">Vale só para este aparelho. Documentos e impressões saem sempre claros.</p>' + window.SKLTema.painel();
    c.addEventListener("click", (e) => { const b = e.target.closest("[data-tema-op]"); if (b) window.SKLTema.definir(b.dataset.temaOp); });
    sobre.parentElement.parentElement.prepend(c); window.SKLTema.aplicar();
  };
  new MutationObserver(cartao).observe(paginas, { childList: true, subtree: true });
})();
