// SKL Processos e Gestão — ramo Academia: MODALIDADES.
// Cada academia cadastra as modalidades que oferece (musculação, cross training, corrida/endurance, lutas com graduação,
// ciclismo indoor, dança...). O "tipo" escolhe as ferramentas do professor:
//   cross     → WOD do dia (For Time, AMRAP, EMOM...), resultado com RX ou adaptado, ranking e recordes pessoais (PR);
//   endurance → treinos, provas e testes com distância, tempo, ritmo (pace), zona e esforço percebido; volume por semana;
//   luta      → faixas/graus editáveis, quem está apto a graduar (tempo, aulas e idade) e histórico de graduações;
//   bike      → sala com as bikes numeradas (o aluno escolhe a bike ao reservar);
//   danca     → frequência e ritmos.
// Desempenho NÃO é dado de saúde (sem frequência cardíaca/pressão): a equipe toda vê. Graduação passa por proc_acad_graduar.
(() => {
  "use strict";
  const P = window.SKLProc; if (!P) return;
  const { esc } = P;
  const ativo = () => !!P.segAcademia?.();
  const D = (n) => P.dados[n] || [];
  const hoje = () => P.hojeISO();
  const eu = () => P.estado.usuario?.id;
  const podeEditar = () => P.pode("editar_processos");
  const podeConfig = () => P.pode("configurar");

  const TIPOS = {
    musculacao: [ "🏋️", "Musculação", "Ficha de treino individual (aba Treino do aluno)." ],
    cross: [ "🔥", "Cross training / funcional", "WOD do dia, resultado RX ou adaptado, ranking e recordes pessoais (PR)." ],
    endurance: [ "🏃", "Corrida e endurance", "Treinos, provas e testes com distância, tempo, ritmo e zona de treino." ],
    luta: [ "🥋", "Luta com graduação", "Faixas e graus, quem está apto a graduar e o histórico." ],
    bike: [ "🚴", "Ciclismo indoor (bike)", "Sala com bikes numeradas: o aluno escolhe a bike ao reservar." ],
    danca: [ "💃", "Dança fitness / ritmos", "Aulas coletivas, frequência e ritmos." ],
    outra: [ "⭐", "Outra modalidade", "Pilates, yoga, natação, funcional... com turmas e registros simples." ],
  };
  const FORMATOS = { for_time: "For Time (contra o relógio)", amrap: "AMRAP (máximo de rounds no tempo)", emom: "EMOM (a cada minuto)", tabata: "Tabata", chipper: "Chipper (lista longa)", forca: "Força / carga", outro: "Outro" };
  const PONTUACAO = { tempo: "Tempo (menor vence)", rounds: "Rounds + repetições (maior vence)", carga: "Carga em kg (maior vence)", reps: "Repetições (maior vence)", nenhuma: "Sem ranking" };
  const TIPO_REG = { pr: "Recorde pessoal", wod: "WOD", treino: "Treino", prova: "Prova", teste: "Teste", graduacao: "Graduação", aula: "Aula" };
  const ZONAS_PADRAO = [ { z: "Z1", nome: "Regenerativo" }, { z: "Z2", nome: "Base aeróbica" }, { z: "Z3", nome: "Moderado" }, { z: "Z4", nome: "Limiar" }, { z: "Z5", nome: "Máximo" } ];

  // modelos para a modalidade nova (a academia edita depois). Tempos/idades das faixas: confira com a federação.
  const MODELOS = {
    jiujitsu: { nome: "Jiu-jitsu", tipo: "luta", cor: "#7C3AED", descricao: "Faixas e graus do adulto (modelo IBJJF: confira a versão vigente da federação).", graduacoes: [
      { nome: "Branca", cor: "#FFFFFF", graus: 4, meses_grau: 3, meses_min: 12, aulas_min: 30 }, { nome: "Azul", cor: "#1D4ED8", graus: 4, meses_grau: 6, meses_min: 24, aulas_min: 40, idade_min: 16 },
      { nome: "Roxa", cor: "#7C3AED", graus: 4, meses_grau: 4, meses_min: 18, aulas_min: 40, idade_min: 16 }, { nome: "Marrom", cor: "#78350F", graus: 4, meses_grau: 3, meses_min: 12, aulas_min: 40, idade_min: 18 },
      { nome: "Preta", cor: "#111827", graus: 6, meses_grau: 36, meses_min: 0, aulas_min: 0, idade_min: 19 } ] },
    jiujitsu_infantil: { nome: "Jiu-jitsu kids", tipo: "luta", cor: "#9333EA", descricao: "Faixas infantis (4 a 15 anos). Modelo: confira a tabela da federação.", graduacoes: [
      { nome: "Branca", cor: "#FFFFFF", graus: 4, meses_grau: 2, meses_min: 6, aulas_min: 24 }, { nome: "Cinza", cor: "#9CA3AF", graus: 4, meses_grau: 3, meses_min: 12, aulas_min: 30 },
      { nome: "Amarela", cor: "#FACC15", graus: 4, meses_grau: 3, meses_min: 12, aulas_min: 30, idade_min: 7 }, { nome: "Laranja", cor: "#F97316", graus: 4, meses_grau: 3, meses_min: 12, aulas_min: 30, idade_min: 10 },
      { nome: "Verde", cor: "#16A34A", graus: 4, meses_grau: 3, meses_min: 12, aulas_min: 30, idade_min: 13 } ] },
    muaythai: { nome: "Muay Thai", tipo: "luta", cor: "#DC2626", descricao: "Graduação por kruang (prajied). Modelo editável: confira a tabela da sua federação.", graduacoes: [
      [ "Branco", "#FFFFFF" ], [ "Branco e vermelho", "#FFFFFF", "#DC2626" ], [ "Vermelho", "#DC2626" ], [ "Vermelho e azul-claro", "#DC2626", "#7DD3FC" ], [ "Azul-claro", "#7DD3FC" ],
      [ "Azul-claro e azul-escuro", "#7DD3FC", "#1E3A8A" ], [ "Azul-escuro", "#1E3A8A" ], [ "Azul-escuro e preto", "#1E3A8A", "#111827" ], [ "Preto", "#111827" ],
      [ "Preto e branco", "#111827", "#FFFFFF" ], [ "Preto, branco e vermelho", "#111827", "#DC2626" ] ].map(([ nome, cor, cor2 ], i) => ({ nome, cor, cor2, graus: 0, meses_min: [ 3, 4, 6, 6, 8, 8, 12, 12, 24, 36, 0 ][i], aulas_min: [ 24, 30, 40, 40, 50, 50, 60, 60, 0, 0, 0 ][i] })) },
    cross: { nome: "Cross training", tipo: "cross", cor: "#EA580C", descricao: "WOD do dia, versões RX e adaptada, recordes pessoais.", config: {
      movimentos: [ "Back squat", "Front squat", "Deadlift", "Clean", "Clean & jerk", "Snatch", "Push press", "Strict press", "Bench press", "Overhead squat", "Thruster", "Pull-up (máx. seguidas)" ],
      benchmarks: [ { nome: "Fran", formato: "for_time", pontuacao: "tempo", descricao: "21-15-9 repetições, contra o relógio: thruster (43/29 kg) e barra fixa." },
        { nome: "Cindy", formato: "amrap", pontuacao: "rounds", descricao: "AMRAP 20 min: 5 barras fixas, 10 flexões, 15 agachamentos livres." },
        { nome: "Grace", formato: "for_time", pontuacao: "tempo", descricao: "30 clean & jerk (61/43 kg), contra o relógio." },
        { nome: "Helen", formato: "for_time", pontuacao: "tempo", descricao: "3 rounds: 400 m de corrida, 21 kettlebell swings (24/16 kg), 12 barras fixas." },
        { nome: "Karen", formato: "for_time", pontuacao: "tempo", descricao: "150 wall balls (9/6 kg), contra o relógio." },
        { nome: "Murph", formato: "for_time", pontuacao: "tempo", descricao: "1,6 km de corrida, 100 barras, 200 flexões, 300 agachamentos, 1,6 km de corrida." } ] } },
    endurance: { nome: "Corrida e endurance", tipo: "endurance", cor: "#0D9488", descricao: "Treinos, provas e testes com distância, tempo, ritmo (pace) e zona.", config: {
      esportes: [ "Corrida", "Ciclismo", "Natação", "Triatlo" ], provas: [ "5 km", "10 km", "21 km", "42 km" ],
      zonas: [ { z: "Z1", nome: "Regenerativo", txt: "bem leve, conversa fácil" }, { z: "Z2", nome: "Base aeróbica", txt: "confortável, ainda dá para conversar" }, { z: "Z3", nome: "Moderado", txt: "frases curtas" },
        { z: "Z4", nome: "Limiar", txt: "forte, só palavras soltas" }, { z: "Z5", nome: "Máximo", txt: "tiros curtos, sem falar" } ] } },
    bike: { nome: "Ciclismo indoor", tipo: "bike", cor: "#CA8A04", descricao: "Aula de bike com música, em grupo. O aluno escolhe a bike ao reservar.", config: { lugares: 12 } },
    danca: { nome: "Dança fitness", tipo: "danca", cor: "#DB2777", descricao: "Aula de ritmos com coreografias simples.", config: { ritmos: [ "Funk", "Axé", "Sertanejo", "Pop", "Ritmos latinos", "Forró" ] } },
    musculacao: { nome: "Musculação", tipo: "musculacao", cor: "#2563EB", descricao: "Treino com ficha individual montada pelo professor." },
    outra: { nome: "", tipo: "outra", cor: "#0891B2", descricao: "" },
  };
  const NOME_MODELO = { cross: "Cross training", endurance: "Corrida e endurance", jiujitsu: "Jiu-jitsu (adulto, faixas IBJJF)", jiujitsu_infantil: "Jiu-jitsu kids (faixas infantis)",
    muaythai: "Muay Thai (kruang)", bike: "Ciclismo indoor (bike com música)", danca: "Dança fitness (ritmos)", musculacao: "Musculação", outra: "Outra (em branco)" };

  // ---------------- utilidades ----------------
  const mods = () => D("acad_modalidades").slice().sort((a, b) => (b.ativo - a.ativo) || a.nome.localeCompare(b.nome, "pt-BR"));
  const modDe = (id) => P.porId("acad_modalidades", id);
  const pessoaDe = (a) => P.porId("pessoas", a?.pessoa_id) || {};
  const nomeDe = (a) => pessoaDe(a).nome || "—";
  const curto = (a) => { const p = pessoaDe(a); return p.apelido || (p.nome || "").split(" ").slice(0, 2).join(" "); };
  const matriculasDa = (m) => D("acad_aluno_modalidades").filter((x) => x.modalidade_id === m.id && x.ativo);
  const matriculasDo = (a) => D("acad_aluno_modalidades").filter((x) => x.aluno_id === a.id && x.ativo);
  const turmasDa = (m) => D("acad_turmas").filter((t) => t.modalidade_id === m.id && t.ativo);
  const regs = (f) => D("acad_desempenho").filter(f).sort((x, y) => y.data.localeCompare(x.data) || String(y.created_at).localeCompare(String(x.created_at)));
  const chip = (t, cls = "") => `<span class="ac-chip ${cls}">${esc(t)}</span>`;
  const num = (v, c = 1) => v == null || v === "" || Number.isNaN(Number(v)) ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c });
  const idade = (nasc) => { if (!nasc) return null; const d = new Date(nasc + "T12:00:00"), h = new Date(); let i = h.getFullYear() - d.getFullYear();
    if (h.getMonth() < d.getMonth() || (h.getMonth() === d.getMonth() && h.getDate() < d.getDate())) i--; return i; };
  const mesesEntre = (de, ate) => { if (!de) return 0; const a = new Date(de + "T12:00:00"), b = new Date(ate + "T12:00:00");
    let m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); if (b.getDate() < a.getDate()) m--; return Math.max(0, m); };
  // tempo: segundos ↔ "m:ss" / "h:mm:ss"
  const tempoTxt = (s) => { if (s == null || s === "") return "—"; s = Math.round(Number(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`; };
  const lerTempo = (t) => { const p = String(t || "").trim().replace(",", ".").split(":").map(Number); if (!p.length || p.some((x) => Number.isNaN(x))) return null;
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 60; };
  const paceTxt = (s) => s ? `${tempoTxt(s)}/km` : "—";
  const icone = (m) => (TIPOS[m?.tipo] || TIPOS.outra)[0];
  const linkBase = () => P.LINK || location.origin + location.pathname.replace(/[^/]*$/, "");

  // faixa (cinto) desenhada: cor principal, ponta da segunda cor e os graus (listras brancas na ponta preta)
  function faixaHtml(g, grau = 0, grande = false) {
    if (!g) return `<span class="ac-faixa vazia ${grande ? "grande" : ""}" title="sem graduação"></span>`;
    const ponta = (g.graus || 0) > 0 || g.cor2;
    return `<span class="ac-faixa ${grande ? "grande" : ""}" data-cor="${esc(g.cor || "#ddd")}" title="${esc(g.nome)}${grau ? ` · ${grau}º grau` : ""}">${ponta
      ? `<i class="ac-faixa-ponta" data-cor="${esc(g.cor2 || (g.cor === "#111827" ? "#B91C1C" : "#111827"))}">${Array.from({ length: grau || 0 }, () => "<b></b>").join("")}</i>` : ""}</span>`;
  }
  const gradTxt = (m, am) => { const g = m.graduacoes?.[am.graduacao]; return g ? `${g.nome}${am.grau ? ` · ${am.grau}º grau` : ""}` : "Sem graduação"; };

  // presenças do aluno nas turmas da modalidade desde uma data (a tela guarda só os últimos 120 dias de reservas)
  function aulasDesde(m, alunoId, desde) {
    const ts = new Set(turmasDa(m).map((t) => t.id).concat(D("acad_turmas").filter((t) => t.modalidade_id === m.id).map((t) => t.id)));
    return D("acad_reservas").filter((r) => r.aluno_id === alunoId && ts.has(r.turma_id) && r.situacao === "presente" && (!desde || r.data >= desde)).length;
  }
  const JANELA = 120;
  // próximo passo de graduação e se já cumpre os critérios
  function proximoPasso(m, am) {
    const gs = m.graduacoes || []; if (!gs.length) return null;
    const atual = am.graduacao == null ? null : gs[am.graduacao];
    let alvo, grau, meses, rotulo, idadeMin;
    if (atual && am.grau < (atual.graus || 0)) { alvo = am.graduacao; grau = am.grau + 1; meses = atual.meses_grau || 0; rotulo = `${atual.nome} · ${grau}º grau`; }
    else { alvo = am.graduacao == null ? 0 : am.graduacao + 1; if (alvo >= gs.length) return { fim: true }; grau = 0; meses = atual ? atual.meses_min || 0 : 0; rotulo = gs[alvo].nome; idadeMin = gs[alvo].idade_min; }
    const desde = am.graduado_em || am.desde;
    const mesesFeitos = mesesEntre(desde, hoje());
    const aulasMin = atual ? atual.aulas_min || 0 : 0;
    const aulas = aulasDesde(m, am.aluno_id, desde);
    const janelaCurta = desde && P.diasAte(desde) < -JANELA;
    const a = P.porId("acad_alunos", am.aluno_id); const id = idade(a?.nascimento);
    const okTempo = mesesFeitos >= meses, okAulas = !aulasMin || aulas >= aulasMin || janelaCurta && aulas >= aulasMin * 0.5, okIdade = !idadeMin || (id != null && id >= idadeMin);
    return { alvo, grau, rotulo, meses, mesesFeitos, aulasMin, aulas, janelaCurta, idadeMin, idade: id, okTempo, okAulas, okIdade, apto: okTempo && okAulas && okIdade, g: gs[alvo] };
  }

  // ======================================================================
  // LISTA DE MODALIDADES
  // ======================================================================
  function destaque(m) {
    const ms = matriculasDa(m); const h = hoje();
    if (m.tipo === "cross") { const w = D("acad_wods").find((x) => x.modalidade_id === m.id && x.data === h);
      return w ? `🔥 WOD de hoje: <b>${esc(w.titulo)}</b> · ${regs((r) => r.wod_id === w.id).length} resultado(s)` : "Sem WOD lançado hoje"; }
    if (m.tipo === "luta") { const aptos = ms.filter((am) => proximoPasso(m, am)?.apto).length; return aptos ? `🎖️ <b>${aptos}</b> apto(s) a graduar` : "Ninguém apto a graduar agora"; }
    if (m.tipo === "endurance") { const km = regs((r) => r.modalidade_id === m.id && [ "treino", "prova", "teste" ].includes(r.tipo) && r.data >= P.somarDias(h, -6))
      .reduce((s, r) => s + Number(r.dados?.distancia_km || 0), 0); return `🏃 <b>${num(km, 1)} km</b> registrados nos últimos 7 dias`; }
    if (m.tipo === "bike") { const t = turmasDa(m).find((x) => x.lugares); return t ? `🚴 ${t.lugares} bikes na sala · escolha de bike na reserva` : "Defina as bikes numeradas na turma"; }
    if (m.tipo === "danca" || m.tipo === "outra") { const pres = D("acad_reservas").filter((r) => turmasDa(m).some((t) => t.id === r.turma_id) && r.situacao === "presente" && r.data >= P.somarDias(h, -29)).length;
      return `📅 <b>${pres}</b> presenças nos últimos 30 dias`; }
    return "Ficha de treino individual";
  }
  function paginaLista(el) {
    const lista = mods();
    el.innerHTML = `<div class="ac ac-pagina">
      <div class="ac-barra"><span class="ac-sub">Cada modalidade tem as próprias turmas, alunos e o que o professor registra (WOD, faixas, treinos de corrida…).</span><span class="espaco"></span>
        ${podeConfig() ? `<button type="button" class="botao-principal" data-a="nova">+ Modalidade</button>` : ""}</div>
      ${lista.length ? `<div class="ac-mods">${lista.map((m) => { const ms = matriculasDa(m); const ts = turmasDa(m);
        return `<button type="button" class="ac-mod ${m.ativo ? "" : "inativo"}" data-mod="${m.id}" data-borda="${esc(m.cor || "#999")}">
          <div class="ac-mod-cab"><span class="ac-mod-ic" data-cor="${esc(m.cor || "#999")}">${icone(m)}</span><div><strong>${esc(m.nome)}</strong><small>${esc((TIPOS[m.tipo] || TIPOS.outra)[1])}</small></div></div>
          <div class="ac-chips">${chip(`${ms.length} aluno${ms.length === 1 ? "" : "s"}`, "escuro")}${chip(`${ts.length} turma${ts.length === 1 ? "" : "s"}`)}${m.graduacoes?.length ? chip(`${m.graduacoes.length} graduações`, "roxo") : ""}${!m.ativo ? chip("desativada") : ""}</div>
          <p class="ac-sub">${destaque(m)}</p></button>`; }).join("")}</div>`
        : `<div class="ac-vazio">Nenhuma modalidade ainda.${podeConfig() ? " Toque em “+ Modalidade” e escolha um modelo pronto (Jiu-jitsu, Muay Thai, Cross training, Corrida, Bike, Dança…)." : ""}</div>`}</div>`;
    el.onclick = (e) => {
      const m = e.target.closest("[data-mod]"); if (m) return P.ir("modalidades", { mod: m.dataset.mod });
      if (e.target.closest('[data-a="nova"]')) return novaModalidade();
    };
  }
  async function novaModalidade() {
    let escolhido = null;
    await P.form({ titulo: "Nova modalidade", subtitulo: "Comece por um modelo: dá para mudar tudo depois (nome, cor, faixas, movimentos…).", campos: [
      { id: "modelo", rotulo: "Modelo", tipo: "select", vazio: false, opcoes: Object.entries(NOME_MODELO) },
      { id: "nome", rotulo: "Nome (em branco = o do modelo)" } ],
      valores: { modelo: "cross" }, salvarTexto: "Continuar",
      aoSalvar: (v) => { escolhido = v; return true; } });
    if (!escolhido) return;
    const mo = MODELOS[escolhido.modelo];
    const r = await P.salvar("acad_modalidades", { nome: (escolhido.nome || "").trim() || mo.nome || "Nova modalidade", tipo: mo.tipo, cor: mo.cor, descricao: mo.descricao,
      graduacoes: mo.graduacoes || [], config: mo.config || {}, ativo: true });
    P.toast("Modalidade criada. Confira as configurações.");
    P.ir("modalidades", { mod: r.id, aba: "config" });
  }

  // ======================================================================
  // UMA MODALIDADE
  // ======================================================================
  const abaMod = {}; const estado = { dataWod: null, movPr: "", alunoEnd: "", turmaBike: "", diaBike: "" };
  function abasDe(m) {
    const a = [ [ "alunos", "👥 Alunos" ] ];
    if (m.tipo === "cross") a.unshift([ "wod", "🔥 WOD do dia" ]), a.push([ "pr", "🏆 Recordes (PR)" ]);
    if (m.tipo === "endurance") a.push([ "treinos", "🏃 Treinos e provas" ], [ "volume", "📊 Volume semanal" ]);
    if (m.tipo === "luta") a.unshift([ "graduar", "🎖️ Graduações" ]), a.push([ "historico", "📜 Histórico" ]);
    if (m.tipo === "bike") a.unshift([ "sala", "🚴 Sala e bikes" ]);
    if (m.tipo === "danca" || m.tipo === "outra" || m.tipo === "bike") a.push([ "frequencia", "📅 Frequência" ]);
    a.push([ "turmas", "🗓️ Turmas" ]);
    if (podeConfig()) a.push([ "config", "⚙️ Configurar" ]);
    return a;
  }
  function paginaMod(el, m, abaPedida) {
    if (abaPedida) abaMod[m.id] = abaPedida;
    const abas = abasDe(m); let aba = abaMod[m.id]; if (!abas.some(([ k ]) => k === aba)) aba = abas[0][0];
    const ms = matriculasDa(m);
    el.innerHTML = `<div class="ac ac-pagina">
      <button type="button" class="ac-voltar" data-a="voltar">← Modalidades</button>
      <section class="ac-hero ac-mod-hero" data-cor="${esc(m.cor || "#1B1F3B")}">
        <div class="ac-hero-topo"><span class="ac-mod-ic grande">${icone(m)}</span><div><h2>${esc(m.nome)}</h2>
          <div class="ac-hero-sub">${esc((TIPOS[m.tipo] || TIPOS.outra)[1])} · ${ms.length} aluno${ms.length === 1 ? "" : "s"} · ${turmasDa(m).length} turma(s)</div>
          ${m.descricao ? `<div class="ac-hero-sub">${esc(m.descricao)}</div>` : ""}</div></div>
      </section>
      <nav class="ac-abas">${abas.map(([ k, t ]) => `<button type="button" data-aba="${k}" class="${k === aba ? "ativo" : ""}">${esc(t)}</button>`).join("")}</nav>
      <div id="acModAba"></div></div>`;
    const alvo = el.querySelector("#acModAba");
    ({ alunos: abaAlunos, wod: abaWod, pr: abaPr, treinos: abaTreinos, volume: abaVolume, graduar: abaGraduar, historico: abaHistorico,
      sala: abaSala, frequencia: abaFrequencia, turmas: abaTurmas, config: abaConfig }[aba] || abaAlunos)(alvo, m);
    el.onclick = (e) => {
      const ab = e.target.closest("[data-aba]"); if (ab) { abaMod[m.id] = ab.dataset.aba; return paginaMod(el, modDe(m.id), null); }
      if (e.target.closest('[data-a="voltar"]')) return P.ir("modalidades");
    };
  }

  // ---------- alunos ----------
  function abaAlunos(alvo, m) {
    const ms = matriculasDa(m).map((am) => ({ am, a: P.porId("acad_alunos", am.aluno_id) })).filter((x) => x.a)
      .sort((x, y) => (y.am.graduacao ?? -1) - (x.am.graduacao ?? -1) || y.am.grau - x.am.grau || nomeDe(x.a).localeCompare(nomeDe(y.a), "pt-BR"));
    alvo.innerHTML = `<div class="ac-barra"><span class="ac-sub">${ms.length} aluno(s) nesta modalidade.</span><span class="espaco"></span>
      ${podeEditar() ? `<button type="button" class="botao-principal" data-x="incluir">+ Incluir aluno</button>` : ""}</div>
      ${ms.length ? `<div class="ac-cartao tabela-rol"><table class="tabela"><thead><tr><th>Aluno</th>${m.graduacoes?.length ? "<th>Graduação</th>" : "<th>Categoria</th>"}<th>Desde</th><th>Aulas (30 dias)</th><th>Último registro</th><th></th></tr></thead><tbody>
        ${ms.map(({ am, a }) => { const ult = regs((r) => r.aluno_id === a.id && r.modalidade_id === m.id)[0];
          const aulas30 = aulasDesde(m, a.id, P.somarDias(hoje(), -29));
          return `<tr><td><button type="button" class="link-botao" data-aluno="${a.id}"><strong>${esc(nomeDe(a))}</strong></button>${am.objetivo ? `<br><small class="ac-sub">🎯 ${esc(am.objetivo)}</small>` : ""}</td>
            <td>${m.graduacoes?.length ? `${faixaHtml(m.graduacoes[am.graduacao], am.grau)} ${esc(gradTxt(m, am))}` : esc(am.categoria || "—")}</td>
            <td>${esc(P.dataBR(am.desde))}</td><td>${aulas30}</td><td>${ult ? `${esc(TIPO_REG[ult.tipo])} · ${esc(P.dataBR(ult.data))}` : "—"}</td>
            <td>${podeEditar() ? `<button type="button" class="link-botao" data-x="editar" data-id="${am.id}">editar</button>` : ""}</td></tr>`; }).join("")}</tbody></table></div>`
      : `<p class="ac-vazio">Nenhum aluno nesta modalidade ainda.</p>`}`;
    alvo.onclick = (e) => {
      const al = e.target.closest("[data-aluno]"); if (al) return P.ir("alunos", { aluno: al.dataset.aluno, aba: "modalidades" });
      const b = e.target.closest("[data-x]"); if (!b) return;
      if (b.dataset.x === "incluir") return formMatricula(m, null);
      if (b.dataset.x === "editar") return formMatricula(m, P.porId("acad_aluno_modalidades", b.dataset.id));
    };
  }
  async function formMatricula(m, am, alunoFixo) {
    const ja = new Set(matriculasDa(m).map((x) => x.aluno_id));
    const alunos = D("acad_alunos").filter((a) => [ "ativo", "experimental" ].includes(a.situacao) && (!ja.has(a.id) || a.id === am?.aluno_id))
      .sort((x, y) => nomeDe(x).localeCompare(nomeDe(y), "pt-BR")).map((a) => [ a.id, nomeDe(a) ]);
    const gs = m.graduacoes || [];
    const campos = [
      ...(am || alunoFixo ? [] : [ { id: "aluno_id", rotulo: "Aluno", tipo: "select", obrig: true, opcoes: alunos } ]),
      { id: "desde", rotulo: "Na modalidade desde", tipo: "date" },
      ...(gs.length ? [ { id: "graduacao", rotulo: "Graduação atual", tipo: "select", opcoes: gs.map((g, i) => [ String(i), g.nome ]), ajuda: am ? "Para graduar com registro no histórico, use a aba Graduações." : "" },
        { id: "grau", rotulo: "Grau", tipo: "number", passo: "1" }, { id: "graduado_em", rotulo: "Graduado em", tipo: "date" } ]
        : [ { id: "categoria", rotulo: m.tipo === "cross" ? "Categoria (RX / Adaptado)" : m.tipo === "endurance" ? "Esporte principal" : "Nível / categoria" } ]),
      { id: "objetivo", rotulo: m.tipo === "endurance" ? "Prova-alvo / objetivo" : "Objetivo" },
      { id: "observacoes", rotulo: "Observações", tipo: "textarea" },
      ...(am ? [ { id: "ativo", rotulo: "Situação", tipo: "checkbox", texto: "Ativo nesta modalidade" } ] : []),
    ];
    await P.form({ titulo: am ? "Aluno na modalidade" : "Incluir aluno", subtitulo: m.nome + (am ? " · " + nomeDe(P.porId("acad_alunos", am.aluno_id)) : ""), campos,
      valores: am ? { ...am, graduacao: am.graduacao == null ? "" : String(am.graduacao) } : { desde: hoje(), aluno_id: alunoFixo || "", graduacao: gs.length ? "0" : "", grau: 0, graduado_em: hoje() },
      aoSalvar: (v) => {
        const g = v.graduacao === "" || v.graduacao == null ? null : Number(v.graduacao);
        if (g != null && Number(v.grau || 0) > (gs[g]?.graus || 0)) throw new Error(`A faixa ${gs[g].nome} vai até ${gs[g].graus || 0} grau(s).`);
        return P.salvar("acad_aluno_modalidades", { ...v, aluno_id: am?.aluno_id || alunoFixo || v.aluno_id, modalidade_id: m.id, graduacao: gs.length ? g : null,
          grau: Number(v.grau || 0), id: am?.id, version: am?.version });
      },
    });
    P.redesenhar();
  }

  // ---------- cross: WOD do dia ----------
  function abaWod(alvo, m) {
    const dia = estado.dataWod || hoje();
    const ws = D("acad_wods").filter((w) => w.modalidade_id === m.id && w.data === dia);
    const recentes = D("acad_wods").filter((w) => w.modalidade_id === m.id && w.data !== dia).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 6);
    alvo.innerHTML = `<div class="ac-barra"><button type="button" class="botao" data-x="ant">‹</button><strong>${dia === hoje() ? "Hoje" : esc(P.dataBR(dia))}</strong>
        <button type="button" class="botao" data-x="prox">›</button>${dia !== hoje() ? `<button type="button" class="link-botao" data-x="hoje">hoje</button>` : ""}<span class="espaco"></span>
        ${podeEditar() ? `<button type="button" class="botao-principal" data-x="novoWod">+ WOD</button>` : ""}</div>
      ${ws.length ? ws.map((w) => wodCartao(m, w)).join("") : `<p class="ac-vazio">Nenhum WOD neste dia.${podeEditar() ? " Toque em “+ WOD” (dá para começar de um benchmark: Fran, Cindy, Murph…)." : ""}</p>`}
      ${recentes.length ? `<div class="ac-cartao"><h3>WODs recentes</h3><ul class="ac-atencao">${recentes.map((w) => `<li class="clicavel" data-dia="${w.data}"><span class="ac-ic">🔥</span><div><strong>${esc(w.titulo)}</strong><div class="ac-sub">${esc(P.dataBR(w.data))} · ${esc(FORMATOS[w.formato])} · ${regs((r) => r.wod_id === w.id).length} resultado(s)</div></div></li>`).join("")}</ul></div>` : ""}`;
    alvo.onclick = (e) => {
      const b = e.target.closest("[data-x]"); const dd = e.target.closest("[data-dia]");
      if (dd) { estado.dataWod = dd.dataset.dia; return abaWod(alvo, m); }
      if (!b) return;
      const op = b.dataset.x;
      if (op === "ant") { estado.dataWod = P.somarDias(dia, -1); return abaWod(alvo, m); }
      if (op === "prox") { estado.dataWod = P.somarDias(dia, 1); return abaWod(alvo, m); }
      if (op === "hoje") { estado.dataWod = null; return abaWod(alvo, m); }
      if (op === "novoWod") return formWod(m, null, dia);
      if (op === "editarWod") return formWod(m, P.porId("acad_wods", b.dataset.id), dia);
      if (op === "resultado") return formResultadoWod(m, P.porId("acad_wods", b.dataset.id), null);
      if (op === "editarRes") { const r = P.porId("acad_desempenho", b.dataset.id); return formResultadoWod(m, P.porId("acad_wods", r.wod_id), r); }
      if (op === "imprimirWod") return imprimirWod(m, P.porId("acad_wods", b.dataset.id));
    };
  }
  const valorWod = (w, r) => r.dados?.texto || (w.pontuacao === "tempo" ? tempoTxt(r.valor) : w.pontuacao === "carga" ? `${num(r.valor, 1)} kg` : w.pontuacao === "rounds" ? `${Math.floor(r.valor / 1000)} + ${r.valor % 1000}` : num(r.valor, 0));
  const rankingWod = (w) => regs((r) => r.wod_id === w.id).sort((a, b) => (!!b.dados?.rx - !!a.dados?.rx) || (w.pontuacao === "tempo" ? a.valor - b.valor : b.valor - a.valor));
  function wodCartao(m, w) {
    const rk = rankingWod(w); const pontua = w.pontuacao !== "nenhuma";
    return `<article class="ac-cartao ac-wod"><div class="ac-wod-cab"><div><span class="ac-eyebrow">${esc(FORMATOS[w.formato])}${w.time_cap_min ? ` · ${w.time_cap_min} min` : ""}</span><h3>${esc(w.titulo)}</h3></div><span class="espaco"></span>
        <button type="button" class="botao pequeno" data-x="imprimirWod" data-id="${w.id}">🖨️ Quadro</button>
        ${podeEditar() ? `<button type="button" class="link-botao" data-x="editarWod" data-id="${w.id}">editar</button>` : ""}</div>
      <div class="ac-grade-2"><div><pre class="ac-wod-txt">${esc(w.descricao || "")}</pre>${w.escalas ? `<p class="ac-sub"><b>Adaptado:</b> ${esc(w.escalas)}</p>` : ""}</div>
      ${pontua ? `<div><div class="ac-barra"><strong>Ranking</strong><span class="espaco"></span>${podeEditar() ? `<button type="button" class="botao pequeno" data-x="resultado" data-id="${w.id}">+ Lançar resultado</button>` : ""}</div>
        ${rk.length ? `<ol class="ac-ranking">${rk.map((r, i) => { const a = P.porId("acad_alunos", r.aluno_id);
          return `<li><span class="ac-pos ${i < 3 ? "p" + (i + 1) : ""}">${i + 1}</span><span class="ac-rk-nome">${esc(curto(a))}${r.origem === "aluno" ? ' <small title="lançado pelo aluno no app">📱</small>' : ""}</span>
            ${chip(r.dados?.rx ? "RX" : "Adaptado", r.dados?.rx ? "escuro" : "")}<b>${esc(valorWod(w, r))}</b>${podeEditar() ? `<button type="button" class="ac-icone-bt" data-x="editarRes" data-id="${r.id}" title="Editar">✏️</button>` : ""}</li>`; }).join("")}</ol>`
          : `<p class="ac-sub">Ninguém lançou ainda. Os alunos também podem lançar pelo app.</p>`}</div>` : `<p class="ac-sub">Treino sem ranking.</p>`}</div></article>`;
  }
  async function formWod(m, w, dia) {
    const bms = m.config?.benchmarks || [];
    await P.form({ titulo: w ? "Editar WOD" : "Novo WOD", subtitulo: m.nome, campos: [
      ...(w || !bms.length ? [] : [ { id: "bench", rotulo: "Começar de um benchmark (opcional)", tipo: "select", opcoes: bms.map((b, i) => [ String(i), `${b.nome} — ${b.descricao}` ]) } ]),
      { id: "data", rotulo: "Data", tipo: "date", obrig: true },
      { id: "titulo", rotulo: "Nome do WOD", placeholder: "Ex.: Fran, Treino de força, Chipper de sexta" },
      { id: "formato", rotulo: "Formato", tipo: "select", vazio: false, opcoes: Object.entries(FORMATOS) },
      { id: "pontuacao", rotulo: "Como pontua", tipo: "select", vazio: false, opcoes: Object.entries(PONTUACAO) },
      { id: "time_cap_min", rotulo: "Tempo (min) / time cap", tipo: "number", passo: "1" },
      { id: "descricao", rotulo: "Treino (um movimento por linha)", tipo: "textarea", linhas: 6 },
      { id: "escalas", rotulo: "Versão adaptada (Scaled / iniciante)", tipo: "textarea" },
    ], valores: w || { data: dia || hoje(), formato: "for_time", pontuacao: "tempo" },
    aoSalvar: (v) => {
      const b = v.bench !== undefined && v.bench !== "" ? bms[Number(v.bench)] : null; delete v.bench;
      if (b) { v.titulo = v.titulo || b.nome; v.formato = b.formato || v.formato; v.pontuacao = b.pontuacao || v.pontuacao; v.descricao = v.descricao || b.descricao; }
      if (!v.titulo) throw new Error("Dê um nome ao WOD (ou escolha um benchmark).");
      return P.salvar("acad_wods", { ...v, modalidade_id: m.id, id: w?.id, version: w?.version });
    },
    aoExcluir: w ? () => P.excluir("acad_wods", w.id, [ "acad_wods", "acad_desempenho" ]) : null });
    P.redesenhar();
  }
  async function formResultadoWod(m, w, r, alunoFixo) {
    const alunos = matriculasDa(m).map((am) => P.porId("acad_alunos", am.aluno_id)).filter(Boolean).sort((x, y) => nomeDe(x).localeCompare(nomeDe(y), "pt-BR")).map((a) => [ a.id, nomeDe(a) ]);
    const campoValor = w.pontuacao === "tempo" ? [ { id: "tempo", rotulo: "Tempo (min:seg)", placeholder: "5:40", obrig: true } ]
      : w.pontuacao === "rounds" ? [ { id: "rounds", rotulo: "Rounds completos", tipo: "number", passo: "1", obrig: true }, { id: "reps", rotulo: "+ repetições", tipo: "number", passo: "1" } ]
      : w.pontuacao === "carga" ? [ { id: "carga", rotulo: "Carga (kg)", tipo: "number", passo: "0.5", obrig: true } ] : [ { id: "repeticoes", rotulo: "Repetições", tipo: "number", passo: "1", obrig: true } ];
    await P.form({ titulo: r ? "Editar resultado" : "Lançar resultado", subtitulo: `${w.titulo} · ${P.dataBR(w.data)}`, campos: [
      ...(r || alunoFixo ? [] : [ { id: "aluno_id", rotulo: "Aluno", tipo: "select", obrig: true, opcoes: alunos } ]),
      ...campoValor, { id: "rx", rotulo: "Versão", tipo: "checkbox", texto: "Fez RX (como prescrito)" }, { id: "observacao", rotulo: "Observação", tipo: "textarea" } ],
    valores: r ? { rx: !!r.dados?.rx, tempo: w.pontuacao === "tempo" ? tempoTxt(r.valor) : "", rounds: w.pontuacao === "rounds" ? Math.floor(r.valor / 1000) : "", reps: w.pontuacao === "rounds" ? r.valor % 1000 : "",
      carga: w.pontuacao === "carga" ? r.valor : "", repeticoes: w.pontuacao === "reps" ? r.valor : "", observacao: r.observacao } : { rx: true },
    aoSalvar: (v) => {
      let valor, texto, unidade;
      if (w.pontuacao === "tempo") { valor = lerTempo(v.tempo); if (valor == null) throw new Error("Tempo no formato min:seg, ex.: 5:40"); texto = tempoTxt(valor); unidade = "s"; }
      else if (w.pontuacao === "rounds") { valor = Number(v.rounds || 0) * 1000 + Number(v.reps || 0); texto = `${Number(v.rounds || 0)} + ${Number(v.reps || 0)}`; unidade = "rounds"; }
      else if (w.pontuacao === "carga") { valor = Number(v.carga); texto = `${num(valor, 1)} kg`; unidade = "kg"; }
      else { valor = Number(v.repeticoes); texto = `${valor} reps`; unidade = "reps"; }
      return P.salvar("acad_desempenho", { id: r?.id, version: r?.version, aluno_id: r?.aluno_id || alunoFixo || v.aluno_id, modalidade_id: m.id, wod_id: w.id, data: w.data, tipo: "wod", titulo: w.titulo,
        valor, unidade, dados: { ...(r?.dados || {}), rx: !!v.rx, texto, ...(w.pontuacao === "rounds" ? { rounds: Number(v.rounds || 0), reps_extra: Number(v.reps || 0) } : {}) },
        observacao: v.observacao, professor_id: r?.professor_id || eu(), origem: r?.origem || "equipe" });
    },
    aoExcluir: r ? () => P.excluir("acad_desempenho", r.id, [ "acad_desempenho" ]) : null });
    P.redesenhar();
  }
  function imprimirWod(m, w) {
    const rk = rankingWod(w);
    P.imprimir(`<div class="acr acr-wod">${P.cabecalhoDoc()}<h1>${esc(w.titulo)}</h1><div class="acr-sub">${esc(m.nome)} · ${esc(P.dataBR(w.data))} · ${esc(FORMATOS[w.formato])}${w.time_cap_min ? ` · ${w.time_cap_min} min` : ""}</div>
      <pre class="acr-wod-txt">${esc(w.descricao || "")}</pre>${w.escalas ? `<p><b>Adaptado:</b> ${esc(w.escalas)}</p>` : ""}
      ${rk.length ? `<h2>Ranking</h2><table><thead><tr><th>#</th><th>Aluno</th><th>Versão</th><th>Resultado</th></tr></thead><tbody>${rk.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(curto(P.porId("acad_alunos", r.aluno_id)))}</td><td>${r.dados?.rx ? "RX" : "Adaptado"}</td><td>${esc(valorWod(w, r))}</td></tr>`).join("")}</tbody></table>` : ""}</div>`);
  }

  // ---------- cross: recordes (PR) ----------
  function abaPr(alvo, m) {
    const prs = regs((r) => r.modalidade_id === m.id && r.tipo === "pr");
    const movs = [ ...new Set([ ...(m.config?.movimentos || []), ...prs.map((r) => r.titulo) ]) ];
    const mov = estado.movPr && movs.includes(estado.movPr) ? estado.movPr : movs.find((x) => prs.some((r) => r.titulo === x)) || movs[0] || "";
    const melhor = {}; for (const r of prs.filter((x) => x.titulo === mov)) { const k = r.aluno_id; const tempo = r.unidade === "s";
      if (!melhor[k] || (tempo ? r.valor < melhor[k].valor : r.valor > melhor[k].valor)) melhor[k] = r; }
    const board = Object.values(melhor).sort((a, b) => (a.unidade === "s" ? a.valor - b.valor : b.valor - a.valor));
    const recentes = prs.slice(0, 10);
    alvo.innerHTML = `<div class="ac-barra"><select id="acMovPr">${movs.map((x) => `<option ${x === mov ? "selected" : ""}>${esc(x)}</option>`).join("")}</select><span class="espaco"></span>
        ${podeEditar() ? `<button type="button" class="botao-principal" data-x="novo">+ Recorde (PR)</button>` : ""}</div>
      <div class="ac-grade-2"><div class="ac-cartao"><h3>🏆 Melhores em ${esc(mov || "—")}</h3>${board.length ? `<ol class="ac-ranking">${board.map((r, i) => `<li><span class="ac-pos ${i < 3 ? "p" + (i + 1) : ""}">${i + 1}</span><span class="ac-rk-nome">${esc(curto(P.porId("acad_alunos", r.aluno_id)))}</span><small class="ac-sub">${esc(P.dataBR(r.data))}</small><b>${r.unidade === "s" ? esc(tempoTxt(r.valor)) : `${num(r.valor, 1)} ${esc(r.unidade || "")}`}${r.dados?.reps > 1 ? ` × ${r.dados.reps}` : ""}</b></li>`).join("")}</ol>` : `<p class="ac-sub">Sem recordes neste movimento.</p>`}</div>
        <div class="ac-cartao"><h3>Últimos recordes</h3>${recentes.length ? `<ul class="ac-atencao">${recentes.map((r) => `<li><span class="ac-ic">🏅</span><div><strong>${esc(curto(P.porId("acad_alunos", r.aluno_id)))} · ${esc(r.titulo)}</strong><div class="ac-sub">${r.unidade === "s" ? esc(tempoTxt(r.valor)) : `${num(r.valor, 1)} ${esc(r.unidade || "")}`} · ${esc(P.dataBR(r.data))}${r.origem === "aluno" ? " · lançado pelo aluno" : ""}</div></div>${podeEditar() ? `<button type="button" class="ac-icone-bt" data-x="editar" data-id="${r.id}">✏️</button>` : ""}</li>`).join("")}</ul>` : `<p class="ac-sub">Nenhum ainda.</p>`}</div></div>`;
    alvo.querySelector("#acMovPr")?.addEventListener("change", (e) => { estado.movPr = e.target.value; abaPr(alvo, m); });
    alvo.onclick = (e) => { const b = e.target.closest("[data-x]"); if (!b) return;
      if (b.dataset.x === "novo") return formPr(m, null, null, mov);
      if (b.dataset.x === "editar") return formPr(m, P.porId("acad_desempenho", b.dataset.id)); };
  }
  async function formPr(m, r, alunoFixo, movPadrao) {
    const alunos = matriculasDa(m).map((am) => P.porId("acad_alunos", am.aluno_id)).filter(Boolean).sort((x, y) => nomeDe(x).localeCompare(nomeDe(y), "pt-BR")).map((a) => [ a.id, nomeDe(a) ]);
    await P.form({ titulo: r ? "Editar recorde" : "Novo recorde pessoal (PR)", subtitulo: m.nome, campos: [
      ...(r || alunoFixo ? [] : [ { id: "aluno_id", rotulo: "Aluno", tipo: "select", obrig: true, opcoes: alunos } ]),
      { id: "titulo", rotulo: "Movimento ou benchmark", obrig: true, placeholder: "Back squat, Deadlift, Fran…" },
      { id: "medida", rotulo: "Medida", tipo: "select", vazio: false, opcoes: [ [ "kg", "Carga (kg)" ], [ "s", "Tempo (min:seg)" ], [ "reps", "Repetições" ] ] },
      { id: "valor", rotulo: "Valor (kg, min:seg ou repetições)", obrig: true }, { id: "reps", rotulo: "Repetições na carga (1 = máximo)", tipo: "number", passo: "1" },
      { id: "data", rotulo: "Data", tipo: "date", obrig: true }, { id: "observacao", rotulo: "Observação", tipo: "textarea" } ],
    valores: r ? { ...r, medida: r.unidade || "kg", valor: r.unidade === "s" ? tempoTxt(r.valor) : r.valor, reps: r.dados?.reps || 1 } : { data: hoje(), titulo: movPadrao || "", medida: "kg", reps: 1 },
    aoSalvar: (v) => {
      const valor = v.medida === "s" ? lerTempo(v.valor) : Number(String(v.valor).replace(",", "."));
      if (valor == null || Number.isNaN(valor)) throw new Error("Confira o valor.");
      return P.salvar("acad_desempenho", { id: r?.id, version: r?.version, aluno_id: r?.aluno_id || alunoFixo || v.aluno_id, modalidade_id: m.id, data: v.data, tipo: "pr", titulo: v.titulo.trim(),
        valor, unidade: v.medida, dados: { reps: Number(v.reps || 1), ...(v.medida === "s" ? { texto: tempoTxt(valor) } : {}) }, observacao: v.observacao, professor_id: r?.professor_id || eu(), origem: r?.origem || "equipe" });
    },
    aoExcluir: r ? () => P.excluir("acad_desempenho", r.id, [ "acad_desempenho" ]) : null });
    P.redesenhar();
  }

  // ---------- endurance ----------
  function linhaEnd(r, comAluno = true) {
    const d = r.dados || {};
    return `<tr><td>${esc(P.dataBR(r.data))}</td>${comAluno ? `<td>${esc(curto(P.porId("acad_alunos", r.aluno_id)))}</td>` : ""}<td>${chip(TIPO_REG[r.tipo], r.tipo === "prova" ? "roxo" : r.tipo === "teste" ? "azul" : "")} ${esc(r.titulo)}${r.origem === "aluno" ? ' <small title="lançado pelo aluno">📱</small>' : ""}</td>
      <td>${esc(d.esporte || "")}</td><td class="num">${d.distancia_km != null ? num(d.distancia_km, 1) + " km" : "—"}</td><td class="num">${esc(tempoTxt(d.tempo_s))}</td>
      <td class="num">${d.esporte === "Ciclismo" ? (d.tempo_s && d.distancia_km ? num(d.distancia_km / (d.tempo_s / 3600), 1) + " km/h" : "—") : esc(paceTxt(d.pace_s_km))}</td>
      <td>${esc(d.zona || "")}${d.rpe ? ` · esforço ${d.rpe}/10` : ""}${d.colocacao ? ` · ${esc(d.colocacao)}` : ""}</td>
      <td>${podeEditar() ? `<button type="button" class="ac-icone-bt" data-x="editar" data-id="${r.id}">✏️</button>` : ""}</td></tr>`;
  }
  function abaTreinos(alvo, m) {
    const alunos = matriculasDa(m).map((am) => P.porId("acad_alunos", am.aluno_id)).filter(Boolean);
    const lista = regs((r) => r.modalidade_id === m.id && [ "treino", "prova", "teste" ].includes(r.tipo) && (!estado.alunoEnd || r.aluno_id === estado.alunoEnd)).slice(0, 150);
    alvo.innerHTML = `<div class="ac-barra"><select id="acEndAluno"><option value="">Todos os alunos</option>${alunos.map((a) => `<option value="${a.id}" ${estado.alunoEnd === a.id ? "selected" : ""}>${esc(nomeDe(a))}</option>`).join("")}</select>
        <span class="espaco"></span>${podeEditar() ? `<button type="button" class="botao-principal" data-x="novo">+ Registrar treino / prova</button>` : ""}</div>
      <p class="ac-sub">Zonas: ${(m.config?.zonas || ZONAS_PADRAO).map((z) => `<b>${esc(z.z)}</b> ${esc(z.nome)}`).join(" · ")}. O registro usa esforço percebido (0 a 10) e zona: nada de frequência cardíaca ou dado de saúde.</p>
      ${lista.length ? `<div class="ac-cartao tabela-rol"><table class="tabela"><thead><tr><th>Data</th><th>Aluno</th><th>Registro</th><th>Esporte</th><th class="num">Distância</th><th class="num">Tempo</th><th class="num">Ritmo</th><th>Zona / esforço</th><th></th></tr></thead><tbody>${lista.map((r) => linhaEnd(r)).join("")}</tbody></table></div>`
        : `<p class="ac-vazio">Nenhum treino registrado.</p>`}`;
    alvo.querySelector("#acEndAluno")?.addEventListener("change", (e) => { estado.alunoEnd = e.target.value; abaTreinos(alvo, m); });
    alvo.onclick = (e) => { const b = e.target.closest("[data-x]"); if (!b) return;
      if (b.dataset.x === "novo") return formEndurance(m, null, estado.alunoEnd || null);
      if (b.dataset.x === "editar") return formEndurance(m, P.porId("acad_desempenho", b.dataset.id)); };
  }
  async function formEndurance(m, r, alunoFixo) {
    const alunos = matriculasDa(m).map((am) => P.porId("acad_alunos", am.aluno_id)).filter(Boolean).sort((x, y) => nomeDe(x).localeCompare(nomeDe(y), "pt-BR")).map((a) => [ a.id, nomeDe(a) ]);
    const zonas = m.config?.zonas || ZONAS_PADRAO; const d = r?.dados || {};
    await P.form({ titulo: r ? "Editar registro" : "Registrar treino, prova ou teste", subtitulo: m.nome, campos: [
      ...(r ? [] : [ { id: "aluno_id", rotulo: "Aluno", tipo: "select", obrig: true, opcoes: alunos } ]),
      { id: "tipo", rotulo: "Tipo", tipo: "select", vazio: false, opcoes: [ [ "treino", "Treino" ], [ "prova", "Prova" ], [ "teste", "Teste (ex.: 5 km, limiar)" ] ] },
      { id: "esporte", rotulo: "Esporte", tipo: "select", vazio: false, opcoes: (m.config?.esportes || [ "Corrida", "Ciclismo", "Natação" ]).map((x) => [ x, x ]) },
      { id: "titulo", rotulo: "Descrição", obrig: true, placeholder: "Rodagem leve, Intervalado 6×800 m, 10 km da cidade…" },
      { id: "data", rotulo: "Data", tipo: "date", obrig: true },
      { id: "distancia_km", rotulo: "Distância (km)", tipo: "number", passo: "0.01" }, { id: "tempo", rotulo: "Tempo (h:mm:ss ou min:seg)", placeholder: "58:30" },
      { id: "zona", rotulo: "Zona", tipo: "select", opcoes: zonas.map((z) => [ z.z, `${z.z} — ${z.nome}` ]) },
      { id: "rpe", rotulo: "Esforço percebido (0 a 10)", tipo: "number", passo: "1" },
      { id: "colocacao", rotulo: "Colocação (prova)", placeholder: "12ª na categoria" },
      { id: "observacao", rotulo: "Observação do professor", tipo: "textarea" } ],
    valores: r ? { ...r, ...d, tempo: d.tempo_s ? tempoTxt(d.tempo_s) : "" } : { tipo: "treino", esporte: (m.config?.esportes || [ "Corrida" ])[0], data: hoje(), aluno_id: alunoFixo || "" },
    aoSalvar: (v) => {
      const km = v.distancia_km === "" || v.distancia_km == null ? null : Number(v.distancia_km); const ts = v.tempo ? lerTempo(v.tempo) : null;
      if (v.tempo && ts == null) throw new Error("Tempo no formato h:mm:ss ou min:seg.");
      const rpe = v.rpe === "" || v.rpe == null ? null : Number(v.rpe); if (rpe != null && (rpe < 0 || rpe > 10)) throw new Error("Esforço de 0 a 10.");
      const dados = { esporte: v.esporte, distancia_km: km, tempo_s: ts, pace_s_km: km && ts ? Math.round(ts / km) : null, zona: v.zona || null, rpe, colocacao: v.colocacao || null };
      return P.salvar("acad_desempenho", { id: r?.id, version: r?.version, aluno_id: r?.aluno_id || alunoFixo || v.aluno_id, modalidade_id: m.id, data: v.data, tipo: v.tipo, titulo: v.titulo,
        valor: km, unidade: "km", dados, observacao: v.observacao, professor_id: r?.professor_id || eu(), origem: r?.origem || "equipe" });
    },
    aoExcluir: r ? () => P.excluir("acad_desempenho", r.id, [ "acad_desempenho" ]) : null });
    P.redesenhar();
  }
  function abaVolume(alvo, m) {
    const semanas = Array.from({ length: 8 }, (_, i) => { const ini = P.somarDias(segunda(hoje()), -7 * (7 - i)); return { ini, fim: P.somarDias(ini, 6) }; });
    const alunos = matriculasDa(m).map((am) => P.porId("acad_alunos", am.aluno_id)).filter(Boolean);
    const linhas = alunos.map((a) => { const rs = regs((r) => r.aluno_id === a.id && r.modalidade_id === m.id && [ "treino", "prova", "teste" ].includes(r.tipo));
      const km = semanas.map((s) => rs.filter((r) => r.data >= s.ini && r.data <= s.fim).reduce((t, r) => t + Number(r.dados?.distancia_km || 0), 0));
      return { a, km, total: km.reduce((t, x) => t + x, 0) }; }).sort((x, y) => y.total - x.total);
    const max = Math.max(1, ...linhas.flatMap((l) => l.km));
    alvo.innerHTML = `<div class="ac-cartao"><h3>Quilômetros por semana (últimas 8)</h3>
      ${linhas.length ? `<div class="ac-volume">${linhas.map((l) => `<div class="ac-vol-linha"><span class="ac-vol-nome">${esc(curto(l.a))}</span>
        <div class="ac-vol-barras">${l.km.map((k, i) => `<i data-alt="${Math.round(k / max * 100)}" title="semana de ${esc(P.dataBR(semanas[i].ini))}: ${num(k, 1)} km"></i>`).join("")}</div><b>${num(l.total, 1)} km</b></div>`).join("")}</div>
        <p class="ac-sub">Cada barra é uma semana (a última é a atual). Aumentos de volume grandes de uma semana para outra merecem atenção do professor.</p>` : `<p class="ac-sub">Sem alunos.</p>`}</div>`;
    alvo.querySelectorAll("[data-alt]").forEach((x) => { x.style.height = Math.max(3, Number(x.dataset.alt)) + "%"; });
  }
  const segunda = (iso) => { const d = new Date(iso + "T12:00:00"); const w = d.getDay(); return P.somarDias(iso, w === 0 ? -6 : 1 - w); };

  // ---------- luta: graduações ----------
  function abaGraduar(alvo, m) {
    const gs = m.graduacoes || [];
    const ms = matriculasDa(m).map((am) => ({ am, a: P.porId("acad_alunos", am.aluno_id), p: proximoPasso(m, am) })).filter((x) => x.a);
    const aptos = ms.filter((x) => x.p?.apto); const quase = ms.filter((x) => x.p && !x.p.apto && !x.p.fim);
    const porFaixa = gs.map((g, i) => ({ g, i, n: ms.filter((x) => x.am.graduacao === i).length }));
    const crit = (x) => `<div class="ac-crit">${x.p.meses ? `<span class="${x.p.okTempo ? "ok" : ""}">⏱️ ${x.p.mesesFeitos}/${x.p.meses} meses</span>` : ""}${x.p.aulasMin ? `<span class="${x.p.okAulas ? "ok" : ""}">📅 ${x.p.aulas}${x.p.janelaCurta ? "+" : ""}/${x.p.aulasMin} aulas</span>` : ""}${x.p.idadeMin ? `<span class="${x.p.okIdade ? "ok" : ""}">🎂 ${x.p.idade ?? "?"}/${x.p.idadeMin} anos</span>` : ""}</div>`;
    const card = (x) => `<li><div class="ac-grad-de">${faixaHtml(gs[x.am.graduacao], x.am.grau)}<span>→</span>${faixaHtml(x.p.g, x.p.grau)}</div>
      <div class="ac-grad-txt"><strong>${esc(nomeDe(x.a))}</strong><div class="ac-sub">${esc(gradTxt(m, x.am))} → <b>${esc(x.p.rotulo)}</b></div>${crit(x)}</div>
      ${podeEditar() ? `<button type="button" class="botao pequeno ${x.p.apto ? "" : "secundario"}" data-x="graduar" data-id="${x.am.id}">🎖️ Graduar</button>` : ""}</li>`;
    alvo.innerHTML = `<div class="ac-cartao"><h3>Faixas desta modalidade</h3><div class="ac-faixas">${porFaixa.map((f) => `<div>${faixaHtml(f.g, 0, true)}<strong>${esc(f.g.nome)}</strong><small>${f.n} aluno(s)</small></div>`).join("") || `<p class="ac-sub">Sem graduações cadastradas (aba Configurar).</p>`}</div></div>
      <div class="ac-grade-2"><div class="ac-cartao"><h3>✅ Aptos a graduar (${aptos.length})</h3>${aptos.length ? `<ul class="ac-grad">${aptos.map(card).join("")}</ul>` : `<p class="ac-sub">Ninguém cumpre todos os critérios agora.</p>`}</div>
        <div class="ac-cartao"><h3>⏳ Em andamento (${quase.length})</h3>${quase.length ? `<ul class="ac-grad">${quase.sort((x, y) => (y.p.mesesFeitos / (y.p.meses || 1)) - (x.p.mesesFeitos / (x.p.meses || 1))).map(card).join("")}</ul>` : `<p class="ac-sub">—</p>`}</div></div>
      <p class="ac-sub">Critérios: tempo desde a última graduação, presenças nas turmas desta modalidade${` (a tela conta os últimos ${JANELA} dias; "+" = pode ter mais)`} e idade mínima da faixa. É uma ajuda: quem decide é o professor. Tempos e idades vêm da aba Configurar.</p>`;
    alvo.onclick = (e) => { const b = e.target.closest('[data-x="graduar"]'); if (b) return graduar(m, P.porId("acad_aluno_modalidades", b.dataset.id)); };
  }
  async function graduar(m, am) {
    const gs = m.graduacoes || []; const p = proximoPasso(m, am);
    await P.form({ titulo: "Graduar aluno", subtitulo: `${nomeDe(P.porId("acad_alunos", am.aluno_id))} · hoje: ${gradTxt(m, am)}`, campos: [
      { id: "graduacao", rotulo: "Nova faixa / graduação", tipo: "select", vazio: false, opcoes: gs.map((g, i) => [ String(i), g.nome ]) },
      { id: "grau", rotulo: "Grau", tipo: "number", passo: "1", ajuda: "0 = sem grau (faixa lisa)." },
      { id: "data", rotulo: "Data", tipo: "date", obrig: true }, { id: "obs", rotulo: "Observação (exame, banca…)", tipo: "textarea" } ],
    valores: { graduacao: String(p && !p.fim ? p.alvo : am.graduacao ?? 0), grau: p && !p.fim ? p.grau : am.grau, data: hoje() }, salvarTexto: "Graduar",
    aoSalvar: async (v) => {
      const { error, data } = await P.sb.rpc("proc_acad_graduar", { p_aluno_mod: am.id, p_graduacao: Number(v.graduacao), p_grau: Number(v.grau || 0), p_data: v.data, p_obs: v.obs || null });
      if (error) throw new Error(P.msgErro(error).replace("Confira", "Confira o grau máximo da faixa. Confira"));
      await P.carregar([ "acad_aluno_modalidades", "acad_desempenho" ]); P.toast(`Graduado: ${data?.para || ""} 🎉`); return true;
    } });
    P.redesenhar();
  }
  function abaHistorico(alvo, m) {
    const hs = regs((r) => r.modalidade_id === m.id && r.tipo === "graduacao");
    alvo.innerHTML = hs.length ? `<div class="ac-cartao"><ul class="ac-atencao">${hs.map((r) => `<li><span class="ac-ic">🎖️</span><div><strong>${esc(nomeDe(P.porId("acad_alunos", r.aluno_id)))}: ${esc(r.dados?.de || "?")} → ${esc(r.dados?.para || r.titulo)}</strong>
      <div class="ac-sub">${esc(P.dataBR(r.data))}${r.professor_id ? " · " + esc(P.nomeUsuario(r.professor_id)) : ""}${r.observacao ? " · " + esc(r.observacao) : ""}</div></div></li>`).join("")}</ul></div>` : `<p class="ac-vazio">Nenhuma graduação registrada.</p>`;
  }

  // ---------- bike: sala ----------
  function proximaData(t, desde) { for (let i = 0; i < 14; i++) { const d = P.somarDias(desde, i); if ((t.dias || []).includes(new Date(d + "T12:00:00").getDay())) return d; } return desde; }
  function abaSala(alvo, m) {
    const ts = turmasDa(m); const comLugar = ts.filter((t) => t.lugares);
    if (!ts.length) { alvo.innerHTML = `<p class="ac-vazio">Nenhuma turma ligada a esta modalidade. Em Aulas e turmas, edite a turma e escolha a modalidade e o número de bikes.</p>`; return; }
    const t = comLugar.find((x) => x.id === estado.turmaBike) || comLugar[0] || ts[0];
    const dia = estado.diaBike && estado.turmaBike === t.id ? estado.diaBike : proximaData(t, hoje());
    const rs = D("acad_reservas").filter((r) => r.turma_id === t.id && r.data === dia && [ "reservado", "presente" ].includes(r.situacao));
    const porLugar = {}; for (const r of rs) if (r.lugar) porLugar[r.lugar] = r;
    const semLugar = rs.filter((r) => !r.lugar);
    alvo.innerHTML = `<div class="ac-barra"><select id="acBikeTurma">${ts.map((x) => `<option value="${x.id}" ${x.id === t.id ? "selected" : ""}>${esc(x.nome)} · ${esc(String(x.hora).slice(0, 5))}</option>`).join("")}</select>
        <input type="date" id="acBikeDia" value="${dia}"><span class="espaco"></span>${chip(`${rs.length}/${t.vagas} reservas`, "escuro")}</div>
      ${t.lugares ? `<div class="ac-cartao"><h3>Sala — ${esc(P.dataBR(dia))} às ${esc(String(t.hora).slice(0, 5))}</h3><div class="ac-palco">🎧 Professor(a) ${esc(P.nomeUsuario(t.professor_id))}</div>
        <div class="ac-sala">${Array.from({ length: t.lugares }, (_, i) => { const n = i + 1; const r = porLugar[n];
          return `<button type="button" class="ac-bike ${r ? "ocupada" : ""}" data-bike="${n}" ${podeEditar() ? "" : "disabled"}><b>${n}</b><small>${r ? esc(curto(P.porId("acad_alunos", r.aluno_id))) : "livre"}</small></button>`; }).join("")}</div>
        ${semLugar.length ? `<p class="ac-sub">Sem bike escolhida: ${semLugar.map((r) => esc(curto(P.porId("acad_alunos", r.aluno_id)))).join(", ")}. Toque numa bike livre para colocar alguém nela.</p>` : `<p class="ac-sub">O aluno escolhe a bike pelo app depois de reservar. Toque numa bike para trocar.</p>`}</div>`
      : `<p class="ac-vazio">Esta turma não tem bikes numeradas. Edite a turma (Aulas e turmas) e informe o número de bikes.</p>`}`;
    alvo.querySelector("#acBikeTurma").addEventListener("change", (e) => { estado.turmaBike = e.target.value; estado.diaBike = ""; abaSala(alvo, m); });
    alvo.querySelector("#acBikeDia").addEventListener("change", (e) => { estado.turmaBike = t.id; estado.diaBike = e.target.value; abaSala(alvo, m); });
    alvo.onclick = async (e) => {
      const b = e.target.closest("[data-bike]"); if (!b || !podeEditar()) return;
      const n = Number(b.dataset.bike); const atual = porLugar[n];
      const opcoes = rs.filter((r) => r !== atual).map((r) => [ r.id, curto(P.porId("acad_alunos", r.aluno_id)) + (r.lugar ? ` (está na ${r.lugar})` : "") ]);
      if (!opcoes.length && !atual) return P.toast("Ninguém reservou esta aula ainda.");
      await P.form({ titulo: `Bike ${n}`, subtitulo: atual ? `Hoje: ${curto(P.porId("acad_alunos", atual.aluno_id))}` : "Livre", campos: [
        { id: "reserva", rotulo: "Quem fica nesta bike", tipo: "select", opcoes: [ ...(atual ? [ [ "__livre", "Deixar livre" ] ] : []), ...opcoes ] } ], valores: {},
      aoSalvar: async (v) => {
        if (atual) await P.salvar("acad_reservas", { id: atual.id, version: atual.version, lugar: null }, { recarregar: false });
        if (v.reserva && v.reserva !== "__livre") { const r = P.porId("acad_reservas", v.reserva); await P.salvar("acad_reservas", { id: r.id, version: r.version, lugar: n }, { recarregar: false }); }
        await P.carregar([ "acad_reservas" ]); return true;
      } });
      P.redesenhar();
    };
  }

  // ---------- frequência (dança, bike, outras) ----------
  function abaFrequencia(alvo, m) {
    const ts = new Set(D("acad_turmas").filter((t) => t.modalidade_id === m.id).map((t) => t.id)); const desde = P.somarDias(hoje(), -29);
    const rs = D("acad_reservas").filter((r) => ts.has(r.turma_id) && r.data >= desde && r.data <= hoje());
    const pres = {}; for (const r of rs) { pres[r.aluno_id] = pres[r.aluno_id] || { p: 0, f: 0 }; if (r.situacao === "presente") pres[r.aluno_id].p++; if (r.situacao === "faltou") pres[r.aluno_id].f++; }
    const lista = Object.entries(pres).map(([ id, x ]) => ({ a: P.porId("acad_alunos", id), ...x })).filter((x) => x.a).sort((x, y) => y.p - x.p);
    const aulas = new Set(rs.map((r) => r.turma_id + r.data)).size; const totalP = lista.reduce((s, x) => s + x.p, 0);
    alvo.innerHTML = `<div class="ac-kpis"><div class="ac-kpi"><div class="ac-kpi-ic">📅</div><span>Aulas dadas (30 dias)</span><strong>${aulas}</strong></div>
        <div class="ac-kpi"><div class="ac-kpi-ic">🙋</div><span>Presenças</span><strong>${totalP}</strong></div><div class="ac-kpi"><div class="ac-kpi-ic">👥</div><span>Média por aula</span><strong>${aulas ? num(totalP / aulas, 1) : "—"}</strong></div></div>
      ${m.config?.ritmos?.length ? `<p class="ac-sub">Ritmos: ${m.config.ritmos.map(esc).join(" · ")}</p>` : ""}
      ${lista.length ? `<div class="ac-cartao"><h3>Quem mais veio (30 dias)</h3><ol class="ac-ranking">${lista.map((x, i) => `<li><span class="ac-pos ${i < 3 ? "p" + (i + 1) : ""}">${i + 1}</span><span class="ac-rk-nome">${esc(curto(x.a))}</span>${x.f ? chip(`${x.f} falta(s)`, "ambar") : ""}<b>${x.p} aula${x.p === 1 ? "" : "s"}</b></li>`).join("")}</ol></div>` : `<p class="ac-vazio">Sem presenças marcadas nos últimos 30 dias.</p>`}`;
  }

  // ---------- turmas da modalidade ----------
  function abaTurmas(alvo, m) {
    const ts = D("acad_turmas").filter((t) => t.modalidade_id === m.id);
    const DIAS = [ "Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb" ];
    alvo.innerHTML = ts.length ? `<div class="ac-cartao tabela-rol"><table class="tabela"><thead><tr><th>Turma</th><th>Dias e hora</th><th>Professor</th><th>Vagas</th>${m.tipo === "bike" ? "<th>Bikes</th>" : ""}</tr></thead><tbody>
      ${ts.map((t) => `<tr class="${t.ativo ? "" : "inativo"}"><td><strong>${esc(t.nome)}</strong></td><td>${esc((t.dias || []).map((x) => DIAS[x]).join(", "))} · ${esc(String(t.hora).slice(0, 5))}</td><td>${esc(P.nomeUsuario(t.professor_id))}</td><td>${t.vagas}</td>${m.tipo === "bike" ? `<td>${t.lugares || "—"}</td>` : ""}</tr>`).join("")}</tbody></table></div>
      <p class="ac-sub">Para criar ou mudar horários: menu Aulas e turmas → “⚙️ Turmas e horários”.</p>`
      : `<p class="ac-vazio">Nenhuma turma ligada. Em Aulas e turmas, crie a turma e escolha esta modalidade.</p>`;
  }

  // ---------- configurar ----------
  const gradParaTexto = (gs) => (gs || []).map((g) => [ g.nome, g.cor || "", g.cor2 || "", g.graus || 0, g.meses_grau || "", g.meses_min || "", g.aulas_min || "", g.idade_min || "" ].join(" ; ")).join("\n");
  function textoParaGrad(t) {
    return String(t || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l, i) => { const p = l.split(";").map((x) => x.trim());
      const cor = (x) => /^#[0-9a-f]{6}$/i.test(x || "") ? x : null; const n = (x) => x === "" || x == null || Number.isNaN(Number(x)) ? null : Number(x);
      if (!p[0]) throw new Error(`Linha ${i + 1}: falta o nome da faixa.`);
      const g = { nome: p[0], cor: cor(p[1]) || "#DDDDDD", graus: n(p[3]) || 0 };
      if (cor(p[2])) g.cor2 = cor(p[2]); if (n(p[4]) != null) g.meses_grau = n(p[4]); if (n(p[5]) != null) g.meses_min = n(p[5]); if (n(p[6]) != null) g.aulas_min = n(p[6]); if (n(p[7]) != null) g.idade_min = n(p[7]);
      return g; });
  }
  const lista = (v) => String(v || "").split("\n").map((x) => x.trim()).filter(Boolean);
  function abaConfig(alvo, m) {
    const c = m.config || {};
    alvo.innerHTML = `<div class="ac-grade-2"><div class="ac-cartao"><h3>Dados da modalidade</h3><p class="ac-sub">${esc((TIPOS[m.tipo] || TIPOS.outra)[2])}</p>
        <ul class="ac-atencao"><li><span class="ac-ic">🏷️</span><div><strong>${esc(m.nome)}</strong><div class="ac-sub">${esc(m.descricao || "sem descrição")}</div></div></li></ul>
        <div class="mini-acoes"><button type="button" class="botao" data-x="editar">✏️ Editar nome, cor e listas</button></div></div>
      ${m.tipo === "luta" ? `<div class="ac-cartao"><h3>Faixas e critérios</h3><table class="tabela"><thead><tr><th></th><th>Faixa</th><th>Graus</th><th>Meses por grau</th><th>Meses p/ próxima</th><th>Aulas</th><th>Idade mín.</th></tr></thead><tbody>
        ${(m.graduacoes || []).map((g) => `<tr><td>${faixaHtml(g, 0)}</td><td>${esc(g.nome)}</td><td>${g.graus || 0}</td><td>${g.meses_grau ?? "—"}</td><td>${g.meses_min ?? "—"}</td><td>${g.aulas_min ?? "—"}</td><td>${g.idade_min ?? "—"}</td></tr>`).join("")}</tbody></table>
        <p class="ac-sub">Modelo editável. Confira a tabela da sua federação/confederação.</p></div>` : ""}
      ${m.tipo === "cross" ? `<div class="ac-cartao"><h3>Movimentos e benchmarks</h3><p class="ac-sub">${(c.movimentos || []).map(esc).join(" · ")}</p><ul class="ac-atencao">${(c.benchmarks || []).map((b) => `<li><span class="ac-ic">🔥</span><div><strong>${esc(b.nome)}</strong><div class="ac-sub">${esc(b.descricao)}</div></div></li>`).join("")}</ul></div>` : ""}
      ${m.tipo === "endurance" ? `<div class="ac-cartao"><h3>Esportes e zonas</h3><p class="ac-sub">${(c.esportes || []).map(esc).join(" · ")}</p><ul class="ac-atencao">${(c.zonas || ZONAS_PADRAO).map((z) => `<li><span class="ac-ic">${esc(z.z)}</span><div><strong>${esc(z.nome)}</strong><div class="ac-sub">${esc(z.txt || "")}</div></div></li>`).join("")}</ul></div>` : ""}</div>`;
    alvo.onclick = (e) => { if (e.target.closest('[data-x="editar"]')) formModalidade(m); };
  }
  async function formModalidade(m) {
    const c = m.config || {};
    await P.form({ titulo: "Editar modalidade", subtitulo: (TIPOS[m.tipo] || TIPOS.outra)[1], campos: [
      { id: "nome", rotulo: "Nome", obrig: true }, { id: "cor", rotulo: "Cor", tipo: "color" },
      { id: "descricao", rotulo: "Descrição (aparece no app do aluno)", tipo: "textarea" },
      ...(m.tipo === "luta" ? [ { id: "grad", rotulo: "Faixas: uma por linha → nome ; cor ; cor da ponta ; graus ; meses por grau ; meses p/ próxima faixa ; aulas ; idade mínima", tipo: "textarea", linhas: 10, largura: "inteira" } ] : []),
      ...(m.tipo === "cross" ? [ { id: "movimentos", rotulo: "Movimentos para recordes (um por linha)", tipo: "textarea", linhas: 6 } ] : []),
      ...(m.tipo === "endurance" ? [ { id: "esportes", rotulo: "Esportes (um por linha)", tipo: "textarea" } ] : []),
      ...(m.tipo === "danca" ? [ { id: "ritmos", rotulo: "Ritmos (um por linha)", tipo: "textarea" } ] : []),
      ...(m.tipo === "bike" ? [ { id: "lugares", rotulo: "Bikes na sala (padrão das turmas novas)", tipo: "number", passo: "1" } ] : []),
      { id: "ativo", rotulo: "Situação", tipo: "checkbox", texto: "Modalidade ativa" } ],
    valores: { ...m, grad: gradParaTexto(m.graduacoes), movimentos: (c.movimentos || []).join("\n"), esportes: (c.esportes || []).join("\n"), ritmos: (c.ritmos || []).join("\n"), lugares: c.lugares },
    aoSalvar: (v) => {
      const config = { ...c };
      if (m.tipo === "cross") config.movimentos = lista(v.movimentos);
      if (m.tipo === "endurance") config.esportes = lista(v.esportes);
      if (m.tipo === "danca") config.ritmos = lista(v.ritmos);
      if (m.tipo === "bike") config.lugares = Number(v.lugares || 0) || null;
      return P.salvar("acad_modalidades", { id: m.id, version: m.version, nome: v.nome, cor: v.cor, descricao: v.descricao, ativo: v.ativo, config,
        ...(m.tipo === "luta" ? { graduacoes: textoParaGrad(v.grad) } : {}) });
    },
    aoExcluir: () => P.excluir("acad_modalidades", m.id, [ "acad_modalidades", "acad_aluno_modalidades", "acad_wods", "acad_desempenho", "acad_turmas" ]) });
    if (!P.porId("acad_modalidades", m.id)) return P.ir("modalidades");
    P.redesenhar();
  }

  // ======================================================================
  // FICHA DO ALUNO → aba Modalidades
  // ======================================================================
  function abaAluno(alvo, a) {
    const ms = matriculasDo(a).map((am) => ({ am, m: modDe(am.modalidade_id) })).filter((x) => x.m);
    const livres = mods().filter((m) => m.ativo && !ms.some((x) => x.m.id === m.id));
    alvo.innerHTML = `<div class="ac-barra"><span class="ac-sub">Modalidades que ${esc(curto(a))} faz, com faixa, recordes e treinos.</span><span class="espaco"></span>
        ${podeEditar() && livres.length ? `<select id="acIncluirMod"><option value="">+ Incluir em uma modalidade…</option>${livres.map((m) => `<option value="${m.id}">${esc(m.nome)}</option>`).join("")}</select>` : ""}</div>
      ${ms.length ? ms.map(({ am, m }) => cartaoAlunoMod(a, am, m)).join("") : `<p class="ac-vazio">Este aluno ainda não está em nenhuma modalidade.</p>`}`;
    alvo.querySelector("#acIncluirMod")?.addEventListener("change", (e) => { const m = modDe(e.target.value); if (m) formMatricula(m, null, a.id); });
    alvo.onclick = (e) => {
      const b = e.target.closest("[data-x]"); if (!b) return; const m = modDe(b.dataset.mod); const am = P.porId("acad_aluno_modalidades", b.dataset.am);
      ({ graduar: () => graduar(m, am), pr: () => formPr(m, null, a.id), treino: () => formEndurance(m, null, a.id), editar: () => formMatricula(m, am),
        abrir: () => P.ir("modalidades", { mod: m.id }), reg: () => { const r = P.porId("acad_desempenho", b.dataset.id);
          if (r.tipo === "pr") return formPr(m, r); if (r.tipo === "wod") return formResultadoWod(m, P.porId("acad_wods", r.wod_id), r); return formEndurance(m, r); } }[b.dataset.x] || (() => {}))();
    };
  }
  function cartaoAlunoMod(a, am, m) {
    const rs = regs((r) => r.aluno_id === a.id && r.modalidade_id === m.id);
    const ed = podeEditar(); const btn = (x, t) => `<button type="button" class="botao pequeno" data-x="${x}" data-mod="${m.id}" data-am="${am.id}">${t}</button>`;
    let corpo = "";
    if (m.tipo === "luta") { const p = proximoPasso(m, am);
      corpo = `<div class="ac-aluno-faixa">${faixaHtml(m.graduacoes?.[am.graduacao], am.grau, true)}<div><strong>${esc(gradTxt(m, am))}</strong><div class="ac-sub">desde ${esc(P.dataBR(am.graduado_em || am.desde))}${p && !p.fim ? ` · próxima: ${esc(p.rotulo)} ${p.apto ? "✅ apto" : ""}` : ""}</div></div></div>`; }
    if (m.tipo === "cross") { const best = {}; for (const r of rs.filter((x) => x.tipo === "pr")) if (!best[r.titulo] || (r.unidade === "s" ? r.valor < best[r.titulo].valor : r.valor > best[r.titulo].valor)) best[r.titulo] = r;
      corpo = Object.keys(best).length ? `<div class="ac-mini">${Object.values(best).map((r) => `<div><span>${esc(r.titulo)}</span><strong>${r.unidade === "s" ? esc(tempoTxt(r.valor)) : num(r.valor, 1) + " " + esc(r.unidade || "")}</strong><em>${esc(P.dataBR(r.data))}</em></div>`).join("")}</div>` : `<p class="ac-sub">Sem recordes ainda.</p>`; }
    if (m.tipo === "endurance") { const tr = rs.filter((r) => [ "treino", "prova", "teste" ].includes(r.tipo)); const km30 = tr.filter((r) => r.data >= P.somarDias(hoje(), -29)).reduce((s, r) => s + Number(r.dados?.distancia_km || 0), 0);
      const testes = tr.filter((r) => r.tipo === "teste" || r.tipo === "prova");
      corpo = `<div class="ac-mini"><div><span>Km em 30 dias</span><strong>${num(km30, 1)}</strong></div><div><span>Treinos em 30 dias</span><strong>${tr.filter((r) => r.data >= P.somarDias(hoje(), -29)).length}</strong></div>
        ${testes[0] ? `<div><span>${esc(testes[0].titulo)}</span><strong>${esc(tempoTxt(testes[0].dados?.tempo_s))}</strong><em>${esc(paceTxt(testes[0].dados?.pace_s_km))}</em></div>` : ""}</div>`; }
    const ult = rs.filter((r) => r.tipo !== "graduacao" || m.tipo === "luta").slice(0, 6);
    return `<article class="ac-cartao ac-alu-mod" data-borda="${esc(m.cor || "#999")}"><h3><span>${icone(m)}</span> ${esc(m.nome)} ${am.categoria ? chip(am.categoria) : ""}<span class="espaco"></span>
        <button type="button" class="link-botao" data-x="abrir" data-mod="${m.id}" data-am="${am.id}">abrir modalidade</button>${ed ? `<button type="button" class="link-botao" data-x="editar" data-mod="${m.id}" data-am="${am.id}">editar</button>` : ""}</h3>
      ${am.objetivo ? `<p class="ac-sub">🎯 ${esc(am.objetivo)}</p>` : ""}${corpo}
      ${ult.length ? `<ul class="ac-atencao">${ult.map((r) => `<li${ed && r.tipo !== "graduacao" ? ` class="clicavel" data-x="reg" data-id="${r.id}" data-mod="${m.id}" data-am="${am.id}"` : ""}><span class="ac-ic">${r.tipo === "graduacao" ? "🎖️" : r.tipo === "pr" ? "🏅" : r.tipo === "wod" ? "🔥" : r.tipo === "prova" ? "🏁" : "📝"}</span>
        <div><strong>${esc(r.titulo)}</strong><div class="ac-sub">${esc(P.dataBR(r.data))} · ${esc(TIPO_REG[r.tipo])}${r.tipo === "wod" ? " · " + esc(r.dados?.texto || "") + (r.dados?.rx ? " RX" : "") : r.tipo === "pr" ? " · " + (r.unidade === "s" ? esc(tempoTxt(r.valor)) : num(r.valor, 1) + " " + esc(r.unidade || "")) : r.dados?.distancia_km ? ` · ${num(r.dados.distancia_km, 1)} km em ${esc(tempoTxt(r.dados.tempo_s))}` : ""}${r.origem === "aluno" ? " · 📱 pelo aluno" : ""}</div></div></li>`).join("")}</ul>` : ""}
      ${ed ? `<div class="mini-acoes">${m.tipo === "luta" ? btn("graduar", "🎖️ Graduar") : ""}${m.tipo === "cross" ? btn("pr", "🏅 + Recorde") : ""}${m.tipo === "endurance" ? btn("treino", "🏃 + Treino / prova") : ""}</div>` : ""}</article>`;
  }

  // ---------------- registro ----------------
  P.pagina("modalidades", { titulo: "Modalidades", render(el, param) {
    const m = param?.mod && modDe(param.mod);
    if (m) return paginaMod(el, m, param.aba);
    return paginaLista(el);
  } });
  window.SKLAcadMod = { abaAluno, faixaHtml, matriculasDo, modDe, proximoPasso, tempoTxt };
  void ativo; void linkBase;
})();
