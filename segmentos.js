// SKL Gestão — um código só para vários segmentos. O segmento de cada escritório/empresa fica em
// proc_escritorios.config.segmento (gravado pela SKL): agrimensura (padrão) | calhas | planejados | eventos | refrigeracao | academia.
// O segmento muda: palavras da tela ("processo" → "pedido"/"evento"), tipos de serviço, tipos da agenda e das pendências,
// menus e abas que não fazem sentido no ramo, e liga o catálogo de preços com orçamento calculado.
// Link de demonstração (config.js com `vitrine`): a escolha mostra um cartão por sistema.
(() => {
  "use strict";
  const P = window.SKLProc; const { esc } = P;
  const CFG = window.SKL_PROC_CONFIG || {};

  const SEG = {
    agrimensura: {
      titulo: "Agrimensura e meio ambiente", icone: "🗺️", sub: "Gestão de processos",
      desc: "Georreferenciamento, regularização, CAR, licenças e outorgas: etapas, protocolos e exigências.",
    },
    calhas: {
      titulo: "Empresas de calhas", icone: "🏠", sub: "Gestão de calhas e coberturas",
      desc: "Visita, medição, orçamento calculado por metro, fabricação, instalação e garantia.",
      processo: [ "pedido", "pedidos" ], calculo: true,
      exemplo: "Ex.: Calhas e rufos — Residência Jardim Atlântico",
      tipos: { calha: "Calhas", rufo: "Rufos e pingadeiras", condutor: "Condutores", manutencao: "Limpeza e manutenção", outro: "Outro" },
    },
    planejados: {
      titulo: "Móveis planejados", icone: "🪚", sub: "Gestão de móveis planejados",
      desc: "Projeto, orçamento por ambiente calculado pela sua tabela de preços, produção, entrega e montagem.",
      processo: [ "pedido", "pedidos" ], calculo: true,
      exemplo: "Ex.: Cozinha e dormitório — Apto 302",
      tipos: { cozinha: "Cozinha", dormitorio: "Dormitório", banheiro: "Banheiro", sala: "Sala", escritorio_amb: "Escritório", area_servico: "Área de serviço", outro: "Outro" },
    },
    eventos: {
      titulo: "Decoração e eventos", icone: "🎉", sub: "Gestão de festas e eventos",
      desc: "Pacotes por convidado, peças de aluguel com reserva por data, montagem e desmontagem.",
      processo: [ "evento", "eventos" ], calculo: true, datas: true,
      exemplo: "Ex.: Aniversário de 15 anos — Salão Primavera",
      tipos: { decoracao: "Decoração", mobiliario: "Mobiliário", buffet: "Buffet e doces", som_luz: "Som e iluminação", locacao: "Locação de peças", outro: "Outro" },
    },
    refrigeracao: {
      titulo: "Refrigeração e ar-condicionado", icone: "❄️", sub: "Gestão de assistência técnica",
      desc: "Equipamentos de cada cliente, manutenção preventiva com data certa, medições, relatório técnico e plano de manutenção.",
      processo: [ "atendimento", "atendimentos" ], calculo: true,
      exemplo: "Ex.: Manutenção preventiva — Clínica Sorriso Pleno",
      tipos: { instalacao: "Instalação", preventiva: "Manutenção preventiva", corretiva: "Conserto (corretiva)", higienizacao: "Higienização", carga_gas: "Carga de fluido", pmoc: "Contrato de manutenção (PMOC)", desinstalacao: "Desinstalação", outro: "Outro" },
    },
    impressao3d: {
      titulo: "Impressão 3D", icone: "🧊", sub: "Gestão de impressão 3D",
      desc: "Preço certo de cada peça a partir do arquivo do fatiador, fila de impressão, filamentos, impressoras e fotos dos produtos para o site.",
      processo: [ "pedido", "pedidos" ], calculo: true,
      exemplo: "Ex.: 20 chaveiros personalizados — Escola Girassol",
      tipos: { peca_pronta: "Peça de catálogo", sob_medida: "Sob medida", modelagem: "Modelagem 3D", brindes: "Brindes e lembranças", tecnica: "Peça técnica", outro: "Outro" },
    },
    academia: {
      titulo: "Academias e estúdios", icone: "🏋️", sub: "Gestão de academia",
      desc: "Alunos, planos e mensalidades, aulas com reserva, ficha de treino, avaliação física e o app do aluno.",
      processo: [ "matrícula", "matrículas" ], academia: true,
      exemplo: "Ex.: Matrícula — Ana Souza",
      tipos: { musculacao: "Musculação", funcional: "Funcional", pilates: "Pilates", outro: "Outro" },
      papel: { administrador: "Gerência", tecnico: "Professor / personal", financeiro: "Recepção / financeiro", consulta: "Consulta" },
    },
  };
  P.SEGMENTOS = SEG;
  P.segmentoDe = (E) => (E?.config?.segmento && SEG[E.config.segmento]) ? E.config.segmento : "agrimensura";
  P.seg = () => SEG[P.segmentoDe(P.estado.escritorio)];
  P.segCalculo = () => !!P.seg().calculo;
  P.segAgri = () => P.segmentoDe(P.estado.escritorio) === "agrimensura";
  P.segAcademia = () => P.segmentoDe(P.estado.escritorio) === "academia";

  // ---------------- palavras da tela ----------------
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const ANTES = "(?<![A-Za-zÀ-ÿ])", DEPOIS = "(?![A-Za-zÀ-ÿ])";
  const rx = (t, f = "g") => new RegExp(ANTES + t + DEPOIS, f);
  function regras(s) {
    const [ um, varios ] = s.processo;
    return [
      [ rx("PROCESSOS"), varios.toUpperCase() ], [ rx("PROCESSO"), um.toUpperCase() ],
      [ rx("Processos"), cap(varios) ], [ rx("processos"), varios ], [ rx("Processo"), cap(um) ], [ rx("processo"), um ],
      [ rx("([Dd])este escritório"), "$1esta empresa" ], [ rx("([Dd])o escritório"), "$1a empresa" ], [ rx("([Nn])o escritório"), "$1a empresa" ],
      [ rx("([Ee])ste escritório"), "$1sta empresa" ], [ rx("([Ss])eu escritório"), "$1ua empresa" ], [ rx("([Oo]) escritório"), (m, o) => (o === "O" ? "A" : "a") + " empresa" ],
      [ rx("Escritórios"), "Empresas" ], [ rx("escritórios"), "empresas" ], [ rx("Escritório"), "Empresa" ], [ rx("escritório"), "empresa" ],
      [ rx("Imóveis"), "Locais" ], [ rx("imóveis"), "locais" ], [ rx("Imóvel"), "Local" ], [ rx("imóvel"), "local" ],
      [ /, matrícula…/g, "…" ], [ /Ex\.: Georreferenciamento e CAR — Fazenda Boa Vista/g, s.exemplo || "" ],
      [ /Ex\.: Sítio São José, Juscimeira/g, "Ex.: Rua das Flores, 120 — Centro" ],
    ];
  }
  let ativas = null;
  const trocar = (t) => { let r = t; for (const [ a, b ] of ativas) r = r.replace(a, b); return r; };
  const PULAR = new Set([ "SCRIPT", "STYLE", "TEXTAREA" ]);
  function passar(no) {
    if (!ativas || !no) return;
    if (no.nodeType === 3) {
      const p = no.parentElement; if (!p || PULAR.has(p.tagName) || p.closest(".sem-vocab")) return;
      const n = trocar(no.nodeValue); if (n !== no.nodeValue) no.nodeValue = n; return;
    }
    if (no.nodeType !== 1 || no.tagName === "SCRIPT" || no.tagName === "STYLE" || no.closest(".sem-vocab")) return;
    for (const at of [ "placeholder", "title", "aria-label" ]) {
      const v = no.getAttribute(at); if (v) { const n = trocar(v); if (n !== v) no.setAttribute(at, n); }
    }
    if (no.tagName === "INPUT" || no.tagName === "TEXTAREA") return;
    for (const f of no.childNodes) passar(f);
  }
  const obs = new MutationObserver((lista) => {
    for (const m of lista) {
      if (m.type === "characterData") passar(m.target);
      else if (m.type === "attributes") passar(m.target);
      else m.addedNodes.forEach(passar);
    }
  });

  // chamado ao abrir um escritório (app.js). Devolve false quando a página precisa recarregar (troca de segmento).
  let aplicado = null;
  const R0 = JSON.parse(JSON.stringify({ tipoServico: P.R.tipoServico, tipoComp: P.R.tipoComp, quemAge: P.R.quemAge, tipoCusta: P.R.tipoCusta, papel: P.R.papel }));
  P.aplicarSegmento = (E) => {
    const chave = P.segmentoDe(E);
    if (aplicado && aplicado !== chave) { P.gravarLocal("skl_proc_escritorio", E.id); try { sessionStorage.setItem("skl_proc_vitrine_aberto", E.id); } catch { /* */ } location.reload(); return false; }
    aplicado = chave;
    const s = SEG[chave];
    document.body.dataset.segmento = chave;
    if (chave === "agrimensura") { Object.assign(P.R, JSON.parse(JSON.stringify(R0))); return true; }
    P.R.tipoServico = { ...s.tipos };
    P.R.tipoComp = { visita: "Visita / medição", instalacao: chave === "eventos" ? "Montagem" : "Instalação", montagem: "Montagem",
      entrega: "Entrega", producao: "Produção", evento: "Evento", reuniao: "Reunião", outro: "Outro" };
    if (chave !== "planejados") delete P.R.tipoComp.montagem;
    if (chave !== "eventos") delete P.R.tipoComp.evento;
    if (chave === "eventos") delete P.R.tipoComp.producao;
    if (chave === "refrigeracao") P.R.tipoComp = { visita: "Visita / manutenção", instalacao: "Instalação", reuniao: "Reunião", outro: "Outro" };
    if (chave === "impressao3d") P.R.tipoComp = { producao: "Produção", entrega: "Entrega", reuniao: "Reunião", visita: "Visita / medição", outro: "Outro" };
    P.R.quemAge = { escritorio: "Empresa", cliente: "Cliente", fornecedor: "Fornecedor", terceiro: "Terceiro" };
    P.R.tipoCusta = { material: "Material", mao_obra: "Mão de obra terceirizada", frete: "Frete", deslocamento: "Deslocamento", terceirizado: "Terceirizado", outro: "Outro" };
    if (s.papel) P.R.papel = { ...P.R.papel, ...s.papel };
    if (chave === "academia") {
      P.R.tipoComp = { aula_experimental: "Aula experimental", avaliacao: "Avaliação física", reuniao: "Reunião", manutencao: "Manutenção de aparelho", outro: "Outro" };
      P.R.tipoCusta = { manutencao: "Manutenção", material: "Material", limpeza: "Limpeza", outro: "Outro" };
    }
    ativas = regras(s);
    passar(document.body);
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: [ "placeholder", "title", "aria-label" ] });
    return true;
  };
  // o que some no segmento (menus e abas da ficha)
  P.segOculta = (nome) => P.segmentoDe(P.estado.escritorio) !== "agrimensura"
    && ([ "imoveis", "mapa", "protocolos", "assinaturas", "documentos" ].includes(nome)
      || (P.segAcademia() && [ "processos", "pessoas" ].includes(nome))); // na academia: as matrículas ficam na tela Alunos

  document.addEventListener("skl-proc-entrou", () => {
    const sub = document.getElementById("nomeEscritorio"); if (sub) sub.textContent = P.seg().sub;
    const bt = document.getElementById("botaoTrocar"); if (bt && CFG.vitrine) bt.textContent = "Trocar de sistema";
  });

  // ---------------- link de demonstração: tela de entrada e escolha por sistema ----------------
  if (CFG.entrada) {
    const E = CFG.entrada; const m = document.querySelector(".login-marca");
    if (m) {
      if (E.texto) m.querySelector("p").textContent = E.texto;
      if (E.lista) m.querySelector(".login-lista").innerHTML = E.lista.map((t) => `<li>${esc(t)}</li>`).join("");
    }
  }
  P.escolhaVitrine = (lista) => {
    if (!CFG.vitrine) return null;
    const ordem = CFG.vitrine;
    const itens = lista.slice().sort((a, b) => ordem.indexOf(P.segmentoDe(a)) - ordem.indexOf(P.segmentoDe(b)));
    document.querySelector("#escolhaView h2").textContent = "Escolha o sistema";
    document.querySelector(".escolha-cartao").classList.add("vitrine");
    document.getElementById("escolhaView").classList.add("escolha-skl"); // cores padrão da SKL (azul-marinho e dourado)
    return itens.map((x) => { const s = SEG[P.segmentoDe(x)];
      return `<button type="button" data-esc="${esc(x.id)}" class="vitrine-cartao"><span class="vitrine-icone">${s.icone}</span>
        <span><strong>${esc(s.titulo)}</strong><small>${esc(s.desc)}</small><em>${esc(x.nome)}</em></span></button>`; }).join("");
  };
})();
