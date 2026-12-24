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
      tipos: { cozinha: "Cozinha", dormitorio: "Dormitório", banheiro: "Banheiro", sala: "Sala", escritorio_amb: "Home office", area_servico: "Área de serviço", outro: "Outro" },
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

  // ---------------- o que existe em cada ramo ----------------
  // Função fora desta lista vale para todos os ramos. O banco tem a mesma regra (_proc_funcao_do_ramo, usada em proc_funcao):
  // desligar/ligar em Configurações só vale para o que o ramo tem.
  const SO_NO_RAMO = { mapa: [ "agrimensura" ], renovacao: [ "agrimensura" ], cerimonial: [ "eventos" ] };
  const FORA_DO_RAMO = { documentos: [ "academia" ], importar: [ "academia" ], cobrar_whatsapp: [ "academia" ] };
  P.funcaoDoRamo = (chave) => { const r = P.segmentoDe(P.estado.escritorio);
    if (chave.startsWith("acad_")) return r === "academia";
    return (!SO_NO_RAMO[chave] || SO_NO_RAMO[chave].includes(r)) && !FORA_DO_RAMO[chave]?.includes(r); };

  // modelos de etapas do ramo: fora da agrimensura, os de georreferenciamento, CAR, outorga… não aparecem
  // Vale para todos: modelo sem tipo de agrimensura e sem área ambiental (os criados pela empresa).
  // (os já usados num serviço antigo continuam no histórico: isto só filtra as listas de escolha)
  P.modelosDoRamo = ({ inativos = false } = {}) => (P.dados.modelos || []).filter((m) => (inativos || m.ativo)
    && (P.segAgri() || (m.area !== "ambiental" && (!m.tipo || !(m.tipo in R0.tipoServico) || m.tipo in P.seg().tipos))))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  // exemplos dos campos, por ramo; ramo ou chave sem exemplo próprio cai no texto neutro
  const EXEMPLOS = {
    neutro: { buscaAjuda: "Procure pelo nome do cliente, pelo título ou código, ou pelo telefone.", quem: "fornecedor, parceiro…", busca: "Cliente, telefone, local, código…", titulo: "Ex.: Nome do cliente — serviço contratado", pasta: "2026-031 Nome do cliente", prazo: "Ex.: 15 dias após a aprovação", local: "Ex.: Rua das Flores, 120 — Centro",
      local_nome: "Ex.: Rua das Flores, 120 — Centro", compromisso: "Ex.: Visita ao cliente, reunião, entrega", parcela: "Ex.: Entrada, Entrega", anotacao: "Ex.: Liguei para o cliente, retorno dia 28.",
      parcelaMarco: "Ex.: Entrada, Na entrega, Saldo", custa: "Ex.: Material, frete, combustível", setor: "Ex.: Atendimento, Produção, Financeiro", raiz: "Ex.: G:\\Meu Drive\\CLIENTES" },
    agrimensura: { buscaAjuda: "Procure pelo nome da fazenda, do proprietário, número da matrícula ou do protocolo.", quem: "órgão, cartório…", busca: "Fazenda, proprietário, matrícula, protocolo, CPF…", titulo: "Ex.: Fazenda Boa Vista — Georreferenciamento", pasta: "2026-031 Fazenda Santa Luzia", prazo: "Ex.: 60 dias após os documentos", local: "Ex.: Sítio São José, Juscimeira",
      local_nome: "Ex.: Fazenda Boa Vista / Lote 12 Qd 04 - Jd. Primavera", compromisso: "Ex.: Campo GNSS, ida ao cartório, reunião com o cliente", parcela: "Ex.: Entrada, Entrega da planta",
      anotacao: "Ex.: Liguei no cartório, retorno dia 28.", parcelaMarco: "Ex.: Entrada, Entrega da planta, Certificação", custa: "Ex.: Prenotação, ART, taxa do órgão, combustível", setor: "Ex.: Geo, Ambiental, Financeiro", raiz: "Ex.: G:\\Meu Drive\\PROCESSOS" },
    calhas: { pasta: "2026-031 Residência Jardim Atlântico", prazo: "Ex.: 10 dias após a medição", compromisso: "Ex.: Medição na obra, instalação das calhas", parcela: "Ex.: Entrada, Na instalação" },
    planejados: { pasta: "2026-031 Apto 302 — Cozinha", prazo: "Ex.: 40 dias após a aprovação do projeto", compromisso: "Ex.: Medição do ambiente, montagem da cozinha", parcela: "Ex.: Entrada, Na entrega, Na montagem" },
    eventos: { buscaAjuda: "Procure pelo nome do evento, do cliente ou pelo código.", quem: "salão, buffet, músico…", busca: "Evento, cliente, local, telefone…", pasta: "2026-031 Casamento Júlia e Rafael", prazo: "Ex.: Montagem até 4 horas antes do evento", local: "Ex.: Salão Primavera, Centro", compromisso: "Ex.: Visita ao salão, prova de decoração, montagem", parcela: "Ex.: Sinal, Uma semana antes do evento", anotacao: "Ex.: O salão confirmou a entrada às 14h.", custa: "Ex.: Flores, frete, diária da equipe", setor: "Ex.: Cerimonial, Decoração, Financeiro" },
    refrigeracao: { quem: "assistência autorizada, fornecedor de peças…", pasta: "2026-031 Clínica Sorriso Pleno", prazo: "Ex.: 2 dias úteis após a aprovação", compromisso: "Ex.: Limpeza dos aparelhos, visita técnica", parcela: "Ex.: Na conclusão do serviço", custa: "Ex.: Capacitor, fluido, combustível", setor: "Ex.: Técnicos, Atendimento, Financeiro" },
    impressao3d: { pasta: "2026-031 Chaveiros Escola Girassol", prazo: "Ex.: 5 dias após a aprovação da arte", compromisso: "Ex.: Reunião sobre o modelo, entrega das peças", parcela: "Ex.: Entrada, Na retirada", custa: "Ex.: Filamento, embalagem, frete" },
    academia: { buscaAjuda: "Procure pelo nome do aluno, CPF ou telefone.", quem: "professor, assistência técnica…", busca: "Nome do aluno, telefone, CPF…", titulo: "Ex.: Matrícula — Ana Souza", pasta: "2026-031 Ana Souza", compromisso: "Ex.: Aula experimental, avaliação física, reunião da equipe", parcela: "Ex.: Mensalidade de janeiro", anotacao: "Ex.: Aluno avisou que volta na segunda.", parcelaMarco: "Ex.: Mensalidade de janeiro", custa: "Ex.: Produto de limpeza, manutenção de esteira", setor: "Ex.: Professores, Recepção, Financeiro", raiz: "Ex.: G:\\Meu Drive\\ACADEMIA" },
  };
  P.ex = (chave) => { const r = P.segmentoDe(P.estado.escritorio);
    return EXEMPLOS[r]?.[chave] || (chave === "titulo" && SEG[r].exemplo) || EXEMPLOS.neutro[chave] || ""; };

  // ---------------- palavras da tela ----------------
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const ANTES = "(?<![A-Za-zÀ-ÿ])", DEPOIS = "(?![A-Za-zÀ-ÿ])";
  const rx = (t, f = "g") => new RegExp(ANTES + t + DEPOIS, f);
  // palavra que vira feminina ("processo" → "matrícula", "escritório" → "empresa") leva junto artigo, contração e adjetivo:
  // "do processo parado" → "da matrícula parada"; "Novo processo" → "Nova matrícula"; "ao processo" → "à matrícula".
  const PRE = { ao: "à", aos: "às", um: "uma", uns: "umas", num: "numa", nenhum: "nenhuma", algum: "alguma", alguns: "algumas", seu: "sua", seus: "suas", meu: "minha", meus: "minhas", nosso: "nossa", nossos: "nossas",
    este: "esta", estes: "estas", deste: "desta", destes: "destas", neste: "nesta", nestes: "nestas", esse: "essa", esses: "essas", desse: "dessa", desses: "dessas", nesse: "nessa", nesses: "nessas" };
  for (const q of [ "o", "do", "no", "pelo", "novo", "outro", "todo", "mesmo", "primeiro", "segundo", "próximo", "último", "quanto", "muito", "pouco", "vário", "concluído", "criado", "aberto", "salvo", "cancelado", "excluído" ]) { PRE[q] = q.slice(0, -1) + "a"; PRE[q + "s"] = q.slice(0, -1) + "as"; }
  const POS = "nov|parad|ativ|abert|concluíd|arquivad|cancelad|criad|salv|encerrad|atrasad|suspens|vinculad|escolhid|selecionad|antig|encontrad|cadastrad|excluíd|relacionad|contratad";
  const comCaixa = (de, para) => (de.length > 1 && de === de.toUpperCase() ? para.toUpperCase() : de[0] !== de[0].toLowerCase() ? cap(para) : para);
  function feminino(base, um, varios) {
    const pre = Object.keys(PRE).sort((a, b) => b.length - a.length).join("|");
    return [ new RegExp(`${ANTES}((?:(?:${pre})\\s+)*)(${base}s?)((?:\\s+(?:${POS})os?)?)${DEPOIS}`, "gi"), (m, antes, w, depois) =>
      antes.replace(/[^\s]+/g, (x) => comCaixa(x, PRE[x.toLowerCase()])) + comCaixa(w, /s$/i.test(w) ? varios : um) + depois.replace(/o(s?)$/, "a$1").replace(/O(S?)$/, "A$1") ];
  }
  const FEMININAS = new Set([ "matrícula" ]);
  function regras(s) {
    const [ um, varios ] = s.processo;
    return [
      ...(FEMININAS.has(um) ? [ feminino("processo", um, varios) ] : []),
      feminino("escritório", "empresa", "empresas"),
      [ rx("PROCESSOS"), varios.toUpperCase() ], [ rx("PROCESSO"), um.toUpperCase() ],
      [ rx("Processos"), cap(varios) ], [ rx("processos"), varios ], [ rx("Processo"), cap(um) ], [ rx("processo"), um ],
      [ rx("Imóveis"), "Locais" ], [ rx("imóveis"), "locais" ], [ rx("Imóvel"), "Local" ], [ rx("imóvel"), "local" ],
      ...(FEMININAS.has(um) ? [] : [ [ /, matrícula…/g, "…" ] ]),
    ];
  }
  let ativas = null;
  // endereço da internet, e-mail e o nome do produto nunca mudam de palavra
  const INTACTO = /(https?:\/\/\S+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|[\w-]+(?:\.[\w-]+)*\.(?:com|io|br|net|org)\S*|SKL Processos(?: e Gestão)?)/;
  const trocar = (t) => t.split(INTACTO).map((x, i) => { if (i % 2) return x; let r = x; for (const [ a, b ] of ativas) r = r.replace(a, b); return r; }).join("");
  // P.rot("Novo processo") → "Nova matrícula" (academia), "Novo pedido" (calhas)… Só os textos escritos no código passam por aqui.
  // O que vem do banco (nome de cliente, título, observação, resultado da busca) NUNCA passa: "Processos Criativos Ltda" continua igual.
  P.rot = (t) => (ativas && typeof t === "string" ? trocar(t) : t);
  // textos fixos do index.html (menu, botão de busca): uma vez só, antes de existir qualquer dado na tela
  function traduzirPagina(no) {
    if (no.nodeType === 3) { const n = trocar(no.nodeValue); if (n !== no.nodeValue) no.nodeValue = n; return; }
    if (no.nodeType !== 1 || no.tagName === "SCRIPT" || no.tagName === "STYLE" || no.classList.contains("sem-vocab")) return;
    for (const at of [ "placeholder", "title", "aria-label" ]) { const v = no.getAttribute(at); if (v) no.setAttribute(at, trocar(v)); }
    for (const f of no.childNodes) traduzirPagina(f);
  }

  // chamado ao abrir um escritório (app.js). Devolve false quando a página precisa recarregar (troca de segmento).
  let aplicado = null;
  const R0 = JSON.parse(JSON.stringify({ tipoServico: P.R.tipoServico, tipoComp: P.R.tipoComp, quemAge: P.R.quemAge, tipoCusta: P.R.tipoCusta, papel: P.R.papel }));
  P.R0 = R0; // nomes de origem: registro antigo com tipo de outro ramo continua legível
  P.aplicarSegmento = (E) => {
    const chave = P.segmentoDe(E);
    if (aplicado && aplicado !== chave) { P.guardarMarca?.(E); P.gravarLocal("skl_proc_escritorio", E.id); try { sessionStorage.setItem("skl_proc_vitrine_aberto", E.id); } catch { /* */ } location.reload(); return false; }
    const primeira = !aplicado; aplicado = chave;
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
    if (primeira) traduzirPagina(document.body);
    return true;
  };
  // o que some no segmento (menus e abas da ficha)
  P.segOculta = (nome) => P.segmentoDe(P.estado.escritorio) !== "agrimensura"
    && ([ "imoveis", "mapa", "protocolos", "assinaturas", "documentos" ].includes(nome)
      || (P.segAcademia() && [ "processos", "pessoas" ].includes(nome))); // na academia: as matrículas ficam na tela Alunos

  document.addEventListener("skl-proc-entrou", () => {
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
