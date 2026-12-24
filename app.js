// SKL Processos — núcleo: entrada, escritório, dados em memória, tempo real, menu, formulários e utilidades.
// Cada tela fica no seu arquivo (hoje.js, processos.js, cadastros.js, agenda.js, financeiro.js,
// configuracoes.js, tutoriais.js, busca.js) e se registra com P.pagina(...).
(() => {
  "use strict";
  const APP_VERSION = "1.8.4";
  const CFG = window.SKL_PROC_CONFIG;
  const NO_PC = !!window.sklDesktop;
  const LINK = CFG.link || "";
  // Versão própria de um escritório (cliente com link/programa só dele): CFG.escritorio = slug e CFG.prefixo nas chaves
  // deste aparelho (links no mesmo domínio dividem o armazenamento do navegador).
  const PREF = CFG.prefixo || "";
  const SO_ESCRITORIO = CFG.escritorio || "";

  const sb = window.supabase.createClient(CFG.supabase_url, CFG.supabase_anon_key, {
    auth: { storageKey: PREF + "sklproc-auth", persistSession: true, autoRefreshToken: true, detectSessionInUrl: !NO_PC },
  });

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lerLocal = (k) => { try { return localStorage.getItem(PREF + k) || ""; } catch { return ""; } };
  const gravarLocal = (k, v) => { try { v ? localStorage.setItem(PREF + k, v) : localStorage.removeItem(PREF + k); } catch { /* sem armazenamento */ } };

  const P = window.SKLProc = {
    APP_VERSION, sb, $, esc, lerLocal, gravarLocal, NO_PC, LINK, PREF, SO_ESCRITORIO,
    estado: { usuario: null, escritorios: [], escritorio: null, perm: {}, equipe: [], pagina: "hoje", param: null },
    dados: {}, paginas: {},
  };

  // ---------------- rótulos ----------------
  P.R = {
    papel: { administrador: "Administrador", tecnico: "Técnico", financeiro: "Financeiro", consulta: "Consulta" },
    sitProjeto: { ativo: "Ativo", pausado: "Pausado", concluido: "Concluído", cancelado: "Cancelado" },
    sitServico: { nao_iniciado: "Não iniciado", em_andamento: "Em andamento", aguardando: "Aguardando", concluido: "Concluído", cancelado: "Cancelado" },
    sitEtapa: { pendente: "Pendente", andamento: "Em andamento", concluida: "Concluída", nao_aplica: "Não se aplica" },
    quemAge: { escritorio: "Escritório", cliente: "Cliente", cartorio: "Cartório", prefeitura: "Prefeitura", orgao: "Órgão", confrontante: "Confrontante", terceiro: "Terceiro" },
    orgao: { cartorio: "Cartório", incra_sigef: "INCRA / SIGEF", intermat: "INTERMAT", prefeitura: "Prefeitura", ambiental: "Órgão ambiental", outro: "Outro" },
    sitProtocolo: { em_analise: "Em análise", exigencia: "Em exigência", deferido: "Deferido", indeferido: "Indeferido", registrado: "Registrado", cancelado: "Cancelado" },
    sitExigencia: { aberta: "Aberta", cumprida: "Cumprida", cancelada: "Cancelada" },
    docTipo: { planta: "Planta", memorial: "Memorial", art_trt: "ART/TRT", requerimento: "Requerimento", carta_anuencia: "Carta de anuência", planilha_sigef: "Planilha SIGEF", relatorio: "Relatório", outro: "Outro" },
    docSit: { elaboracao: "Em elaboração", enviado_assinatura: "Enviado p/ assinatura", assinado: "Assinado", protocolado: "Protocolado", entregue: "Entregue" },
    anuencia: { pendente: "Pendente", assinou: "Assinou", recusou: "Recusou", notificar_cartorio: "Notificar pelo cartório", nao_precisa: "Não precisa" },
    papelParte: { confrontante: "Confrontante", anuente: "Anuente", cliente: "Cliente (assina)" },
    papelImovel: { proprietario: "Proprietário", possuidor: "Possuidor", representante: "Representante", outro: "Outro" },
    evento: { desmembramento: "Desmembramento", remembramento: "Remembramento", retificacao: "Retificação", unificacao: "Unificação", outro: "Outro" },
    tipoComp: { campo: "Campo", reuniao: "Reunião", cartorio: "Cartório", orgao: "Órgão", outro: "Outro" },
    sitComp: { agendado: "Agendado", feito: "Feito", cancelado: "Cancelado" },
    tipoCusta: { cartorio: "Cartório", emolumentos: "Emolumentos", art_trt: "ART/TRT", taxa_orgao: "Taxa de órgão", deslocamento: "Deslocamento", terceirizado: "Terceirizado", outro: "Outro" },
    unidade: { m2: "m²", ha: "ha", alq_mineiro: "alq. mineiro", alq_goiano: "alq. goiano", alq_paulista: "alq. paulista", alq_baiano: "alq. baiano", alq_norte: "alq. do norte" },
    tipoServico: {
      georreferenciamento_rural: "Georreferenciamento rural", georreferenciamento_urbano: "Georreferenciamento urbano",
      desmembramento: "Desmembramento", remembramento: "Remembramento", unificacao: "Unificação", retificacao_urbana: "Retificação urbana",
      intermat: "INTERMAT", levantamento: "Levantamento topográfico", usucapiao: "Usucapião", car: "CAR", dla: "DLA", prad: "PRAD",
      apf: "APF", licenciamento: "Licenciamento ambiental", outorga: "Outorga de água", outro: "Outro",
    },
  };
  P.AMBIENTAIS = new Set([ "car", "dla", "prad", "apf", "licenciamento", "outorga" ]);
  P.areaDoServico = (s) => {
    const m = s.modelo_id && P.porId("modelos", s.modelo_id);
    if (m?.area) return m.area;
    return P.AMBIENTAIS.has(s.tipo) ? "ambiental" : "agrimensura";
  };
  P.opcoes = (mapa) => Object.entries(mapa);
  P.rot = (t) => t; // rótulo com as palavras do ramo (segmentos.js); aqui só o padrão, sem troca
  // nome de um tipo gravado; o que não existe mais no ramo continua com o nome antigo (nunca some nem vira outro)
  P.nomeTipo = (grupo, v) => P.R[grupo]?.[v] || P.R0?.[grupo]?.[v] || v || "";
  P.opcoesTipo = (grupo, atual) => [ ...P.opcoes(P.R[grupo]), ...(atual && !P.R[grupo][atual] ? [ [ atual, P.nomeTipo(grupo, atual) + " (tipo antigo)" ] ] : []) ];

  // ---------------- utilidades ----------------
  let toastTimer = null;
  P.toast = (msg, ms = 3800) => {
    const t = $("toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms);
  };
  // O dia ("hoje", atraso, vencimento) é o da empresa, não o do aparelho: config.fuso no banco, senão Cuiabá.
  // mesmo texto (sem ligar para maiúscula, acento e espaço): evita repetir título e nome do cliente na mesma linha
  const chaveTxt = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  P.iguais = (a, b) => !!chaveTxt(a) && chaveTxt(a) === chaveTxt(b);
  P.fuso = () => P.estado.escritorio?.config?.fuso || "America/Cuiaba";
  P.diaDe = (ts) => { // dia civil (AAAA-MM-DD) de um horário gravado; data sem horário volta como está
    if (typeof ts === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ts)) return ts;
    try { return new Date(ts).toLocaleDateString("sv-SE", { timeZone: P.fuso() }); } catch { return new Date(ts).toLocaleDateString("sv-SE", { timeZone: "America/Cuiaba" }); }
  };
  P.hojeISO = () => P.diaDe(new Date());
  const RG = window.SKLRegras; // contas de data e regras testadas à parte (regras.js)
  P.somarDias = RG.somarDias;
  // data e hora digitadas/mostradas são sempre as da empresa, mesmo num aparelho com outro fuso
  P.paraLocal = (ts) => RG.paraLocal(ts, P.fuso()); // "AAAA-MM-DDTHH:MM"
  P.deLocal = (txt) => RG.deLocal(txt, P.fuso());
  P.horaBR = (ts) => P.paraLocal(ts).slice(11);
  P.dataBR = (iso) => { if (!iso) return ""; const [ a, m, d ] = (String(iso).length > 10 ? P.diaDe(iso) : String(iso)).split("-"); return `${d}/${m}/${a}`; };
  P.dataHoraBR = (ts) => (ts ? P.dataBR(P.diaDe(ts)) + " " + P.horaBR(ts) : "");
  P.diasAte = (iso) => RG.diasEntre(P.hojeISO(), String(iso).length > 10 ? P.diaDe(iso) : iso);
  P.quando = (iso) => {
    if (!iso) return { txt: "sem data", atrasado: true };
    const dias = P.diasAte(iso);
    if (dias < 0) return { txt: `atrasado ${-dias} dia${dias === -1 ? "" : "s"}`, atrasado: true };
    if (dias === 0) return { txt: "hoje", atrasado: false, hoje: true };
    if (dias === 1) return { txt: "amanhã", atrasado: false };
    return { txt: P.dataBR(iso), atrasado: false };
  };
  P.moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  P.numero = (v, casas = 2) => (v == null || v === "") ? "" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: casas });
  P.area = (v, u) => v == null ? "" : `${P.numero(v, 4)} ${P.R.unidade[u] || u || ""}`.trim();
  P.semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  P.contem = (texto, busca) => !busca || P.semAcento(texto).includes(P.semAcento(busca));
  P.nomeUsuario = (uid) => (uid && P.estado.equipe.find((u) => u.usuario_id === uid)?.nome) || (uid ? "—" : "");
  P.pode = (chave) => !!P.estado.perm?.[chave];
  // função do escritório ligada? (chave ausente = ligada; o escritório desliga em Configurações → Funções)
  // e a função precisa existir no ramo da empresa (segmentos.js; o banco confere a mesma regra em proc_funcao)
  P.funcao = (chave) => (P.funcaoDoRamo ? P.funcaoDoRamo(chave) : true) && (P.estado.escritorio?.funcoes || {})[chave] !== false;
  P.zap = (numero) => { const n = String(numero || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, ""); return n.length >= 10 ? "55" + n : ""; };
  P.abrirWhatsApp = (numero, texto) => {
    const url = `https://wa.me/${P.zap(numero)}?text=${encodeURIComponent(texto || "")}`;
    window.open(url, "_blank", "noopener");
  };
  // impressão (orçamento, recibo): o documento vai para #areaImpressao e o resto da tela some só no papel
  P.imprimir = (html) => {
    const a = $("areaImpressao"); a.innerHTML = html; document.body.classList.add("imprimindo");
    const fim = () => { document.body.classList.remove("imprimindo"); a.innerHTML = ""; window.removeEventListener("afterprint", fim); };
    window.addEventListener("afterprint", fim);
    setTimeout(() => window.print(), 250);
  };
  // cabeçalho dos documentos com a marca do escritório (logo, nome, CNPJ, cidade e contato)
  P.cabecalhoDoc = () => {
    const E = P.estado.escritorio || {}; const m = P.marcaAtual || {};
    const linha = [ E.cnpj && "CNPJ " + E.cnpj, [ E.cidade, E.uf ].filter(Boolean).join("/"), E.config?.email_contato, E.config?.telefone_contato ].filter(Boolean).join(" · ");
    return `<div class="doc-cab">${m.logo ? `<img src="${esc(m.logo)}" alt="">` : ""}<div><strong>${esc(m.nome || E.nome || "")}</strong>${linha ? `<span>${esc(linha)}</span>` : ""}</div></div>`;
  };
  P.selo = (txt, cls = "") => `<span class="selo ${cls}">${esc(txt)}</span>`;
  P.vazio = (txt) => `<div class="vazio">${esc(txt)}</div>`;

  // ---------------- pasta do processo ----------------
  const CHAVE_PASTA = "skl_proc_pasta_raiz";
  P.pastaRaiz = () => lerLocal(CHAVE_PASTA);
  P.definirPastaRaiz = (v) => gravarLocal(CHAVE_PASTA, v);
  P.ehAbsoluto = (c) => /^[a-zA-Z]:[\\/]/.test(c) || /^\\\\/.test(c);
  P.caminhoCompleto = (pasta, sub) => {
    let p = String(pasta || "").trim();
    if (!p) return "";
    if (!P.ehAbsoluto(p)) {
      const raiz = P.pastaRaiz().replace(/[\\/]+$/, "");
      if (!raiz) return "";
      p = `${raiz}\\${p.replace(/^[\\/]+/, "")}`;
    }
    if (sub) p = `${p.replace(/[\\/]+$/, "")}\\${String(sub).replace(/^[\\/]+/, "")}`;
    return p;
  };
  P.abrirPasta = async (pasta, sub) => {
    let caminho = P.caminhoCompleto(pasta, sub);
    if (!NO_PC) { P.toast(caminho ? `Pasta: ${caminho} (abre só no programa do computador)` : "Pasta não informada.", 6000); return; }
    if (!String(pasta || "").trim()) { P.toast(P.rot("Este processo não tem pasta informada.")); return; }
    if (!caminho) { P.toast("Configure a pasta raiz deste computador em Configurações."); return; }
    if (sub && /\.[a-z0-9]{2,5}$/i.test(sub)) caminho = caminho.replace(/[\\/][^\\/]+$/, ""); // arquivo: abre a pasta dele
    const r = await window.sklDesktop.abrirPasta(caminho);
    if (!r.ok) P.toast(r.erro === "PASTA_NAO_ENCONTRADA" ? `Pasta não encontrada neste computador: ${caminho}` : `Não abriu a pasta: ${r.erro}`, 6000);
  };

  // ---------------- dados em memória ----------------
  const TABELAS = {
    pessoas: "proc_pessoas", imoveis: "proc_imoveis", imovel_pessoas: "proc_imovel_pessoas", matriculas: "proc_matriculas",
    matricula_origens: "proc_matricula_origens", projetos: "proc_projetos", projeto_imoveis: "proc_projeto_imoveis",
    modelos: "proc_modelos", servicos: "proc_servicos", servico_etapas: "proc_servico_etapas", pendencias: "proc_pendencias",
    protocolos: "proc_protocolos", exigencias: "proc_exigencias", documentos: "proc_documentos", partes: "proc_partes",
    compromissos: "proc_compromissos", custas: "proc_custas", contas: "proc_contas", notas: "proc_notas", recebiveis: "proc_recebiveis",
    servico_docs: "proc_servico_docs", orcamentos: "proc_orcamentos", orcamento_links: "proc_orcamento_links", catalogo: "proc_catalogo", produtos: "proc_produtos",
    eventos: "proc_eventos", evento_modelos: "proc_evento_modelos", evento_roteiro: "proc_evento_roteiro",
    equipamentos: "proc_equipamentos", equipamento_servicos: "proc_equipamento_servicos", // ramo refrigeração
    i3d_valores: "proc_i3d_valores", i3d_filamentos: "proc_i3d_filamentos", i3d_impressoras: "proc_i3d_impressoras", i3d_pecas: "proc_i3d_pecas", i3d_impressoes: "proc_i3d_impressoes", // ramo impressão 3D
    // ramo academia (só carregadas quando o segmento é academia; as fotos de evolução são lidas pela própria tela, sob demanda)
    acad_alunos: "proc_acad_alunos", acad_planos: "proc_acad_planos", acad_saude: "proc_acad_saude", acad_avaliacoes: "proc_acad_avaliacoes",
    acad_exercicios: "proc_acad_exercicios", acad_treinos: "proc_acad_treinos", acad_treino_registros: "proc_acad_treino_registros",
    acad_turmas: "proc_acad_turmas", acad_reservas: "proc_acad_reservas", acad_aparelhos: "proc_acad_aparelhos", acad_manutencoes: "proc_acad_manutencoes",
    acad_modalidades: "proc_acad_modalidades", acad_aluno_modalidades: "proc_acad_aluno_modalidades", acad_wods: "proc_acad_wods", acad_desempenho: "proc_acad_desempenho",
    acad_produtos: "proc_acad_produtos", acad_vendas: "proc_acad_vendas", acad_estoque_mov: "proc_acad_estoque_mov",
  };
  const DESDE = { acad_reservas: 120, acad_treino_registros: 180, acad_wods: 120, acad_desempenho: 400, acad_vendas: 400, acad_estoque_mov: 365 }; // tabelas que crescem: só os últimos N dias
  // tabela com coluna que o programa não pode ler (o token do link): pede só as liberadas
  const COLUNAS = { orcamento_links: "id,escritorio_id,orcamento_id,created_at,revogado_em,acessos,visto_em,ultimo_acesso_em,resposta,respondido_em,respondente_nome,mensagem,conteudo_hash" };
  const usaTabela = (n) => (n.startsWith("acad_") ? !!P.segAcademia?.() : n.startsWith("equipamento") ? !!P.segRefrig?.() : n.startsWith("i3d_") ? !!P.segI3D?.() : true);
  let abertura = 0; // muda a cada troca de empresa: resposta atrasada da anterior é ignorada
  const FINANCEIRAS = new Set([ "contas", "notas", "recebiveis" ]);
  async function lerTabela(nome) {
    if (FINANCEIRAS.has(nome) && !P.pode("ver_financeiro")) return [];
    const todos = []; const passo = 1000;
    for (let de = 0; de < 50000; de += passo) {
      let q = sb.from(TABELAS[nome]).select(COLUNAS[nome] || "*").eq("escritorio_id", P.estado.escritorio.id);
      if (DESDE[nome]) q = q.gte("data", P.somarDias(P.hojeISO(), -DESDE[nome]));
      const { data, error } = await q.range(de, de + passo - 1);
      if (error) throw error;
      todos.push(...data);
      if (data.length < passo) break;
    }
    return todos;
  }
  P.carregar = async (nomes) => {
    const vez = abertura;
    const lista = (nomes || Object.keys(TABELAS)).filter(usaTabela);
    const res = await Promise.all(lista.map(lerTabela));
    if (vez !== abertura) return; // a empresa mudou enquanto a resposta vinha: não mistura os dados
    lista.forEach((n, i) => { P.dados[n] = res[i]; });
    indexar();
  };
  let indice = {};
  function indexar() {
    indice = {};
    for (const [ n, linhas ] of Object.entries(P.dados)) indice[n] = new Map((linhas || []).map((l) => [ l.id, l ]));
  }
  P.porId = (tabela, id) => (id && indice[tabela]?.get(id)) || null;

  // ---------------- gravação ----------------
  const ERROS = {
    FORBIDDEN: "Você não tem permissão para isso.", VERSION_CONFLICT: "Alguém alterou isto agora há pouco. Atualizei a tela; confira e tente de novo.",
    DOCUMENTO_TRAVADO: "Documento protocolado/entregue fica travado: crie uma nova versão.", NAO_ENCONTRADO: "Registro não encontrado.",
    NAO_ALTERA_A_SI_MESMO: "Você não pode mudar o próprio tipo de acesso.", SENHA_CURTA: "A senha precisa de pelo menos 6 caracteres.",
    EMAIL_INVALIDO: "E-mail inválido.", CONTA_COMPARTILHADA: "Essa conta também é usada em outro sistema ou escritório: a senha só pode ser trocada pela própria pessoa (Esqueci minha senha).",
    TEXTO_OBRIGATORIO: "Escreva o texto.", PAPEL_INVALIDO: "Tipo de acesso inválido.",
    ORCAMENTO_JA_ACEITO: "Este orçamento já virou processo.", CLIENTE_OBRIGATORIO: "Escolha o cliente ou escreva o nome do cliente novo.",
    FUNCAO_DESLIGADA: "Esta função está desligada (Configurações → Funções).", JA_LANCADO: "Essa linha do extrato já foi lançada antes.",
    JA_RECEBIDO: "Essa parcela já estava recebida.", MUITAS_LINHAS: "Planilha grande demais: envie até 2.000 linhas por vez.",
    LIMITE_LINKS: "Este orçamento já tem 50 links. Use um dos que você já mandou.",
    MUITOS_ITENS: "Extrato grande demais: até 500 linhas por vez.", SEM_TITULO: "Linha sem título do processo.",
    EQUIPE_INVALIDA: "Escolha a equipe entre as pessoas desta empresa.", EVENTO_SEM_DATA: "Informe a data do evento. Sem data, use Consulta, Proposta ou Aguardando contrato.", IMPRESSORA_OBRIGATORIA: "Escolha a impressora.", IMPRESSORA_OCUPADA: "Essa impressora já está imprimindo. Escolha outra ou termine a impressão atual.", IMPRESSORA_INATIVA: "Essa impressora não está em uso. Escolha outra.", EVENTO_SEM_HORARIO: "Preencha o horário de início do evento primeiro.", VENDA_CONTA_SEM_ALUNO: "Para lançar na conta, escolha o aluno.",
    VENDA_JA_RECEBIDA: "Essa venda já foi recebida: estorne o recebimento primeiro.", MOTIVO_OBRIGATORIO: "Escreva o motivo.", PRECO_SO_FINANCEIRO: "Só quem gere o financeiro muda preço e lucro.", IMPRESSAO_BAIXADA: "Essa impressão já deu baixa no filamento. Toque em “desfazer” antes de mudar ou excluir.", ESTOQUE_INSUFICIENTE: "Estoque insuficiente.", DADOS_INVALIDOS: "Confira os dados: algum campo está inválido.",
  };
  P.msgErro = (e) => {
    const m = String(e?.message || e?.erro || e || "");
    for (const [ k, v ] of Object.entries(ERROS)) if (m.includes(k)) return P.rot(v);
    if (/foreign key/i.test(m)) return "Registro ligado a outro que não existe mais. Atualize a tela.";
    if (/fetch|network|Failed to/i.test(m)) return "Sem conexão com o servidor. Confira a internet.";
    return m || "Erro inesperado.";
  };
  P.salvar = async (tabela, dados, { recarregar = true } = {}) => {
    const corpo = { ...dados, escritorio_id: P.estado.escritorio.id };
    for (const k of Object.keys(corpo)) if (corpo[k] === undefined) delete corpo[k];
    if (!corpo.id) delete corpo.id;
    const { data, error } = await sb.rpc("proc_salvar", { p_tabela: tabela, p_dados: corpo });
    if (error) {
      if (String(error.message).includes("VERSION_CONFLICT")) await P.carregar([ tabela ]);
      throw new Error(P.msgErro(error));
    }
    if (recarregar) await P.carregar([ tabela ]);
    return data;
  };
  P.excluir = async (tabela, id, recarregar) => {
    const { error } = await sb.rpc("proc_excluir", { p_tabela: tabela, p_id: id });
    if (error) throw new Error(P.msgErro(error));
    await P.carregar(recarregar);
  };
  P.anotar = async (projetoId, texto, servicoId) => {
    const { error } = await sb.rpc("proc_anotar", { p_projeto: projetoId, p_texto: texto, p_servico: servicoId || null });
    if (error) throw new Error(P.msgErro(error));
  };
  P.historico = async (filtro) => {
    let q = sb.from("proc_historico").select("*").eq("escritorio_id", P.estado.escritorio.id).order("created_at", { ascending: false }).limit(300);
    for (const [ k, v ] of Object.entries(filtro)) q = q.eq(k, v);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  };

  // ---------------- formulário genérico (diálogo) ----------------
  // campos: [{id, rotulo, tipo: text|textarea|number|date|datetime|select|checkbox|email|tel, opcoes:[[v,l]], obrig, ajuda, largura:'inteira'}]
  P.form = ({ titulo, subtitulo, campos, valores = {}, salvarTexto = "Salvar", aoSalvar, aoExcluir, excluirTexto = "Excluir" }) => new Promise((resolve) => {
    const d = document.createElement("dialog");
    d.className = "form-dialog";
    const html = campos.map((c) => {
      if (c.tipo === "titulo") return `<h3 class="form-secao">${esc(c.rotulo)}</h3>`;
      if (c.tipo === "pagamento") return `<div class="campo inteira" data-pagbox="${esc(c.id)}">${window.SKLPagamento ? window.SKLPagamento.html(valores[c.id] || null, {}) : ""}</div>`;
      let v = valores[c.id]; if (v == null) v = c.padrao ?? "";
      const req = c.obrig ? "required" : "";
      const larg = c.largura === "inteira" || c.tipo === "textarea" ? "inteira" : "";
      let entrada = "";
      if (c.tipo === "textarea") entrada = `<textarea name="${c.id}" rows="${c.linhas || 3}" ${req}>${esc(v)}</textarea>`;
      else if (c.tipo === "select") {
        const ops = (c.opcoesPor ? c.opcoesPor(valores[c.dependeDe], false) : (typeof c.opcoes === "function" ? c.opcoes() : c.opcoes)) || [];
        entrada = `<select name="${c.id}" ${req}>${P.opcoesHtml(c, ops, v)}</select>`;
      } else if (c.tipo === "avisos" || c.tipo === "checks") {
        const v0 = c.tipo === "avisos" ? (v || {}) : { chaves: Array.isArray(v) ? v : [] };
        const marcadas = new Set((v0.chaves || []).map(String));
        const ops = (typeof c.opcoes === "function" ? c.opcoes() : c.opcoes) || [];
        entrada = `<div class="grupo-checks">${ops.map(([ k, l ]) => `<label class="check"><input type="checkbox" name="${c.id}" value="${esc(k)}" ${marcadas.has(String(k)) ? "checked" : ""}> ${esc(l)}</label>`).join("") || `<span class="sub">—</span>`}
          ${c.comHora ? `<span class="avisos-hora">às <input type="time" name="${c.id}_hora" value="${esc(v0.hora || "08:00")}"></span>` : ""}</div>`;
      } else if (c.tipo === "checkbox") entrada = `<span class="check"><input type="checkbox" name="${c.id}" ${v ? "checked" : ""}> ${esc(c.texto || "")}</span>`;
      else if (c.tipo === "foto") entrada = P.campoFotoHtml(c.id, v);
      else if (c.tipo === "datetime") {
        let vv = ""; if (v) vv = P.paraLocal(v);
        entrada = `<input type="datetime-local" name="${c.id}" value="${vv}" ${req}>`;
      } else entrada = `<input type="${c.tipo === "number" ? "number" : c.tipo || "text"}" ${c.tipo === "number" ? `step="${c.passo || "any"}"` : ""} name="${c.id}" value="${esc(c.tipo === "date" ? String(v).slice(0, 10) : v)}" ${req} ${c.placeholder ? `placeholder="${esc(c.placeholder)}"` : ""}>`;
      const tag = c.tipo === "avisos" || c.tipo === "checks" || c.tipo === "foto" ? "div" : "label";
      return `<${tag} class="campo ${larg} ${c.tipo === "avisos" ? "inteira campo-avisos" : ""}">${c.tipo === "avisos" ? "🔔 " : ""}${esc(c.rotulo)}${c.obrig ? " *" : ""}${entrada}${c.ajuda ? `<small>${esc(c.ajuda)}</small>` : ""}</${tag}>`;
    }).join("");
    d.innerHTML = `<form method="dialog" class="form-corpo">
      <header><h2>${esc(titulo)}</h2>${subtitulo ? `<p class="ajuda">${esc(subtitulo)}</p>` : ""}</header>
      <div class="form-campos">${html}</div>
      <p class="erro" hidden></p>
      <footer>
        ${aoExcluir ? `<button type="button" class="botao perigo" data-f="excluir">${esc(excluirTexto)}</button>` : ""}
        <span class="espaco"></span>
        <button type="button" class="botao" data-f="cancelar">Cancelar</button>
        <button type="submit" class="botao-principal" data-f="salvar">${esc(salvarTexto)}</button>
      </footer></form>`;
    document.body.appendChild(d);
    P.ligarFotos(d);
    // detalhes do pagamento (opcionais): mostra só os campos da forma escolhida
    for (const c of campos.filter((x) => x.tipo === "pagamento")) {
      const box = d.querySelector(`[data-pagbox="${c.id}"]`), fsel = d.querySelector(`[name="${c.formaDe || "forma"}"]`);
      const atualizar = () => window.SKLPagamento && window.SKLPagamento.mostrar(box, fsel ? fsel.value : "");
      if (fsel) fsel.addEventListener("change", atualizar);
      atualizar();
    }
    // lista que depende de outro campo (ex.: imóveis do cliente escolhido), com "Mostrar todos…"
    for (const c of campos.filter((x) => x.dependeDe && x.opcoesPor)) {
      const pai = d.querySelector(`[name="${c.dependeDe}"]`), filho = d.querySelector(`select[name="${c.id}"]`);
      if (!pai || !filho) continue;
      const refazer = (todos) => { const atual = filho.value === "__todos" ? "" : filho.value; filho.innerHTML = P.opcoesHtml(c, c.opcoesPor(pai.value, todos) || [], atual); };
      pai.addEventListener("change", () => refazer(false));
      filho.addEventListener("change", () => { if (filho.value === "__todos") refazer(true); });
    }
    const fechar = (r) => { d.close(); d.remove(); resolve(r); };
    const erro = d.querySelector(".erro");
    d.addEventListener("cancel", (e) => { e.preventDefault(); fechar(null); });
    d.querySelector('[data-f="cancelar"]').onclick = () => fechar(null);
    if (aoExcluir) d.querySelector('[data-f="excluir"]').onclick = async () => {
      if (!confirm("Excluir mesmo? Isto não pode ser desfeito.")) return;
      try { await aoExcluir(); fechar("excluido"); } catch (e) { erro.textContent = P.msgErro(e); erro.hidden = false; }
    };
    d.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target; const out = {};
      for (const c of campos) {
        if (c.tipo === "titulo") continue;
        if (c.tipo === "pagamento") { out[c.id] = window.SKLPagamento ? window.SKLPagamento.ler(d.querySelector(`[data-pagbox="${c.id}"]`), null) : null; continue; }
        const el = f.elements[c.id];
        if (c.tipo === "avisos" || c.tipo === "checks") {
          const chaves = [ ...f.querySelectorAll(`input[name="${c.id}"]:checked`) ].map((i) => i.value);
          out[c.id] = c.tipo === "checks" ? chaves : { chaves, hora: f.querySelector(`[name="${c.id}_hora"]`)?.value || "08:00" };
          continue;
        }
        if (c.tipo === "checkbox") out[c.id] = el.checked;
        else if (c.tipo === "number") out[c.id] = el.value === "" ? null : Number(el.value);
        else if (c.tipo === "datetime") {
            if (!el.value) out[c.id] = null;
            else if (valores[c.id] && P.paraLocal(valores[c.id]) === el.value) out[c.id] = valores[c.id]; // não mexeu: o instante gravado fica igual
            else if (!RG.existeLocal(el.value, P.fuso())) { erro.textContent = `${c.rotulo}: esse horário não existe nesse dia, porque o relógio é adiantado (horário de verão). Escolha outro.`; erro.hidden = false; return; }
            else out[c.id] = P.deLocal(el.value);
          }
        else out[c.id] = el.value.trim() === "" ? null : el.value.trim();
      }
      const bt = d.querySelector('[data-f="salvar"]'); bt.disabled = true; erro.hidden = true;
      try { const r = aoSalvar ? await aoSalvar(out) : out; fechar(r ?? out); }
      catch (err) { erro.textContent = P.msgErro(err); erro.hidden = false; bt.disabled = false; }
    };
    d.showModal();
    d.querySelector("input,select,textarea")?.focus();
  });

  // ---------- foto de produto / peça: guardada no próprio cadastro, já reduzida (sem servidor de arquivos) ----------
  // aceita só caminho do próprio app (ex.: demo/eventos/castelo.jpg), data: (foto reduzida) ou https do Supabase
  P.fotoUrl = (f) => { const s = String(f || "").trim(); if (!s) return "";
    if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s) || /^https:\/\/[a-z0-9-]+\.supabase\.co\//i.test(s)) return s;
    return /^[\w./-]+\.(jpe?g|png|webp)$/i.test(s) && !s.includes("..") ? s : ""; };
  P.miniFoto = (f, cls = "") => { const u = P.fotoUrl(f); return u ? `<img class="mini-foto ${cls}" src="${esc(u)}" alt="" loading="lazy">` : `<span class="mini-foto vazia ${cls}"></span>`; };
  P.campoFotoHtml = (id, v) => `<div class="campo-foto" data-foto="${esc(id)}"><input type="hidden" name="${esc(id)}" value="${esc(v || "")}">
    <div class="campo-foto-img">${P.fotoUrl(v) ? `<img src="${esc(P.fotoUrl(v))}" alt="">` : "<span>sem foto</span>"}</div>
    <div class="campo-foto-botoes"><button type="button" class="botao pequeno" data-foto-escolher>📁 Escolher foto</button>
      <button type="button" class="botao pequeno so-toque" data-foto-camera>📷 Tirar foto</button>
      <button type="button" class="link-botao perigo" data-foto-tirar ${v ? "" : "hidden"}>tirar a foto</button>
      <input type="file" accept="image/*" hidden data-foto-arq><input type="file" accept="image/*" capture="environment" hidden data-foto-cam></div></div>`;
  P.reduzirFoto = (arq, lado = 560) => new Promise((ok, erro) => {
    const url = URL.createObjectURL(arq); const img = new Image();
    img.onload = () => { const k = Math.min(1, lado / Math.max(img.width, img.height)); const cv = document.createElement("canvas");
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url); ok(cv.toDataURL("image/jpeg", 0.72)); };
    img.onerror = () => { URL.revokeObjectURL(url); erro(new Error("Não deu para abrir essa imagem.")); };
    img.src = url; });
  P.ligarFotos = (raiz) => raiz.querySelectorAll(".campo-foto").forEach((cx) => {
    const h = cx.querySelector("input[type=hidden]"); const box = cx.querySelector(".campo-foto-img"); const tirar = cx.querySelector("[data-foto-tirar]");
    const por = (v) => { h.value = v; box.innerHTML = v ? `<img src="${esc(v)}" alt="">` : "<span>sem foto</span>"; tirar.hidden = !v; h.dispatchEvent(new Event("input", { bubbles: true })); };
    const ler = async (inp) => { const f = inp.files?.[0]; inp.value = ""; if (!f) return; try { por(await P.reduzirFoto(f)); } catch (e) { P.toast(P.msgErro(e)); } };
    cx.querySelector("[data-foto-escolher]").onclick = () => cx.querySelector("[data-foto-arq]").click();
    cx.querySelector("[data-foto-camera]").onclick = () => cx.querySelector("[data-foto-cam]").click();
    cx.querySelector("[data-foto-arq]").onchange = (e) => ler(e.target); cx.querySelector("[data-foto-cam]").onchange = (e) => ler(e.target);
    tirar.onclick = () => por("");
  });

  P.opcoesHtml = (c, ops, v) => `${c.vazio !== false ? `<option value="">${esc(c.vazio || "—")}</option>` : ""}${ops.map(([ ov, ol ]) => `<option value="${esc(ov)}" ${String(ov) === String(v ?? "") ? "selected" : ""}>${esc(ol)}</option>`).join("")}`;

  // listas de opções usadas nos formulários
  P.opPessoas = () => (P.dados.pessoas || []).slice().sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map((p) => [ p.id, p.nome + (p.apelido ? ` (${p.apelido})` : "") ]);
  P.opImoveis = () => (P.dados.imoveis || []).slice().sort((a, b) => a.denominacao.localeCompare(b.denominacao, "pt-BR")).map((i) => [ i.id, `${i.denominacao}${i.municipio ? " — " + i.municipio : ""}` ]);
  P.opEquipe = () => P.estado.equipe.filter((u) => u.ativo).map((u) => [ u.usuario_id, u.nome ]);
  P.opMatriculas = () => (P.dados.matriculas || []).map((m) => [ m.id, `Matrícula ${m.numero}${m.cartorio ? " — " + m.cartorio : ""}` ]);

  // pessoa nova rápida (usada dentro de outros formulários)
  P.novaPessoa = async (nomeInicial) => {
    const r = await P.form({
      titulo: "Nova pessoa", campos: P.camposPessoa(), valores: { nome: nomeInicial || "", tipo: "pf" },
      aoSalvar: (v) => P.salvar("pessoas", v),
    });
    return r && r.id ? r : null;
  };
  P.camposPessoa = () => [
    { id: "tipo", rotulo: "Tipo", tipo: "select", opcoes: [ [ "pf", "Pessoa física" ], [ "pj", "Empresa" ] ], vazio: false },
    { id: "nome", rotulo: "Nome", obrig: true },
    { id: "apelido", rotulo: "Apelido / como chamam" },
    { id: "documento", rotulo: "CPF ou CNPJ" },
    { id: "celular", rotulo: "Celular / WhatsApp", tipo: "tel" },
    { id: "telefone", rotulo: "Outro telefone", tipo: "tel" },
    { id: "email", rotulo: "E-mail", tipo: "email" },
    { id: "observacoes", rotulo: "Observações", tipo: "textarea" },
  ];

  // ---------------- páginas e menu ----------------
  const MENU = [
    [ "hoje", "Hoje" ], [ "processos", "Processos" ], [ "imoveis", "Imóveis" ], [ "pessoas", "Pessoas" ],
    [ "agenda", "Agenda" ], [ "financeiro", "Financeiro" ], [ "tutoriais", "Tutoriais" ], [ "config", "Configurações" ],
  ];
  // telas que dependem de uma função ligada: [nome no menu, depois de qual item, função]
  const MENU_EXTRA = { eventos: [ "Painel de eventos", "hoje", "__cerimonial" ], orcamentos: [ "Orçamentos", "processos", "orcamentos" ], catalogo: [ "Preços", "processos", "__calculo" ], mapa: [ "Mapa", "imoveis", "mapa" ], indicadores: [ "Indicadores", "financeiro", "indicadores" ],
    equipamentos: [ "Equipamentos", "processos", "__refrigeracao" ],
    pecas3d: [ "Peças 3D", "processos", "__impressao3d" ], producao3d: [ "Produção", "processos", "__impressao3d" ], filamentos: [ "Filamentos", "processos", "__impressao3d" ], impressoras3d: [ "Impressoras", "processos", "__impressao3d" ],
    alunos: [ "Alunos", "hoje", "__academia" ], aulas: [ "Aulas e turmas", "hoje", "__academia" ], treinos: [ "Treinos", "hoje", "__academia" ],
    modalidades: [ "Modalidades", "hoje", "__academia" ],
    aparelhos: [ "Aparelhos", "agenda", "__academia" ], planos: [ "Planos", "financeiro", "__academia" ], loja: [ "Loja e estoque", "financeiro", "__academia:acad_loja" ] };
  P.pagina = (nome, def) => { P.paginas[nome] = def; };
  // nome da tela: o mesmo no menu, no título e nos textos que mandam a pessoa até ela
  P.NOME_TELA = {}; // nome próprio de um ramo: {tela: () => nome ou vazio}
  P.nomeTela = (n) => P.rot(P.NOME_TELA[n]?.() || MENU_EXTRA[n]?.[0] || MENU.find(([ m ]) => m === n)?.[1] || P.paginas[n]?.titulo || "");
  function montarMenu() {
    P.$("buscaBotao").textContent = `Buscar ${P.ex("busca").replace(/^./, (l) => l.toLowerCase())}`;
    const itens = [];
    for (const it of MENU) {
      itens.push(it);
      for (const [ n, [ t, depois, f ] ] of Object.entries(MENU_EXTRA)) if (depois === it[0] && P.paginas[n] && (f === "__calculo" ? P.segCalculo?.() : f === "__cerimonial" ? P.segCerimonial?.() : f === "__academia" ? P.segAcademia?.() : f === "__refrigeracao" ? P.segRefrig?.() : f === "__impressao3d" ? P.segI3D?.() : f.startsWith("__academia:") ? P.segAcademia?.() && P.funcao(f.slice(11)) : P.funcao(f))) itens.push([ n, t ]);
    }
    $("menu").innerHTML = itens.filter(([ n ]) => !P.segOculta?.(n)).filter(([ n ]) => n !== "financeiro" || P.pode("ver_financeiro") || P.pode("lancar_custas"))
      .map(([ n ]) => `<button type="button" data-pagina="${n}">${P.nomeTela(n)}</button>`).join("");
    $("paginas").innerHTML = itens.filter(([ n ]) => !P.segOculta?.(n)).map(([ n ]) => `<div id="page-${n}" class="pagina" hidden></div>`).join("");
  }
  P.remontarMenu = () => { montarMenu(); P.ir(P.estado.pagina, P.estado.param, { historico: false }); };
  $("menu").addEventListener("click", (e) => { const p = e.target.closest("[data-pagina]")?.dataset.pagina; if (p) P.ir(p); });
  P.ir = (pagina, param = null, { historico = true } = {}) => {
    if (P.estado.carregando) { P.estado.irDepois = [ pagina, param ]; return; } // ainda abrindo: vai para lá quando terminar
    if (!P.paginas[pagina] || !$("page-" + pagina)) pagina = "hoje";
    P.estado.pagina = pagina; P.estado.param = param;
    for (const b of $("menu").querySelectorAll("[data-pagina]")) b.classList.toggle("ativo", b.dataset.pagina === pagina);
    for (const el of $("paginas").children) el.hidden = el.id !== "page-" + pagina;
    $("tituloPagina").textContent = P.nomeTela(pagina);
    if (historico) { try { history.pushState({ pagina, param }, ""); } catch { /* file: */ } }
    P.redesenhar();
    window.scrollTo(0, 0);
  };
  P.redesenhar = () => {
    if (P.estado.carregando) return;
    const pg = P.estado.pagina; const def = P.paginas[pg]; const el = $("page-" + pg);
    if (!def || !el) return;
    try { const r = def.render(el, P.estado.param); if (r?.catch) r.catch((e) => { el.innerHTML = P.vazio("Erro: " + P.msgErro(e)); }); }
    catch (e) { console.error(e); el.innerHTML = P.vazio("Erro ao montar a tela: " + P.msgErro(e)); }
  };
  window.addEventListener("popstate", (e) => {
    if (document.querySelector("dialog[open]")) return;
    const s = e.state; if (s?.pagina && P.estado.escritorio) P.ir(s.pagina, s.param, { historico: false });
  });
  P.abrirProjeto = (id, aba) => P.ir("processos", { projeto: id, aba });
  P.abrirImovel = (id) => P.ir("imoveis", { imovel: id });
  P.abrirPessoa = (id) => P.ir("pessoas", { pessoa: id });

  // A política de segurança da página (CSP) não deixa usar style="" no HTML: larguras/alturas vêm de data-*
  // e são aplicadas por JS (permitido) sempre que uma tela é desenhada.
  new MutationObserver(() => {
    document.querySelectorAll("[data-largura]").forEach((el) => { el.style.width = el.dataset.largura + "%"; el.removeAttribute("data-largura"); });
    document.querySelectorAll("[data-altura]").forEach((el) => { el.style.height = el.dataset.altura + "%"; el.removeAttribute("data-altura"); });
  }).observe(document.body, { childList: true, subtree: true });

  // ---------------- tempo real ----------------
  let canal = null; let timerRt = null; let pendenteRt = false;
  function ligarTempoReal() {
    if (canal) sb.removeChannel(canal);
    const E = P.estado.escritorio.id;
    canal = sb.channel("proc-" + E);
    for (const [ n, t ] of Object.entries(TABELAS)) {
      if (!usaTabela(n)) continue;
      canal.on("postgres_changes", { event: "*", schema: "public", table: t, filter: `escritorio_id=eq.${E}` }, () => agendarAtualizacao());
    }
    canal.subscribe((st) => {
      const el = $("statusConexao");
      el.classList.toggle("on", st === "SUBSCRIBED");
      el.title = st === "SUBSCRIBED" ? "Conectado: o que outro computador alterar aparece aqui" : "Reconectando…";
    });
  }
  // empresa aberta e carregada? (na tela de escolha e durante a abertura nada é buscado nem desenhado)
  const empresaPronta = () => !!P.estado.escritorio && !P.estado.carregando && !$("appView").hidden;
  P.vezEmpresa = () => abertura; // muda a cada troca de empresa ou saída: resposta pedida antes disso não vale mais
  function agendarAtualizacao() {
    clearTimeout(timerRt);
    timerRt = setTimeout(async () => {
      if (!empresaPronta()) return;
      if (document.querySelector("dialog[open]")) { pendenteRt = true; return; }
      try { await P.carregar(); P.redesenhar(); } catch { /* tenta no próximo aviso */ }
    }, 700);
  }
  document.addEventListener("close", () => { if (pendenteRt) { pendenteRt = false; agendarAtualizacao(); } }, true);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && empresaPronta()) agendarAtualizacao(); });

  // ---------------- entrada ----------------
  function mostrar(view) { for (const v of [ "loginView", "escolhaView", "appView" ]) $(v).hidden = v !== view; }
  $("versaoLogin").textContent = "v" + APP_VERSION;
  $("versaoApp").textContent = "v" + APP_VERSION + " · tecnologia SKL";
  $("loginEmail").value = lerLocal("skl_proc_ultimo_email");
  $("loginVerSenha").addEventListener("click", () => {
    const i = $("loginSenha"); const ver = i.type === "password";
    i.type = ver ? "text" : "password"; $("loginVerSenha").textContent = ver ? "Ocultar" : "Mostrar";
  });
  const erroLogin = (m) => { $("loginErro").textContent = m; $("loginErro").hidden = !m; };
  $("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault(); erroLogin(""); $("loginAviso").hidden = true;
    const bt = $("loginEntrar"); bt.disabled = true; bt.textContent = "Entrando…";
    try {
      const { error } = await sb.auth.signInWithPassword({ email: $("loginEmail").value.trim(), password: $("loginSenha").value });
      if (error) throw error;
      gravarLocal("skl_proc_ultimo_email", $("loginEmail").value.trim());
      $("loginSenha").value = "";
      await entrar();
    } catch (err) {
      const m = String(err?.message || err);
      erroLogin(/invalid login/i.test(m) ? "E-mail ou senha incorretos." : P.msgErro(err));
    } finally { bt.disabled = false; bt.textContent = "Entrar"; }
  });
  $("loginEsqueci").addEventListener("click", async () => {
    const email = $("loginEmail").value.trim();
    if (!email) { erroLogin("Escreva seu e-mail no campo acima e toque de novo em \"Esqueci minha senha\"."); return; }
    erroLogin("");
    const { error } = await sb.auth.resetPasswordForEmail(email, LINK ? { redirectTo: LINK } : undefined);
    if (error) { erroLogin(P.msgErro(error)); return; }
    $("loginAviso").textContent = `Se ${email} tiver acesso, chega um e-mail com o link para criar uma senha nova. Confira também o spam.`;
    $("loginAviso").hidden = false;
  });
  sb.auth.onAuthStateChange((ev) => {
    if (ev === "PASSWORD_RECOVERY") { mostrar("loginView"); $("loginForm").hidden = true; $("novaSenhaForm").hidden = false; }
  });
  $("novaSenhaForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const a = $("novaSenha1").value, b = $("novaSenha2").value, er = $("novaSenhaErro");
    er.hidden = true;
    if (a.length < 6) { er.textContent = "A senha precisa de pelo menos 6 caracteres."; er.hidden = false; return; }
    if (a !== b) { er.textContent = "As duas senhas não são iguais."; er.hidden = false; return; }
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) { er.textContent = P.msgErro(error); er.hidden = false; return; }
    $("novaSenhaForm").hidden = true; $("loginForm").hidden = false;
    try { history.replaceState(null, "", location.pathname); } catch { /* */ }
    P.toast("Senha nova salva.");
    await entrar();
  });

  // solta tudo da empresa aberta (dados, tela, tempo real) antes de abrir outra ou sair
  function fecharEmpresa() {
    abertura++; clearTimeout(timerRt); pendenteRt = false;
    if (canal) { sb.removeChannel(canal); canal = null; }
    document.querySelectorAll("dialog[open]").forEach((d) => { d.close(); d.remove(); });
    P.dados = {}; indexar(); P.estado.perm = {}; P.estado.equipe = []; P.estado.param = null; P.estado.pagina = "hoje"; P.estado.irDepois = null; P.estado.carregando = false;
    $("menu").innerHTML = ""; $("paginas").innerHTML = ""; $("nomeUsuario").textContent = "";
    document.dispatchEvent(new CustomEvent("skl-proc-fechou")); // cada módulo solta o que guardou desta empresa
  }
  async function sair() {
    fecharEmpresa();
    await sb.auth.signOut({ scope: "local" }).catch(() => {});
    P.estado.usuario = null; P.estado.escritorio = null;
    try { sessionStorage.removeItem("skl_proc_vitrine_aberto"); } catch { /* */ }
    document.dispatchEvent(new CustomEvent("skl-proc-saiu"));
    mostrar("loginView");
  }
  P.sair = sair;
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-acao]")?.dataset.acao;
    if (a === "sair") sair();
    if (a === "reabrir" && P.estado.escritorio) abrirEscritorio(P.estado.escritorio);
    if (a === "trocar") { fecharEmpresa(); P.estado.escritorio = null; gravarLocal("skl_proc_escritorio", ""); try { sessionStorage.removeItem("skl_proc_vitrine_aberto"); } catch { /* */ } mostrarEscolha(); }
  });

  async function entrar() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { mostrar("loginView"); return; }
    P.estado.usuario = session.user;
    const { data, error } = await sb.from("proc_escritorio_usuarios")
      .select("escritorio_id, papel, proc_escritorios(id, nome, slug, ativo, config, funcoes, cidade, uf, cnpj)")
      .eq("usuario_id", session.user.id).eq("ativo", true);
    if (error) {
      if (/fetch|network|Failed/i.test(error.message)) { erroLogin("Sem conexão com o servidor. Tentando de novo…"); mostrar("loginView"); setTimeout(entrar, 8000); return; }
      erroLogin(error.message); mostrar("loginView"); return;
    }
    const todos = (data || []).filter((r) => r.proc_escritorios && r.proc_escritorios.ativo !== false)
      .map((r) => ({ ...r.proc_escritorios, papel: r.papel }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    // versão própria: só o escritório dela; versão geral: esconde quem tem link/programa próprio (config.link_proprio)
    P.estado.escritorios = SO_ESCRITORIO ? todos.filter((x) => x.slug === SO_ESCRITORIO)
      : todos.filter((x) => !x.config?.link_proprio);
    if (!P.estado.escritorios.length) {
      const proprio = !SO_ESCRITORIO && todos.find((x) => x.config?.link_proprio);
      erroLogin(proprio ? `O ${proprio.nome} tem endereço próprio: ${proprio.config.link_proprio}`
        : P.rot("Seu login não tem acesso a nenhum escritório neste sistema."));
      await sb.auth.signOut({ scope: "local" }); mostrar("loginView"); return;
    }
    // link com vários sistemas (vitrine): a cada entrada mostra a escolha; só reabre direto o que já foi escolhido nesta aba (recarregar)
    let escolhidoNaAba = ""; try { escolhidoNaAba = sessionStorage.getItem("skl_proc_vitrine_aberto") || ""; } catch { /* */ }
    const guardado = P.estado.escritorios.find((x) => x.id === lerLocal("skl_proc_escritorio") && (!CFG.vitrine || x.id === escolhidoNaAba));
    if (guardado || P.estado.escritorios.length === 1) await abrirEscritorio(guardado || P.estado.escritorios[0]);
    else mostrarEscolha();
  }
  function mostrarEscolha() {
    $("escolhaLista").innerHTML = P.escolhaVitrine?.(P.estado.escritorios) || P.estado.escritorios.map((x) =>
      `<button type="button" data-esc="${esc(x.id)}"><strong>${esc(x.nome)}</strong><br><small>${esc(P.R.papel[x.papel] || x.papel)}</small></button>`).join("");
    mostrar("escolhaView");
  }
  $("escolhaLista").addEventListener("click", (e) => {
    const x = P.estado.escritorios.find((y) => y.id === e.target.closest("[data-esc]")?.dataset.esc);
    if (x) abrirEscritorio(x);
  });
  P.recarregarEquipe = async () => {
    const vez = abertura;
    const { data, error } = await sb.rpc("proc_equipe", { p_escritorio: P.estado.escritorio.id });
    if (vez !== abertura) return;
    if (error) throw error;
    P.estado.equipe = data || [];
  };
  async function abrirEscritorio(x) {
    if (P.aplicarSegmento && P.aplicarSegmento(x) === false) return; // troca de segmento: a página recarrega
    // nome, cores, menu, dados e permissões mudam juntos: o menu só aparece com tudo carregado
    fecharEmpresa(); const vez = abertura;
    P.estado.escritorio = x; P.estado.carregando = true;
    P.prepararMarca?.(x);
    gravarLocal("skl_proc_escritorio", x.id);
    try { sessionStorage.setItem("skl_proc_vitrine_aberto", x.id); } catch { /* */ }
    $("tituloPagina").textContent = "Abrindo…";
    $("botaoTrocar").hidden = P.estado.escritorios.length < 2;
    $("paginas").innerHTML = P.vazio("Carregando…");
    mostrar("appView");
    try {
      const { data: perm, error } = await sb.rpc("proc_minhas_permissoes", { p_escritorio: x.id });
      if (vez !== abertura) return;
      if (error) throw error;
      P.estado.perm = perm || {};
      await P.recarregarEquipe(); if (vez !== abertura) return;
      await P.carregar(); if (vez !== abertura) return;
    } catch (e) {
      if (vez !== abertura) return;
      $("tituloPagina").textContent = "Não abriu";
      $("paginas").innerHTML = `${P.vazio("Não carregou os dados: " + P.msgErro(e))}<p class="acoes"><button type="button" class="botao-principal" data-acao="reabrir">Tentar de novo</button></p>`;
      return;
    }
    const eu = P.estado.equipe.find((u) => u.usuario_id === P.estado.usuario.id);
    $("nomeUsuario").textContent = `${eu?.nome || P.estado.usuario.email} · ${P.R.papel[P.estado.perm.papel] || ""}`;
    montarMenu();
    ligarTempoReal();
    const [ pg, prm ] = P.estado.irDepois || [ "hoje", null ];
    P.estado.carregando = false; P.estado.irDepois = null;
    P.ir(pg, prm);
    document.dispatchEvent(new CustomEvent("skl-proc-entrou"));
    // aberto por um alerta do celular (…/?projeto=<id>): vai direto ao processo
    try {
      const pid = new URLSearchParams(location.search).get("projeto");
      if (pid && P.porId("projetos", pid)) { P.abrirProjeto(pid); history.replaceState(history.state, "", location.pathname); }
    } catch { /* file: */ }
  }
  P.iniciar = async () => {
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (location.hash.includes("type=recovery")) return; // a tela de nova senha aparece pelo evento PASSWORD_RECOVERY
      if (session) await entrar(); else mostrar("loginView");
    } catch { mostrar("loginView"); }
  };
})();
