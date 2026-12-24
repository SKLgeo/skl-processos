// SKL Processos e Gestão — ramo Academia (segmento "academia", gravado pela SKL em proc_escritorios.config.segmento).
// Telas: Painel (no lugar do "Hoje"), Alunos (ficha com treino, avaliações, saúde, fotos de evolução, mensalidades,
// frequência e LGPD), Aulas e turmas (semana com reservas e presença), Treinos (fichas e biblioteca de exercícios),
// Aparelhos (manutenção) e Planos. Relatório de evolução e ficha de treino saem em PDF (P.imprimir).
// Dados sensíveis (saúde, avaliações, fotos): o banco só entrega à gerência e ao professor do aluno, e só grava depois
// da ciência da LGPD (proc_acad_ve_sensivel e gatilhos). A tela só explica o bloqueio; quem protege é o banco.
(() => {
  "use strict";
  const P = window.SKLProc; if (!P) return;
  const { esc } = P;
  const ativo = () => !!P.segAcademia?.();
  const E = () => P.estado.escritorio.id;
  const D = (n) => P.dados[n] || [];
  const eu = () => P.estado.usuario?.id;
  const papel = () => P.estado.perm?.papel;
  const gerencia = () => papel() === "administrador";
  const veSensivel = (a) => gerencia() || (papel() === "tecnico" && a.professor_id === eu());
  const podeEditar = () => P.pode("editar_processos");
  const hoje = () => P.hojeISO();

  // ---------------- rótulos ----------------
  const OBJ = { emagrecimento: "Emagrecimento", hipertrofia: "Hipertrofia", condicionamento: "Condicionamento físico", saude: "Saúde e qualidade de vida",
    desempenho: "Desempenho esportivo", reabilitacao: "Reabilitação" };
  const SIT = { experimental: [ "Aula experimental", "azul" ], ativo: [ "Ativo", "verde" ], trancado: [ "Trancado", "ambar" ], cancelado: [ "Cancelado", "" ] };
  const NIVEL = { iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado" };
  const GRUPOS = { peito: "Peito", costas: "Costas", ombros: "Ombros", biceps: "Bíceps", triceps: "Tríceps", pernas: "Pernas", gluteos: "Glúteos",
    panturrilha: "Panturrilha", abdomen: "Abdômen", cardio: "Cardio", mobilidade: "Mobilidade", outro: "Outro" };
  const MEDIDAS = [ [ "peito", "Peito" ], [ "cintura", "Cintura" ], [ "abdomen", "Abdômen" ], [ "quadril", "Quadril" ], [ "braco_d", "Braço direito" ],
    [ "braco_e", "Braço esquerdo" ], [ "coxa_d", "Coxa direita" ], [ "coxa_e", "Coxa esquerda" ], [ "panturrilha", "Panturrilha" ] ];
  const PROTOCOLOS = [ [ "Pollock 7 dobras", "Pollock 7 dobras" ], [ "Pollock 3 dobras", "Pollock 3 dobras" ], [ "Bioimpedância", "Bioimpedância" ],
    [ "Perímetros (fita)", "Perímetros (fita)" ], [ "Outro", "Outro" ] ];
  const DIAS = [ "Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb" ];
  const DIAS_LONGO = [ "Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado" ];
  const SIT_AP = { ok: [ "Funcionando", "verde" ], atencao: [ "Atenção", "ambar" ], manutencao: [ "Em manutenção", "ambar" ], parado: [ "Parado", "vermelho" ] };
  const CAT_AP = { musculacao: "Musculação", cardio: "Cardio", aulas: "Aulas", funcional: "Funcional", outro: "Outro" };
  const MESES_PLANO = { 1: "por mês", 2: "a cada 2 meses", 3: "por trimestre", 4: "a cada 4 meses", 6: "por semestre", 12: "por ano" };

  // mensagens de erro do banco (somadas às do app.js)
  const ERROS = {
    LGPD_PENDENTE: "Este aluno ainda não deu ciência da LGPD. Registre a ciência (aba LGPD) antes de lançar saúde, avaliações ou fotos.",
    SO_GERENCIA_OU_PROFESSOR: "Só a gerência e o professor responsável por este aluno veem e lançam esses dados.",
    LGPD_SO_PELO_BOTAO: "A ciência da LGPD só muda pelo botão da aba LGPD.",
    SO_GERENCIA_TROCA_PROFESSOR: "Só a gerência troca o professor responsável.",
    FOTOS_NAO_ACEITAS: "O aluno não autorizou fotos de evolução. Ele pode autorizar pelo app dele ou na aba LGPD.",
    "duplicate key": "Isso já foi registrado.",
  };
  const msgOrig = P.msgErro;
  P.msgErro = (e) => { const m = String(e?.message || e?.erro || e || ""); for (const [ k, v ] of Object.entries(ERROS)) if (m.includes(k)) return v; return msgOrig(e); };

  // ---------------- utilidades ----------------
  const pessoaDe = (a) => P.porId("pessoas", a?.pessoa_id) || {};
  const nomeDe = (a) => pessoaDe(a).nome || "—";
  const primeiro = (a) => { const p = pessoaDe(a); return p.apelido || (p.nome || "").split(" ")[0]; };
  const planoDe = (a) => P.porId("acad_planos", a?.plano_id);
  const iniciais = (n) => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase();
  const PALETA = [ "#2563EB", "#7C3AED", "#DB2777", "#EA580C", "#0D9488", "#16A34A", "#9333EA", "#0891B2", "#CA8A04", "#DC2626" ];
  const corDe = (t) => { let h = 0; for (const c of String(t || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PALETA[h % PALETA.length]; };
  const avatar = (n, cls = "") => `<span class="ac-avatar ${cls}" data-cor="${corDe(n)}">${esc(iniciais(n))}</span>`;
  const chip = (t, cls = "") => `<span class="ac-chip ${cls}">${esc(t)}</span>`;
  const idade = (nasc) => window.SKLRegras.idadeEm(nasc, P.hojeISO());
  const imc = (peso, alt) => peso && alt ? peso / Math.pow(alt / 100, 2) : null;
  const magra = (peso, g) => peso && g != null ? peso * (1 - g / 100) : null;
  const num = (v, c = 1) => v == null || v === "" || Number.isNaN(Number(v)) ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c });
  const dif = (v, c = 1, menosEhBom = true) => {
    if (v == null || Number.isNaN(v) || Math.abs(v) < 1e-9) return `<em>=</em>`;
    const bom = menosEhBom ? v < 0 : v > 0;
    return `<em class="${bom ? "bom" : "ruim"}">${v > 0 ? "+" : "−"}${num(Math.abs(v), c)}</em>`;
  };
  const segunda = (iso) => { const d = new Date(iso + "T12:00:00"); const w = d.getDay(); return P.somarDias(iso, w === 0 ? -6 : 1 - w); };
  const diaSemana = (iso) => new Date(iso + "T12:00:00").getDay();
  const hora = (t) => String(t || "").slice(0, 5);
  const linkBase = () => P.LINK || location.origin + location.pathname.replace(/[^/]*$/, "");

  // cores dinâmicas (a CSP não deixa style="" no HTML): data-cor = fundo, data-borda = borda da esquerda
  new MutationObserver(() => {
    document.querySelectorAll("[data-cor]").forEach((el) => { el.style.background = el.dataset.cor; el.removeAttribute("data-cor"); });
    document.querySelectorAll("[data-borda]").forEach((el) => { el.style.borderLeftColor = el.dataset.borda; el.removeAttribute("data-borda"); });
  }).observe(document.body, { childList: true, subtree: true });

  // ---------------- dados do aluno ----------------
  const recDe = (a) => D("recebiveis").filter((r) => r.projeto_id === a.projeto_id && r.situacao !== "cancelado");
  const atrasadas = (a) => recDe(a).filter((r) => r.situacao === "aberto" && r.vencimento && r.vencimento < hoje());
  const avalDe = (a) => D("acad_avaliacoes").filter((x) => x.aluno_id === a.id).sort((x, y) => x.data.localeCompare(y.data) || String(x.created_at).localeCompare(String(y.created_at)));
  const treinosDe = (a) => D("acad_treinos").filter((t) => t.aluno_id === a.id).sort((x, y) => (y.ativo - x.ativo) || String(y.inicio).localeCompare(String(x.inicio)));
  const saudeDe = (a) => D("acad_saude").find((s) => s.aluno_id === a.id) || null;
  const atividades = (a) => [
    ...D("acad_reservas").filter((r) => r.aluno_id === a.id && r.situacao === "presente").map((r) => ({ data: r.data, tipo: "aula", ref: r })),
    ...D("acad_treino_registros").filter((r) => r.aluno_id === a.id).map((r) => ({ data: r.data, tipo: "treino", ref: r })),
  ].filter((x) => x.data <= hoje()).sort((x, y) => y.data.localeCompare(x.data));
  const ultimaAtividade = (a) => atividades(a)[0]?.data || null;
  const diasParado = (a) => { const u = ultimaAtividade(a) || a.inicio; return u ? -P.diasAte(u) : 999; };
  const alunosVisiveis = () => D("acad_alunos");
  const ehAniversario = (a) => a.nascimento && a.nascimento.slice(5, 7) === hoje().slice(5, 7);

  // fotos: lidas sob demanda (pesam), com cache por aluno; o tempo real limpa o cache
  const fotos = {};
  async function carregarFotos(alunoId) {
    const { data, error } = await P.sb.from("proc_acad_fotos").select("*").eq("aluno_id", alunoId).order("data", { ascending: false }).order("created_at", { ascending: false });
    fotos[alunoId] = error ? [] : (data || []);
    return fotos[alunoId];
  }
  let fotosNovas = null;
  async function contarFotosNovas() {
    const vez = P.vezEmpresa();
    const { data } = await P.sb.from("proc_acad_fotos").select("id, aluno_id").eq("escritorio_id", E()).eq("enviado_por", "aluno").is("vista_em", null);
    if (vez !== P.vezEmpresa()) return [];
    fotosNovas = data || [];
    return fotosNovas;
  }
  let canalFotos = null;
  document.addEventListener("skl-proc-fechou", () => { fotosNovas = null; for (const k of Object.keys(fotos)) delete fotos[k]; if (canalFotos) { P.sb.removeChannel(canalFotos); canalFotos = null; } });
  document.addEventListener("skl-proc-entrou", () => {
    if (canalFotos) { P.sb.removeChannel(canalFotos); canalFotos = null; }
    if (!ativo()) return;
    fotosNovas = null;
    canalFotos = P.sb.channel("acad-fotos-" + E()).on("postgres_changes", { event: "*", schema: "public", table: "proc_acad_fotos", filter: `escritorio_id=eq.${E()}` }, () => {
      for (const k of Object.keys(fotos)) delete fotos[k];
      fotosNovas = null;
      if (!document.querySelector("dialog[open]")) P.redesenhar();
    }).subscribe();
  });

  // ---------------- gráfico de linha (SVG) ----------------
  function grafico(pontos, { meta = null, casas = 1, sufixo = "", w = 340, h = 150 } = {}) {
    const ps = pontos.filter((p) => p.y != null && !Number.isNaN(Number(p.y)));
    if (ps.length < 1) return `<p class="ac-sub">Sem dados ainda.</p>`;
    const xs = ps.map((p) => new Date(p.x + "T12:00:00").getTime());
    const ys = ps.map((p) => Number(p.y)).concat(meta != null ? [ Number(meta) ] : []);
    let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x0 === x1) { x0 -= 864e5 * 15; x1 += 864e5 * 15; }
    let y0 = Math.min(...ys), y1 = Math.max(...ys); const folga = Math.max((y1 - y0) * 0.15, 0.5); y0 -= folga; y1 += folga;
    const L = 34, R = 10, T = 14, B = 22;
    const X = (t) => L + (t - x0) / (x1 - x0) * (w - L - R), Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (h - T - B);
    const pts = ps.map((p, i) => [ X(xs[i]), Y(Number(p.y)) ]);
    const linha = pts.map(([ x, y ], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const area = `${linha} L${pts[pts.length - 1][0].toFixed(1)},${h - B} L${pts[0][0].toFixed(1)},${h - B} Z`;
    const marcas = [ y0 + folga, (y0 + y1) / 2, y1 - folga ];
    const fmtD = (t) => new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
    return `<svg class="ac-graf" viewBox="0 0 ${w} ${h}" role="img">
      ${marcas.map((v) => `<line class="eixo" x1="${L}" x2="${w - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text x="${L - 4}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${esc(num(v, casas))}</text>`).join("")}
      ${meta != null ? `<line class="meta" x1="${L}" x2="${w - R}" y1="${Y(meta).toFixed(1)}" y2="${Y(meta).toFixed(1)}"/><text x="${w - R}" y="${(Y(meta) - 4).toFixed(1)}" text-anchor="end">meta ${esc(num(meta, casas))}${esc(sufixo)}</text>` : ""}
      ${pts.length > 1 ? `<path class="area" d="${area}"/><path class="linha" d="${linha}"/>` : ""}
      ${pts.map(([ x, y ], i) => `<circle class="ponto ${ps[i].aluno ? "aluno" : ""}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${pts.length > 14 ? 2.5 : 3.5}"><title>${esc(P.dataBR(ps[i].x))}: ${esc(num(ps[i].y, casas))}${esc(sufixo)}${ps[i].aluno ? " (informado pelo aluno)" : ""}</title></circle>`).join("")}
      <text class="valor" x="${pts[pts.length - 1][0].toFixed(1)}" y="${(pts[pts.length - 1][1] - 8).toFixed(1)}" text-anchor="${pts.length > 1 ? "end" : "middle"}">${esc(num(ps[ps.length - 1].y, casas))}${esc(sufixo)}</text>
      <text x="${L}" y="${h - 5}">${esc(fmtD(x0))}</text><text x="${w - R}" y="${h - 5}" text-anchor="end">${esc(fmtD(x1))}</text>
    </svg>`;
  }

  // ======================================================================
  // PAINEL (no lugar do "Hoje")
  // ======================================================================
  function turmasDoDia(iso) {
    const w = diaSemana(iso);
    return D("acad_turmas").filter((t) => t.ativo && (t.dias || []).includes(w)).sort((a, b) => hora(a.hora).localeCompare(hora(b.hora)));
  }
  const reservasDa = (turmaId, iso) => D("acad_reservas").filter((r) => r.turma_id === turmaId && r.data === iso && r.situacao !== "cancelado");
  const ocupadas = (rs) => rs.filter((r) => r.situacao === "reservado" || r.situacao === "presente").length;

  function painel(el) {
    const h = hoje();
    const todos = alunosVisiveis();
    const ativos = todos.filter((a) => a.situacao === "ativo");
    const exper = todos.filter((a) => a.situacao === "experimental");
    const verFin = P.pode("ver_financeiro");
    const comAtraso = todos.filter((a) => a.situacao !== "cancelado" && atrasadas(a).length);
    const valorAtraso = comAtraso.reduce((s, a) => s + atrasadas(a).reduce((x, r) => x + Number(r.valor || 0), 0), 0);
    const aulas = turmasDoDia(h);
    const resHoje = aulas.reduce((s, t) => s + ocupadas(reservasDa(t.id, h)), 0);
    const treinosVenc = D("acad_treinos").filter((t) => t.ativo && t.validade && P.diasAte(t.validade) <= 7 && P.porId("acad_alunos", t.aluno_id)?.situacao === "ativo");
    const sumidos = ativos.filter((a) => diasParado(a) >= 14).sort((a, b) => diasParado(b) - diasParado(a));
    const aparelhos = D("acad_aparelhos").filter((x) => x.situacao !== "ok" || (x.proxima_manutencao && x.proxima_manutencao <= P.somarDias(h, 7)));
    const semLgpd = ativos.filter((a) => !a.lgpd_ciente_em);
    const aniv = [ ...ativos, ...exper ].filter(ehAniversario).sort((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)));
    if (fotosNovas === null) contarFotosNovas().then(() => { if (P.estado.pagina === "hoje" && ativo()) P.redesenhar(); });
    const novas = (fotosNovas || []).filter((f) => { const a = P.porId("acad_alunos", f.aluno_id); return a && veSensivel(a); });

    // presenças dos últimos 14 dias (aulas + treinos)
    const dias14 = Array.from({ length: 14 }, (_, i) => P.somarDias(h, i - 13));
    const contDia = Object.fromEntries(dias14.map((d) => [ d, 0 ]));
    for (const r of D("acad_reservas")) if (r.situacao === "presente" && r.data in contDia) contDia[r.data]++;
    for (const r of D("acad_treino_registros")) if (r.data in contDia) contDia[r.data]++;
    const maxDia = Math.max(1, ...Object.values(contDia));

    const kpi = (ic, rot, val, ir, cls = "") => `<button type="button" class="ac-kpi ${cls}" data-ir="${ir}"><div class="ac-kpi-ic">${ic}</div><span>${esc(rot)}</span><strong>${esc(val)}</strong></button>`;
    const atencao = [];
    if (verFin && comAtraso.length) atencao.push([ "💸", `${comAtraso.length} aluno${comAtraso.length > 1 ? "s" : ""} com mensalidade atrasada`, `${P.moeda(valorAtraso)} em aberto`, "atrasados" ]);
    if (novas.length) atencao.push([ "📸", `${novas.length} foto${novas.length > 1 ? "s" : ""} de evolução nova${novas.length > 1 ? "s" : ""}`, "enviadas pelos alunos no app", "fotos:" + novas[0].aluno_id ]);
    if (treinosVenc.length) atencao.push([ "📋", `${treinosVenc.length} ficha${treinosVenc.length > 1 ? "s" : ""} de treino vencendo ou vencida${treinosVenc.length > 1 ? "s" : ""}`, "hora de montar o próximo treino", "treinos" ]);
    if (sumidos.length) atencao.push([ "🚪", `${sumidos.length} aluno${sumidos.length > 1 ? "s" : ""} sem treinar há 14 dias ou mais`, "risco de desistência: vale uma mensagem", "sumidos" ]);
    if (aparelhos.length) atencao.push([ "🔧", `${aparelhos.length} aparelho${aparelhos.length > 1 ? "s" : ""} pedindo atenção`, "parados, em manutenção ou revisão vencendo", "aparelhos" ]);
    if (P.funcao("acad_loja") && window.SKLAcadLoja) { const pr = D("acad_produtos"); const b = pr.filter(window.SKLAcadLoja.baixo).length, v = pr.filter(window.SKLAcadLoja.vencendo).length;
      if (b || v) atencao.push([ "🛒", [ b ? `${b} produto${b > 1 ? "s" : ""} da loja abaixo do mínimo` : "", v ? `${v} vencendo em 30 dias` : "" ].filter(Boolean).join(" · "), "repor ou vender antes de vencer", "loja" ]); }
    if (semLgpd.length) atencao.push([ "🔒", `${semLgpd.length} aluno${semLgpd.length > 1 ? "s" : ""} sem a ciência da LGPD`, "sem ela não dá para lançar avaliação, saúde nem fotos", "lgpd" ]);

    el.innerHTML = `<div class="ac ac-pagina">
      <div class="ac-kpis">
        ${kpi("🏋️", "Alunos ativos", ativos.length, "alunos", "ok")}
        ${kpi("✨", "Em aula experimental", exper.length, "experimentais")}
        ${kpi("📅", `Aulas hoje · ${resHoje} reservas`, aulas.length, "aulas")}
        ${verFin ? kpi("💸", "Mensalidades atrasadas", P.moeda(valorAtraso), "atrasados", comAtraso.length ? "alerta" : "ok") : ""}
        ${kpi("📸", "Fotos novas para ver", novas.length, novas.length ? "fotos:" + novas[0].aluno_id : "alunos", novas.length ? "alerta" : "")}
        ${kpi("🔧", "Aparelhos com atenção", aparelhos.length, "aparelhos", aparelhos.length ? "alerta" : "ok")}
      </div>
      <div class="ac-grade-2">
        <div class="ac-cartao"><h3>📅 Aulas de hoje <span class="espaco"></span><button type="button" class="link-botao" data-ir="aulas">ver a semana</button></h3>
          ${aulas.length ? `<ul class="ac-atencao">${aulas.map((t) => { const rs = reservasDa(t.id, h); const o = ocupadas(rs); const esp = rs.filter((r) => r.situacao === "espera").length;
            return `<li class="clicavel" data-aula="${t.id}"><span class="ac-ic" data-cor="${esc(t.cor || "#EEF0F3")}">🕒</span><div><strong>${esc(hora(t.hora))} · ${esc(t.nome)}</strong>
              <div class="ac-sub">${esc(P.nomeUsuario(t.professor_id))}${t.sala ? " · " + esc(t.sala) : ""}</div></div><span class="espaco"></span>
              ${chip(`${o}/${t.vagas}`, o >= t.vagas ? "ambar" : "verde")}${esp ? chip(`+${esp} na espera`, "roxo") : ""}</li>`; }).join("")}</ul>`
            : `<p class="ac-vazio">Nenhuma aula hoje.</p>`}
        </div>
        <div class="ac-cartao"><h3>⚡ Precisa de atenção</h3>
          ${atencao.length ? `<ul class="ac-atencao">${atencao.map(([ ic, t, s, ir ]) => `<li class="clicavel" data-ir="${ir}"><span class="ac-ic">${ic}</span><div><strong>${esc(t)}</strong><div class="ac-sub">${esc(s)}</div></div><span class="espaco"></span><span>›</span></li>`).join("")}</ul>`
            : `<p class="ac-vazio">Tudo em dia por aqui. 💪</p>`}
        </div>
        <div class="ac-cartao"><h3>📈 Presenças nos últimos 14 dias</h3>
          <div class="barras">${dias14.map((d) => `<div class="barra-col"><div class="barra" data-altura="${Math.round(contDia[d] / maxDia * 100)}" title="${esc(P.dataBR(d))}: ${contDia[d]}"></div><small>${esc(DIAS[diaSemana(d)].slice(0, 1))}</small></div>`).join("")}</div>
          <p class="ac-sub">Aulas com presença marcada e treinos registrados (pela equipe ou pelo aluno no app).</p>
        </div>
        <div class="ac-cartao"><h3>🎂 Aniversariantes do mês</h3>
          ${aniv.length ? `<ul class="ac-atencao">${aniv.map((a) => `<li class="clicavel" data-aluno="${a.id}">${avatar(nomeDe(a))}<div><strong>${esc(nomeDe(a))}</strong><div class="ac-sub">dia ${esc(a.nascimento.slice(8))} · faz ${esc(idade(a.nascimento) + (a.nascimento.slice(5) > hoje().slice(5) ? 1 : 0))} anos</div></div>
            <span class="espaco"></span>${pessoaDe(a).celular ? `<button type="button" class="botao pequeno" data-parabens="${a.id}">🎉 Parabéns</button>` : ""}</li>`).join("")}</ul>`
            : `<p class="ac-vazio">Ninguém faz aniversário este mês.</p>`}
        </div>
      </div></div>`;
    el.onclick = (e) => {
      const pb = e.target.closest("[data-parabens]"); if (pb) { const a = P.porId("acad_alunos", pb.dataset.parabens);
        P.abrirWhatsApp(pessoaDe(a).celular, `Parabéns, ${primeiro(a)}! 🎉 A equipe da ${P.marcaAtual?.nome || P.estado.escritorio.nome} deseja um ótimo aniversário e um novo ano cheio de saúde e treinos! 💪`); return; }
      const al = e.target.closest("[data-aluno]"); if (al) return P.ir("alunos", { aluno: al.dataset.aluno });
      const au = e.target.closest("[data-aula]"); if (au) return dialogoAula(P.porId("acad_turmas", au.dataset.aula), h);
      const ir = e.target.closest("[data-ir]")?.dataset.ir; if (!ir) return;
      if (ir.startsWith("fotos:")) return P.ir("alunos", { aluno: ir.slice(6), aba: "fotos" });
      if ([ "atrasados", "sumidos", "lgpd", "experimentais" ].includes(ir)) { filtro.sit = ir; filtro.busca = ""; return P.ir("alunos"); }
      if (ir === "alunos") { filtro.sit = "ativos"; return P.ir("alunos"); }
      P.ir(ir);
    };
  }

  // ======================================================================
  // ALUNOS
  // ======================================================================
  const filtro = { busca: "", sit: "ativos", prof: "" };
  const FILTROS = [ [ "ativos", "Ativos" ], [ "experimentais", "Aula experimental" ], [ "atrasados", "Com mensalidade atrasada" ], [ "sumidos", "Sem treinar há 14+ dias" ],
    [ "lgpd", "Sem ciência da LGPD" ], [ "trancados", "Trancados" ], [ "cancelados", "Cancelados" ], [ "todos", "Todos" ] ];
  function passaFiltro(a) {
    const s = filtro.sit;
    if (s === "ativos" && a.situacao !== "ativo") return false;
    if (s === "experimentais" && a.situacao !== "experimental") return false;
    if (s === "trancados" && a.situacao !== "trancado") return false;
    if (s === "cancelados" && a.situacao !== "cancelado") return false;
    if (s === "atrasados" && !atrasadas(a).length) return false;
    if (s === "sumidos" && (a.situacao !== "ativo" || diasParado(a) < 14)) return false;
    if (s === "lgpd" && (a.lgpd_ciente_em || a.situacao === "cancelado")) return false;
    if (filtro.prof === "__meus" && a.professor_id !== eu()) return false;
    if (filtro.prof === "__sem" && a.professor_id) return false;
    if (filtro.prof && !filtro.prof.startsWith("__") && a.professor_id !== filtro.prof) return false;
    const p = pessoaDe(a);
    return P.contem(`${p.nome} ${p.apelido || ""} ${p.celular || ""} ${p.documento || ""}`, filtro.busca);
  }
  function cartaoAluno(a) {
    const pl = planoDe(a); const atr = atrasadas(a); const parado = a.situacao === "ativo" ? diasParado(a) : 0;
    const tr = D("acad_treinos").find((t) => t.aluno_id === a.id && t.ativo);
    return `<button type="button" class="ac-aluno ${[ "cancelado", "trancado" ].includes(a.situacao) ? "inativo" : ""}" data-aluno="${a.id}">${avatar(nomeDe(a))}
      <div class="ac-aluno-info"><strong>${esc(nomeDe(a))}</strong>
        <small>${esc(pl?.nome || "Sem plano")} · ${esc(a.professor_id ? P.nomeUsuario(a.professor_id) : "sem professor")}</small>
        <div class="ac-chips">${a.situacao !== "ativo" ? chip(SIT[a.situacao][0], SIT[a.situacao][1]) : ""}
          ${atr.length ? chip(`💸 ${atr.length} em atraso`, "vermelho") : ""}
          ${a.situacao === "ativo" && parado >= 14 ? chip(`${parado} dias sem treinar`, "ambar") : ""}
          ${tr && tr.validade && P.diasAte(tr.validade) < 0 ? chip("treino vencido", "ambar") : ""}
          ${!a.lgpd_ciente_em && a.situacao !== "cancelado" ? chip("🔒 LGPD pendente", "roxo") : ""}
          ${ehAniversario(a) ? chip("🎂 aniversário", "azul") : ""}</div></div></button>`;
  }
  function listaAlunos(el) {
    const profs = P.opEquipe();
    el.innerHTML = `<div class="ac ac-pagina">
      <div class="ac-barra">
        <input type="search" id="acBusca" placeholder="Buscar aluno por nome, celular ou CPF" value="${esc(filtro.busca)}">
        <select id="acSit">${FILTROS.map(([ k, t ]) => `<option value="${k}" ${filtro.sit === k ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
        <select id="acProf"><option value="">Todos os professores</option>${papel() === "tecnico" ? `<option value="__meus" ${filtro.prof === "__meus" ? "selected" : ""}>Só os meus alunos</option>` : ""}
          <option value="__sem" ${filtro.prof === "__sem" ? "selected" : ""}>Sem professor</option>
          ${profs.map(([ id, n ]) => `<option value="${esc(id)}" ${filtro.prof === id ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
        <span class="espaco"></span>
        ${P.pode("gerir_financeiro") ? `<button type="button" class="botao" data-a="gerarTodas" title="Cria as mensalidades dos próximos 35 dias de todos os alunos ativos">💸 Gerar mensalidades</button>` : ""}
        ${podeEditar() ? `<button type="button" class="botao-principal" data-a="novo">+ Novo aluno</button>` : ""}
      </div>
      <div id="acLista"></div></div>`;
    const desenhar = () => {
      const l = alunosVisiveis().filter(passaFiltro).sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), "pt-BR"));
      el.querySelector("#acLista").innerHTML = `<p class="ac-sub">${l.length} aluno${l.length === 1 ? "" : "s"}</p>
        ${l.length ? `<div class="ac-alunos">${l.map(cartaoAluno).join("")}</div>` : `<p class="ac-vazio">Nenhum aluno com esse filtro.</p>`}`;
    };
    desenhar();
    el.querySelector("#acBusca").oninput = (e) => { filtro.busca = e.target.value; desenhar(); };
    el.querySelector("#acSit").onchange = (e) => { filtro.sit = e.target.value; desenhar(); };
    el.querySelector("#acProf").onchange = (e) => { filtro.prof = e.target.value; desenhar(); };
    el.onclick = async (e) => {
      const al = e.target.closest("[data-aluno]"); if (al) return P.ir("alunos", { aluno: al.dataset.aluno });
      const a = e.target.closest("[data-a]")?.dataset.a;
      if (a === "novo") return formAluno(null);
      if (a === "gerarTodas") return gerarMensalidades(null);
    };
  }
  async function gerarMensalidades(aluno) {
    const { data, error } = await P.sb.rpc("proc_acad_mensalidades_gerar", { p_escritorio: E(), p_ate: P.somarDias(hoje(), 35), p_aluno: aluno?.id || null });
    if (error) return P.toast(P.msgErro(error));
    P.toast(data ? `${data} mensalidade${data > 1 ? "s" : ""} criada${data > 1 ? "s" : ""}.` : "Nada a gerar: as mensalidades dos próximos 35 dias já existem.");
    await P.carregar([ "recebiveis" ]); P.redesenhar();
  }

  async function formAluno(a) {
    const p = a ? pessoaDe(a) : {};
    const planos = D("acad_planos").filter((x) => x.ativo || x.id === a?.plano_id).map((x) => [ x.id, `${x.nome} — ${P.moeda(x.valor)} ${MESES_PLANO[x.meses] || ""}` ]);
    const podeProfessor = !a || gerencia();
    const r = await P.form({
      titulo: a ? "Editar aluno" : "Novo aluno",
      subtitulo: a ? "" : "Cria o aluno, a matrícula e (se houver plano) as mensalidades. Dados de saúde ficam nas abas protegidas da ficha.",
      campos: [
        { tipo: "titulo", rotulo: "Dados pessoais" },
        { id: "nome", rotulo: "Nome completo", obrig: true },
        { id: "apelido", rotulo: "Como prefere ser chamado" },
        { id: "celular", rotulo: "Celular / WhatsApp", tipo: "tel" },
        { id: "email", rotulo: "E-mail", tipo: "email" },
        { id: "documento", rotulo: "CPF" },
        { id: "nascimento", rotulo: "Nascimento", tipo: "date" },
        { id: "sexo", rotulo: "Sexo", tipo: "select", opcoes: [ [ "f", "Feminino" ], [ "m", "Masculino" ], [ "o", "Outro / prefiro não dizer" ] ] },
        { id: "objetivo", rotulo: "Objetivo principal", tipo: "select", opcoes: Object.entries(OBJ) },
        { tipo: "titulo", rotulo: "Matrícula" },
        { id: "plano_id", rotulo: "Plano", tipo: "select", opcoes: planos },
        ...(podeProfessor ? [ { id: "professor_id", rotulo: "Professor / personal responsável", tipo: "select", opcoes: P.opEquipe(), ajuda: "Só ele e a gerência veem saúde, avaliações e fotos deste aluno." } ] : []),
        { id: "situacao", rotulo: "Situação", tipo: "select", vazio: false, opcoes: Object.entries(SIT).map(([ k, [ t ] ]) => [ k, t ]) },
        { id: "inicio", rotulo: "Início", tipo: "date", obrig: true },
        { id: "dia_vencimento", rotulo: "Dia do vencimento", tipo: "number", passo: "1", ajuda: "De 1 a 28." },
        { tipo: "titulo", rotulo: "Contatos de apoio" },
        { id: "emergencia_nome", rotulo: "Contato de emergência" },
        { id: "emergencia_contato", rotulo: "Telefone de emergência", tipo: "tel" },
        { id: "responsavel_nome", rotulo: "Responsável (menor de idade)" },
        { id: "responsavel_contato", rotulo: "Telefone do responsável", tipo: "tel" },
        { id: "observacoes", rotulo: "Observações gerais (não coloque dados de saúde aqui)", tipo: "textarea" },
      ],
      valores: a ? { ...a, nome: p.nome, apelido: p.apelido, celular: p.celular, email: p.email, documento: p.documento }
        : { situacao: "ativo", inicio: hoje(), dia_vencimento: Math.min(28, Number(hoje().slice(8))), professor_id: papel() === "tecnico" ? eu() : "" },
      salvarTexto: a ? "Salvar" : "Cadastrar aluno",
      aoSalvar: async (v) => {
        const dv = Math.max(1, Math.min(28, Number(v.dia_vencimento || 10)));
        const dados = { ...v, dia_vencimento: dv, id: a?.id || null, version: a?.version };
        if (!podeProfessor) delete dados.professor_id;
        const { data, error } = await P.sb.rpc("proc_acad_aluno_salvar", { p_escritorio: E(), p_dados: dados });
        if (error) throw error;
        return data;
      },
    });
    if (!r) return;
    await P.carregar([ "acad_alunos", "pessoas", "projetos" ]);
    if (!a && r.plano_id && r.situacao === "ativo" && P.pode("gerir_financeiro")) await gerarMensalidades(r);
    P.toast(a ? "Aluno salvo." : "Aluno cadastrado.");
    P.ir("alunos", { aluno: r.id, aba: a ? undefined : "lgpd" });
  }

  // ---------------- ficha do aluno ----------------
  const ABAS = [ [ "resumo", "Resumo" ], [ "treino", "🏋️ Treino" ], [ "modalidades", "🥋 Modalidades" ], [ "avaliacoes", "📏 Avaliações", true ], [ "saude", "❤️ Saúde", true ], [ "fotos", "📸 Fotos", true ],
    [ "mensalidades", "💸 Mensalidades" ], [ "frequencia", "📅 Frequência" ], [ "lgpd", "🔒 LGPD" ] ];
  const abaAtual = {};
  function fichaAluno(el, a, abaPedida) {
    if (abaPedida) abaAtual[a.id] = abaPedida;
    const aba = abaAtual[a.id] || "resumo";
    const p = pessoaDe(a); const pl = planoDe(a); const atr = atrasadas(a); const id = idade(a.nascimento);
    const novasDoAluno = (fotosNovas || []).filter((f) => f.aluno_id === a.id).length;
    el.innerHTML = `<div class="ac ac-pagina">
      <button type="button" class="ac-voltar" data-a="voltar">← Alunos</button>
      <section class="ac-hero">
        <div class="ac-hero-topo">${avatar(p.nome, "grande")}<div>
          <h2>${esc(p.nome)}</h2>
          <div class="ac-hero-sub">${[ id != null ? `${id} anos` : "", a.objetivo ? OBJ[a.objetivo] : "", `aluno desde ${P.dataBR(a.inicio)}` ].filter(Boolean).map(esc).join(" · ")}</div>
          <div class="ac-chips">${chip(SIT[a.situacao][0])}${chip(pl ? pl.nome : "Sem plano")}${chip("👤 " + (a.professor_id ? P.nomeUsuario(a.professor_id) : "sem professor"))}
            ${atr.length ? chip(`💸 ${atr.length} mensalidade${atr.length > 1 ? "s" : ""} em atraso`, "vermelho") : ""}${!a.lgpd_ciente_em ? chip("🔒 LGPD pendente", "ambar") : ""}</div>
        </div></div>
        <div class="ac-hero-acoes">
          ${podeEditar() ? `<button type="button" data-a="editar">✏️ Editar</button>` : ""}
          ${p.celular ? `<button type="button" data-a="whats">💬 WhatsApp</button>` : ""}
          ${P.funcao("portal") && podeEditar() ? `<button type="button" data-a="app">📱 App do aluno</button>` : ""}
          ${veSensivel(a) && a.lgpd_ciente_em ? `<button type="button" class="destaque" data-a="relatorio">📈 Relatório de evolução</button>` : ""}
        </div>
      </section>
      <nav class="ac-abas">${ABAS.map(([ k, t, sens ]) => `<button type="button" data-aba="${k}" class="${aba === k ? "ativo" : ""}" ${sens && !veSensivel(a) ? 'title="Só a gerência e o professor do aluno"' : ""}>${esc(t)}${k === "fotos" && novasDoAluno && veSensivel(a) ? `<span class="ac-cont">${novasDoAluno}</span>` : ""}${k === "mensalidades" && atr.length ? `<span class="ac-cont">${atr.length}</span>` : ""}</button>`).join("")}</nav>
      <div id="acAba"></div></div>`;
    const alvo = el.querySelector("#acAba");
    ({ resumo: abaResumo, treino: abaTreino, modalidades: (al, x) => window.SKLAcadMod ? window.SKLAcadMod.abaAluno(al, x) : (al.innerHTML = ""), avaliacoes: abaAvaliacoes, saude: abaSaude, fotos: abaFotos, mensalidades: abaMensalidades, frequencia: abaFrequencia, lgpd: abaLgpd }[aba] || abaResumo)(alvo, a);
    el.onclick = async (e) => {
      const ab = e.target.closest("[data-aba]")?.dataset.aba; if (ab) { abaAtual[a.id] = ab; return fichaAluno(el, P.porId("acad_alunos", a.id), null); }
      const t = e.target.closest("[data-a]"); if (!t) return;
      const acao = t.dataset.a;
      if (acao === "voltar") return P.ir("alunos");
      if (acao === "editar") return formAluno(a);
      if (acao === "whats") return P.abrirWhatsApp(p.celular, `Olá, ${primeiro(a)}! `);
      if (acao === "app") return dialogoApp(a);
      if (acao === "relatorio") return relatorioEvolucao(a);
      await acaoFicha(acao, t, a);
    };
  }

  // gate dos dados sensíveis: quem não pode ver recebe a explicação; sem LGPD, o convite para registrar a ciência
  function protegido(alvo, a, conteudo, { fotos: exigeFotos = false } = {}) {
    if (!veSensivel(a)) {
      alvo.innerHTML = `<div class="ac-cadeado"><div class="ac-cadeado-ic">🔒</div><div><h4>Dados de saúde protegidos</h4>
        <p>Pela LGPD (dados sensíveis), só a gerência e o professor responsável por ${esc(primeiro(a))} veem e lançam saúde, avaliações físicas e fotos de evolução.</p>
        <p class="ac-sub">Professor responsável: ${esc(a.professor_id ? P.nomeUsuario(a.professor_id) : "nenhum definido — a gerência define em Editar")}.</p></div></div>`;
      return;
    }
    if (!a.lgpd_ciente_em) {
      alvo.innerHTML = `<div class="ac-cadeado"><div class="ac-cadeado-ic">📝</div><div><h4>Falta a ciência da LGPD</h4>
        <p>Antes de guardar dados de saúde de ${esc(primeiro(a))}, o aluno precisa ler e dar ciência do termo. Ele pode fazer pelo app do aluno, ou você registra aqui, presencialmente.</p>
        ${podeEditar() ? `<button type="button" class="botao-principal" data-a="lgpdRegistrar">Registrar a ciência agora</button>` : ""}</div></div>`;
      return;
    }
    if (exigeFotos && !a.fotos_aceitas) {
      alvo.innerHTML = `<div class="ac-cadeado"><div class="ac-cadeado-ic">📷</div><div><h4>Fotos de evolução não autorizadas</h4>
        <p>${esc(primeiro(a))} deu ciência da LGPD mas não autorizou fotos. Enviar fotos é opcional: o aluno pode autorizar no app dele, ou você registra a autorização na aba LGPD.</p>
        ${podeEditar() ? `<button type="button" class="botao" data-a="lgpdRegistrar">Registrar autorização de fotos</button>` : ""}</div></div>`;
      return;
    }
    conteudo();
  }

  // ---- resumo
  function abaResumo(alvo, a) {
    const av = avalDe(a); const ult = av[av.length - 1]; const pri = av[0];
    const ultCompleta = [ ...av ].reverse().find((x) => !x.informado_pelo_aluno && x.gordura_pct != null);
    const tr = treinosDe(a).find((t) => t.ativo);
    const atv = atividades(a); const em30 = atv.filter((x) => -P.diasAte(x.data) <= 30).length;
    const rec = recDe(a); const prox = rec.filter((r) => r.situacao === "aberto").sort((x, y) => String(x.vencimento).localeCompare(String(y.vencimento)))[0];
    const sens = veSensivel(a) && a.lgpd_ciente_em;
    const s = saudeDe(a);
    alvo.innerHTML = `<div class="ac-cartao"><div class="ac-mini">
        ${sens && ult ? `<div><span>Peso atual</span><strong>${esc(num(ult.peso))} kg</strong>${pri && pri !== ult ? dif(ult.peso - pri.peso, 1, a.objetivo !== "hipertrofia") + ` <span>desde ${esc(P.dataBR(pri.data))}</span>` : ""}</div>` : ""}
        ${sens && ultCompleta ? `<div><span>Gordura corporal</span><strong>${esc(num(ultCompleta.gordura_pct))}%</strong>${pri?.gordura_pct != null && pri !== ultCompleta ? dif(ultCompleta.gordura_pct - pri.gordura_pct) : ""}</div>` : ""}
        ${sens && ult?.altura_cm ? `<div><span>IMC</span><strong>${esc(num(imc(ult.peso, ult.altura_cm)))}</strong></div>` : ""}
        <div><span>Frequência (30 dias)</span><strong>${em30}</strong><span>${em30 >= 12 ? "excelente" : em30 >= 6 ? "boa" : em30 ? "pode melhorar" : "sem registro"}</span></div>
        <div><span>Último treino ou aula</span><strong>${atv[0] ? esc(P.dataBR(atv[0].data)) : "—"}</strong><span>${atv[0] ? esc(P.quando(atv[0].data).txt) : ""}</span></div>
        <div><span>Ficha de treino</span><strong>${tr ? esc(tr.nome.length > 18 ? tr.nome.slice(0, 17) + "…" : tr.nome) : "—"}</strong><span>${tr?.validade ? (P.diasAte(tr.validade) < 0 ? "vencida" : `vale até ${P.dataBR(tr.validade)}`) : "sem validade"}</span></div>
        ${P.pode("ver_financeiro") ? `<div><span>Próxima mensalidade</span><strong>${prox ? esc(P.moeda(prox.valor)) : "—"}</strong><span>${prox ? esc(P.dataBR(prox.vencimento)) : ""}</span></div>` : ""}
      </div></div>
      ${sens && s && (s.restricoes || s.lesoes) ? `<div class="ac-cartao"><h3>⚠️ Cuidados no treino</h3><p>${esc([ s.restricoes, s.lesoes ].filter(Boolean).join(" · "))}</p></div>` : ""}
      ${sens && av.length > 1 ? `<div class="ac-cartao"><h3>Evolução do peso</h3>${grafico(av.map((x) => ({ x: x.data, y: x.peso, aluno: x.informado_pelo_aluno })), { meta: s?.meta_peso, sufixo: " kg" })}</div>` : ""}
      ${a.observacoes ? `<div class="ac-cartao"><h3>Observações</h3><p>${esc(a.observacoes)}</p></div>` : ""}`;
  }

  // ---- treino
  const letraAtual = {};
  function abaTreino(alvo, a) {
    const ts = treinosDe(a);
    const desenharTreino = (t) => {
      const divs = t.divisoes || []; const L = letraAtual[t.id] && divs.some((d) => d.letra === letraAtual[t.id]) ? letraAtual[t.id] : divs[0]?.letra;
      const d = divs.find((x) => x.letra === L) || { itens: [] };
      const feitos = D("acad_treino_registros").filter((r) => r.treino_id === t.id).sort((x, y) => y.data.localeCompare(x.data)).slice(0, 10);
      const venc = t.validade ? P.diasAte(t.validade) : null;
      return `<article class="ac-treino ${t.ativo ? "" : "inativo"}">
        <div class="ac-treino-cab"><div><h4>${esc(t.nome)}</h4>
          <div class="ac-chips">${t.nivel ? chip(NIVEL[t.nivel] || t.nivel) : ""}${t.objetivo ? chip(OBJ[t.objetivo] || t.objetivo) : ""}${chip("👤 " + P.nomeUsuario(t.professor_id))}
            ${!t.ativo ? chip("desativada") : venc == null ? "" : venc < 0 ? chip(`venceu ${P.dataBR(t.validade)}`, "vermelho") : venc <= 7 ? chip(`vence em ${venc} dia${venc === 1 ? "" : "s"}`, "ambar") : chip(`até ${P.dataBR(t.validade)}`, "verde")}</div></div>
          <span class="espaco"></span>
          <div class="mini-acoes">
            ${t.ativo && podeEditar() ? `<button type="button" class="botao pequeno" data-a="feito" data-id="${t.id}">✓ Treino feito</button>` : ""}
            <button type="button" class="botao pequeno" data-a="imprimirTreino" data-id="${t.id}">🖨️ Imprimir</button>
            ${podeEditar() ? `<button type="button" class="botao pequeno" data-a="editarTreino" data-id="${t.id}">✏️ Editar</button>
              <button type="button" class="link-botao" data-a="duplicarTreino" data-id="${t.id}">duplicar</button>
              <button type="button" class="link-botao" data-a="ativarTreino" data-id="${t.id}">${t.ativo ? "desativar" : "reativar"}</button>` : ""}
          </div></div>
        <div class="ac-letras">${divs.map((x) => `<button type="button" data-letra="${esc(x.letra)}" data-treino="${t.id}" class="${x.letra === L ? "ativo" : ""}"><b>${esc(x.letra)}</b>${esc(x.nome || "")}</button>`).join("")}</div>
        <ol class="ac-exercicios">${(d.itens || []).map((it) => { const ex = P.porId("acad_exercicios", it.exercicio_id);
          return `<li><div><strong>${esc(it.nome || ex?.nome || "")}</strong><small>${esc([ ex?.equipamento, it.obs ].filter(Boolean).join(" · "))}</small></div>
            <div class="ac-series"><b>${esc(it.series || "")}${it.reps ? " × " + esc(it.reps) : ""}</b><span>${esc([ it.carga, it.descanso ? `${it.descanso}s descanso` : "" ].filter(Boolean).join(" · "))}</span></div></li>`; }).join("") || `<li class="ac-sub">Sem exercícios nesta divisão.</li>`}</ol>
        ${t.observacoes ? `<p class="ac-sub ac-treino-obs">💡 ${esc(t.observacoes)}</p>` : ""}
        <div class="ac-feitos"><span class="ac-sub">Feitos:</span>${feitos.length ? feitos.map((r) => `<span class="ac-feito" title="${r.origem === "aluno" ? "marcado pelo aluno no app" : "marcado pela equipe"}">${esc(r.divisao)} · ${esc(P.dataBR(r.data).slice(0, 5))}${r.origem === "aluno" ? " 📱" : ""}</span>`).join("") : `<span class="ac-sub">nenhum registro ainda</span>`}</div>
      </article>`;
    };
    alvo.innerHTML = `<div class="ac-pagina">
      ${podeEditar() ? `<div class="ac-barra"><span class="ac-sub">A ficha aparece no app do aluno, com a divisão do dia e o botão para marcar como feito.</span><span class="espaco"></span><button type="button" class="botao-principal" data-a="novoTreino">+ Montar treino</button></div>` : ""}
      ${ts.length ? ts.map(desenharTreino).join("") : `<p class="ac-vazio">${esc(primeiro(a))} ainda não tem ficha de treino.</p>`}</div>`;
    alvo.querySelectorAll("[data-letra]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); letraAtual[b.dataset.treino] = b.dataset.letra; abaTreino(alvo, a); });
  }

  // ---- avaliações (dobras/fita e bioimpedância)
  function abaAvaliacoes(alvo, a) {
    protegido(alvo, a, () => {
      const av = avalDe(a); const s = saudeDe(a);
      const comp = av.filter((x) => !x.informado_pelo_aluno);
      const bios = comBio(av);
      alvo.innerHTML = `<div class="ac-pagina">
        <div class="ac-barra"><span class="ac-sub">${av.length} registro${av.length === 1 ? "" : "s"} · os pontos dourados são pesos informados pelo próprio aluno no app.</span><span class="espaco"></span>
          ${podeEditar() ? `<button type="button" class="botao" data-a="novaBio">⚡ Bioimpedância</button><button type="button" class="botao-principal" data-a="novaAval">+ Avaliação (dobras / fita)</button>` : ""}</div>
        ${bios.length ? painelBio(a, bios) : ""}
        ${av.length ? `<div class="ac-cartao"><h3>Composição e medidas</h3><div class="ac-graficos">
          <div><h5>Peso (kg)</h5>${grafico(av.map((x) => ({ x: x.data, y: x.peso, aluno: x.informado_pelo_aluno })), { meta: s?.meta_peso, sufixo: " kg" })}</div>
          <div><h5>Gordura corporal (%)</h5>${grafico(comp.map((x) => ({ x: x.data, y: x.gordura_pct })), { meta: s?.meta_gordura, sufixo: "%" })}</div>
          <div><h5>Massa magra (kg)</h5>${grafico(comp.map((x) => ({ x: x.data, y: magra(x.peso, x.gordura_pct) })), { sufixo: " kg" })}</div>
          <div><h5>Cintura (cm)</h5>${grafico(comp.map((x) => ({ x: x.data, y: x.medidas?.cintura })), { sufixo: " cm" })}</div>
        </div></div>
        <div class="ac-cartao tabela-rol"><table class="tabela"><thead><tr><th>Data</th><th>Tipo</th><th>Peso</th><th>IMC</th><th>Gordura</th><th>Massa magra</th><th>Músculo</th><th>Visceral</th><th>Cintura</th><th>Quem lançou</th><th></th></tr></thead><tbody>
          ${[ ...av ].reverse().map((x) => `<tr><td>${esc(P.dataBR(x.data))}</td><td>${x.informado_pelo_aluno ? "Peso" : temBio(x) ? chip("⚡ bio", "azul") : esc(x.protocolo || "—")}</td>
            <td>${esc(num(x.peso))} kg</td><td>${esc(num(imc(x.peso, x.altura_cm)))}</td>
            <td>${x.gordura_pct != null ? esc(num(x.gordura_pct)) + "%" : "—"}</td><td>${x.gordura_pct != null ? esc(num(magra(x.peso, x.gordura_pct))) + " kg" : "—"}</td>
            <td>${x.bio?.musculo_kg != null ? esc(num(x.bio.musculo_kg)) + " kg" : "—"}</td><td>${x.bio?.visceral != null ? esc(x.bio.visceral) : "—"}</td>
            <td>${esc(num(x.medidas?.cintura))}</td>
            <td>${x.informado_pelo_aluno ? chip("📱 o aluno", "ambar") : esc(P.nomeUsuario(x.avaliador_id || x.created_by))}</td>
            <td>${podeEditar() ? `<button type="button" class="link-botao" data-a="editarAval" data-id="${x.id}">editar</button>` : ""}</td></tr>`).join("")}
        </tbody></table></div>` : `<p class="ac-vazio">Nenhuma avaliação ainda. Faça a primeira para acompanhar a evolução.</p>`}</div>`;
    });
  }

  // bioimpedância: o que a balança entrega (guardado em proc_acad_avaliacoes.bio). dir: "mais"/"menos" = qual sentido é melhora.
  const BIO = [
    [ "musculo_kg", "Massa muscular esquelética", "kg", 1, "mais" ],
    [ "massa_gorda_kg", "Massa de gordura", "kg", 1, "menos" ],
    [ "visceral", "Gordura visceral (nível)", "", 0, "menos" ],
    [ "agua_pct", "Água corporal", "%", 1, "mais" ],
    [ "tmb_kcal", "Metabolismo basal (TMB)", "kcal", 0, "mais" ],
    [ "idade_metabolica", "Idade metabólica", "anos", 0, "menos" ],
    [ "massa_ossea_kg", "Massa óssea", "kg", 1, null ],
    [ "angulo_fase", "Ângulo de fase", "°", 1, "mais" ],
  ];
  const SEG = [ [ "bd", "Braço direito" ], [ "be", "Braço esquerdo" ], [ "tr", "Tronco" ], [ "pd", "Perna direita" ], [ "pe", "Perna esquerda" ] ];
  const temBio = (x) => x && x.bio && Object.keys(x.bio).length > 0;
  const comBio = (av) => av.filter(temBio);
  P.acadBio = { BIO, SEG, temBio };
  // faixas de referência simples, só como orientação (fabricantes variam): visceral 1–12 adequado; água por sexo
  function faixaBio(k, v, a) {
    if (v == null) return "";
    if (k === "visceral") return v <= 9 ? chip("adequado", "verde") : v <= 12 ? chip("atenção", "ambar") : chip("elevado", "vermelho");
    if (k === "agua_pct") { const [ lo, hi ] = a?.sexo === "m" ? [ 50, 65 ] : [ 45, 60 ]; return v < lo ? chip("baixa", "ambar") : v > hi ? chip("alta", "ambar") : chip("adequada", "verde"); }
    if (k === "idade_metabolica") { const i = idade(a?.nascimento); if (i == null) return ""; return v <= i ? chip(`≤ idade real (${i})`, "verde") : chip(`acima da idade real (${i})`, "ambar"); }
    return "";
  }
  function painelBio(a, bios) {
    const pri = bios[0], ult = bios[bios.length - 1]; const varias = bios.length > 1;
    const cards = BIO.filter(([ k ]) => ult.bio[k] != null).map(([ k, rot, un, c, dir ]) => {
      const d = varias && pri.bio[k] != null ? ult.bio[k] - pri.bio[k] : null;
      return `<div class="ac-bio-card"><span>${esc(rot)}</span><strong>${esc(num(ult.bio[k], c))}<small>${esc(un)}</small></strong>
        ${d != null ? dif(d, c, dir !== "mais") : ""}${faixaBio(k, ult.bio[k], a)}</div>`;
    }).join("");
    const temSeg = SEG.some(([ s ]) => ult.bio["seg_musc_" + s] != null || ult.bio["seg_gord_" + s] != null);
    const seg = (s, rot) => { const m = ult.bio["seg_musc_" + s], g = ult.bio["seg_gord_" + s];
      const dm = varias && pri.bio["seg_musc_" + s] != null && m != null ? m - pri.bio["seg_musc_" + s] : null;
      return `<div class="ac-seg ac-seg-${s}"><b>${esc(rot)}</b>${m != null ? `<span>💪 ${esc(num(m, 2))} kg ${dm != null ? dif(dm, 2, false) : ""}</span>` : ""}${g != null ? `<span>🟡 ${esc(num(g))}% gordura</span>` : ""}</div>`; };
    const assim = (x, y) => { const m1 = ult.bio["seg_musc_" + x], m2 = ult.bio["seg_musc_" + y]; if (m1 == null || m2 == null) return null; return Math.abs(m1 - m2) / Math.max(m1, m2) * 100; };
    const ab = assim("bd", "be"), ap = assim("pd", "pe");
    return `<div class="ac-cartao ac-bio"><h3>⚡ Bioimpedância <span class="ac-sub">· última em ${esc(P.dataBR(ult.data))}${varias ? `, comparada com ${esc(P.dataBR(pri.data))}` : ""}</span></h3>
      <div class="ac-bio-cards">${cards}</div>
      <div class="ac-graficos">
        <div><h5>Massa muscular (kg)</h5>${grafico(bios.map((x) => ({ x: x.data, y: x.bio.musculo_kg })), { sufixo: " kg" })}</div>
        <div><h5>Massa de gordura (kg)</h5>${grafico(bios.map((x) => ({ x: x.data, y: x.bio.massa_gorda_kg })), { sufixo: " kg" })}</div>
        <div><h5>Gordura visceral (nível)</h5>${grafico(bios.map((x) => ({ x: x.data, y: x.bio.visceral })), { casas: 0 })}</div>
        <div><h5>Metabolismo basal (kcal)</h5>${grafico(bios.map((x) => ({ x: x.data, y: x.bio.tmb_kcal })), { casas: 0 })}</div>
      </div>
      ${temSeg ? `<h5>Análise segmentar</h5><div class="ac-boneco">${seg("bd", "Braço D")}${seg("tr", "Tronco")}${seg("be", "Braço E")}${seg("pd", "Perna D")}<div class="ac-seg-vazio">🧍</div>${seg("pe", "Perna E")}</div>
        ${(ab != null && ab > 8) || (ap != null && ap > 8) ? `<p class="ac-sub">⚠️ Diferença de músculo entre os lados acima de 8%${ab != null && ab > 8 ? ` nos braços (${num(ab)}%)` : ""}${ap != null && ap > 8 ? ` nas pernas (${num(ap)}%)` : ""}: vale um trabalho unilateral.</p>` : ""}` : ""}
      <p class="ac-sub">Faixas apenas como orientação: os valores de referência mudam conforme a balança. Para comparar, meça sempre no mesmo aparelho, no mesmo horário, em jejum e sem treinar antes.</p></div>`;
  }

  async function formAvaliacao(a, x, { bio = false } = {}) {
    const ant = avalDe(a).filter((y) => !y.informado_pelo_aluno).pop();
    const ehBio = bio || temBio(x) || x?.protocolo === "Bioimpedância";
    const valores = x ? { ...x, ...Object.fromEntries(MEDIDAS.map(([ k ]) => [ "m_" + k, x.medidas?.[k] ])), ...Object.fromEntries(Object.entries(x.bio || {}).map(([ k, v ]) => [ "b_" + k, v ])) }
      : { data: hoje(), altura_cm: ant?.altura_cm, protocolo: ehBio ? "Bioimpedância" : (ant?.protocolo && ant.protocolo !== "Bioimpedância" ? ant.protocolo : "Pollock 7 dobras") };
    const camposBio = ehBio ? [
      { tipo: "titulo", rotulo: "⚡ Bioimpedância (copie do papel ou da tela da balança)" },
      ...BIO.map(([ k, t, un ]) => ({ id: "b_" + k, rotulo: un ? `${t} (${un})` : t, tipo: "number", passo: "0.01" })),
      { tipo: "titulo", rotulo: "Segmentar (opcional): músculo em kg e gordura em %" },
      ...SEG.flatMap(([ s, t ]) => [ { id: "b_seg_musc_" + s, rotulo: `${t} — músculo (kg)`, tipo: "number", passo: "0.01" }, { id: "b_seg_gord_" + s, rotulo: `${t} — gordura (%)`, tipo: "number", passo: "0.1" } ]),
    ] : [];
    await P.form({
      titulo: x ? "Editar avaliação" : ehBio ? "Nova avaliação por bioimpedância" : "Nova avaliação física", subtitulo: `${nomeDe(a)} · dado sensível (LGPD): só a gerência e o professor veem.`,
      campos: [
        { id: "data", rotulo: "Data", tipo: "date", obrig: true },
        { id: "peso", rotulo: "Peso (kg)", tipo: "number", passo: "0.1", obrig: true },
        { id: "altura_cm", rotulo: "Altura (cm)", tipo: "number", passo: "0.5" },
        { id: "gordura_pct", rotulo: "Gordura corporal (%)", tipo: "number", passo: "0.1" },
        { id: "protocolo", rotulo: "Protocolo", tipo: "select", opcoes: PROTOCOLOS },
        ...camposBio,
        { tipo: "titulo", rotulo: "Medidas (cm)" },
        ...MEDIDAS.map(([ k, t ]) => ({ id: "m_" + k, rotulo: t, tipo: "number", passo: "0.1" })),
        { tipo: "titulo", rotulo: "Sinais" },
        { id: "pa_sistolica", rotulo: "Pressão — máxima", tipo: "number", passo: "1" },
        { id: "pa_diastolica", rotulo: "Pressão — mínima", tipo: "number", passo: "1" },
        { id: "fc_repouso", rotulo: "Frequência cardíaca em repouso", tipo: "number", passo: "1" },
        { id: "observacoes", rotulo: "Observações do avaliador", tipo: "textarea" },
      ],
      valores,
      aoSalvar: async (v) => {
        const medidas = {}; for (const [ k ] of MEDIDAS) { if (v["m_" + k] != null) medidas[k] = v["m_" + k]; delete v["m_" + k]; }
        const dados = { ...v, medidas, aluno_id: a.id, avaliador_id: x?.avaliador_id || eu(), id: x?.id, version: x?.version };
        if (ehBio) {
          const b = {}; for (const k of Object.keys(v)) if (k.startsWith("b_")) { if (v[k] != null) b[k.slice(2)] = v[k]; delete dados[k]; }
          // massa de gordura sai do peso × % quando a balança não deu o número em kg
          if (b.massa_gorda_kg == null && v.peso && v.gordura_pct != null) b.massa_gorda_kg = Math.round(v.peso * v.gordura_pct) / 100;
          dados.bio = b;
        }
        return P.salvar("acad_avaliacoes", dados);
      },
      aoExcluir: x ? () => P.excluir("acad_avaliacoes", x.id, [ "acad_avaliacoes" ]) : null,
    });
    P.redesenhar();
  }

  // ---- saúde
  function abaSaude(alvo, a) {
    protegido(alvo, a, () => {
      const s = saudeDe(a);
      const linha = (t, v) => `<tr><th>${esc(t)}</th><td>${v ? esc(v) : '<span class="ac-sub">—</span>'}</td></tr>`;
      alvo.innerHTML = `<div class="ac-grade-2">
        <div class="ac-cartao"><h3>❤️ Anamnese <span class="espaco"></span>${podeEditar() ? `<button type="button" class="botao pequeno" data-a="editarSaude">${s ? "Editar" : "Preencher"}</button>` : ""}</h3>
          ${s ? `<table class="doc-dados">${linha("Restrições", s.restricoes)}${linha("Lesões", s.lesoes)}${linha("Doenças", s.doencas)}${linha("Medicamentos", s.medicamentos)}${linha("Cirurgias", s.cirurgias)}
            ${linha("Liberação médica", s.liberacao_medica == null ? "" : s.liberacao_medica ? "Sim" + (s.liberacao_validade ? `, válida até ${P.dataBR(s.liberacao_validade)}` : "") : "Não")}${linha("Observações", s.observacoes)}</table>`
            : `<p class="ac-vazio">Anamnese ainda não preenchida.</p>`}</div>
        <div class="ac-cartao"><h3>🎯 Metas</h3>
          ${s && (s.meta_peso || s.meta_gordura || s.meta_texto) ? `<table class="doc-dados">${linha("Peso", s.meta_peso ? num(s.meta_peso) + " kg" : "")}${linha("Gordura", s.meta_gordura ? num(s.meta_gordura) + "%" : "")}${linha("Objetivo", s.meta_texto)}</table>`
            : `<p class="ac-vazio">Sem metas definidas. Elas aparecem nos gráficos e no relatório.</p>`}</div></div>`;
    });
  }
  async function formSaude(a) {
    const s = saudeDe(a);
    await P.form({
      titulo: "Anamnese e metas", subtitulo: `${nomeDe(a)} · dado sensível (LGPD).`,
      campos: [
        { id: "restricoes", rotulo: "Restrições para o treino", tipo: "textarea", linhas: 2 },
        { id: "lesoes", rotulo: "Lesões (atuais ou antigas)", tipo: "textarea", linhas: 2 },
        { id: "doencas", rotulo: "Doenças / condições", tipo: "textarea", linhas: 2 },
        { id: "medicamentos", rotulo: "Medicamentos em uso", tipo: "textarea", linhas: 2 },
        { id: "cirurgias", rotulo: "Cirurgias", tipo: "textarea", linhas: 2 },
        { id: "liberacao_medica", rotulo: "Liberação médica", tipo: "checkbox", texto: "Apresentou atestado / liberação médica" },
        { id: "liberacao_validade", rotulo: "Validade da liberação", tipo: "date" },
        { tipo: "titulo", rotulo: "Metas" },
        { id: "meta_peso", rotulo: "Meta de peso (kg)", tipo: "number", passo: "0.1" },
        { id: "meta_gordura", rotulo: "Meta de gordura (%)", tipo: "number", passo: "0.1" },
        { id: "meta_texto", rotulo: "Objetivo em palavras", tipo: "textarea", linhas: 2 },
        { id: "observacoes", rotulo: "Observações", tipo: "textarea", linhas: 2 },
      ],
      valores: s || {},
      aoSalvar: (v) => P.salvar("acad_saude", { ...v, aluno_id: a.id, id: s?.id, version: s?.version }),
    });
    P.redesenhar();
  }

  // ---- fotos de evolução
  const selFotos = new Set();
  function abaFotos(alvo, a) {
    protegido(alvo, a, () => {
      const lista = fotos[a.id];
      if (!lista) { alvo.innerHTML = `<p class="ac-vazio">Carregando fotos…</p>`; carregarFotos(a.id).then(() => abaFotos(alvo, a)); return; }
      // abriu a aba: marca como vistas as fotos novas que o aluno mandou
      const naoVistas = lista.filter((f) => f.enviado_por === "aluno" && !f.vista_em);
      if (naoVistas.length) {
        Promise.all(naoVistas.map((f) => P.salvar("acad_fotos", { id: f.id, vista_em: new Date().toISOString() }, { recarregar: false }).catch(() => null)))
          .then(() => { fotosNovas = null; });
      }
      alvo.innerHTML = `<div class="ac-pagina">
        <div class="ac-barra"><span class="ac-sub">Fotos que ${esc(primeiro(a))} mandou pelo app e as tiradas pela equipe. Só a gerência e o professor veem.</span><span class="espaco"></span>
          ${selFotos.size === 2 ? `<button type="button" class="botao" data-a="comparar">↔️ Comparar as 2</button>` : `<span class="ac-sub">${lista.length > 1 ? "Marque 2 fotos para comparar" : ""}</span>`}
          ${podeEditar() ? `<button type="button" class="botao-principal" data-a="novaFoto">📷 Adicionar foto</button><input type="file" accept="image/*" id="acFotoArq" hidden>` : ""}</div>
        ${lista.length ? `<div class="ac-fotos">${lista.map((f) => `<figure class="ac-foto ${selFotos.has(f.id) ? "sel" : ""}">
            ${f.enviado_por === "aluno" && !f.vista_em ? `<span class="ac-novo">nova</span>` : ""}
            <input type="checkbox" class="ac-sel" data-sel="${f.id}" ${selFotos.has(f.id) ? "checked" : ""} title="Marcar para comparar">
            <img src="${esc(P.fotoUrl(f.imagem))}" alt="" data-ver="${f.id}" loading="lazy">
            <figcaption class="ac-foto-info"><strong>${esc(P.dataBR(f.data))}</strong> ${f.posicao ? "· " + esc(f.posicao) : ""} ${f.enviado_por === "aluno" ? chip("📱 do aluno", "ambar") : ""}
              ${f.legenda ? `<p>“${esc(f.legenda)}”</p>` : ""}
              ${f.comentario ? `<p>💬 ${esc(f.comentario)}</p>` : ""}
              ${podeEditar() ? `<div class="mini-acoes"><button type="button" class="link-botao" data-a="comentarFoto" data-id="${f.id}">${f.comentario ? "editar comentário" : "💬 comentar"}</button><button type="button" class="link-botao perigo" data-a="apagarFoto" data-id="${f.id}">apagar</button></div>` : ""}
            </figcaption></figure>`).join("")}</div>` : `<p class="ac-vazio">Nenhuma foto ainda. O aluno pode mandar pelo app (aba Evolução), ou a equipe adiciona aqui.</p>`}</div>`;
      alvo.querySelectorAll("[data-sel]").forEach((c) => c.onchange = (e) => { e.stopPropagation();
        if (c.checked) { if (selFotos.size >= 2) selFotos.delete([ ...selFotos ][0]); selFotos.add(c.dataset.sel); } else selFotos.delete(c.dataset.sel);
        abaFotos(alvo, a); });
      const arq = alvo.querySelector("#acFotoArq");
      if (arq) arq.onchange = async () => {
        const f = arq.files[0]; if (!f) return;
        try {
          const imagem = await P.reduzirFoto(f, 900);
          const v = await P.form({ titulo: "Nova foto de evolução", campos: [
            { id: "data", rotulo: "Data", tipo: "date", obrig: true },
            { id: "posicao", rotulo: "Posição", tipo: "select", opcoes: [ [ "frente", "Frente" ], [ "lado", "Lado" ], [ "costas", "Costas" ], [ "outra", "Outra" ] ] },
            { id: "legenda", rotulo: "Legenda", largura: "inteira" } ], valores: { data: hoje(), posicao: "frente" }, salvarTexto: "Guardar foto",
            aoSalvar: (v) => P.salvar("acad_fotos", { ...v, aluno_id: a.id, enviado_por: "equipe", usuario_id: eu(), imagem }, { recarregar: false }) });
          if (v) { await carregarFotos(a.id); abaFotos(alvo, a); }
        } catch (e) { P.toast(P.msgErro(e)); }
      };
    }, { fotos: true });
  }
  function verFoto(src, titulo) {
    const d = document.createElement("dialog"); d.className = "ac-dialogo";
    d.innerHTML = `<div><header><h2>${esc(titulo)}</h2></header><div class="ac-corpo"><img src="${esc(src)}" alt="" class="ac-foto-grande"></div>
      <footer><span class="espaco"></span><button type="button" class="botao-principal" data-f>Fechar</button></footer></div>`;
    document.body.appendChild(d); d.addEventListener("close", () => d.remove()); d.querySelector("[data-f]").onclick = () => d.close();
    d.querySelector("img").style.cssText = "width:100%;max-height:70vh;object-fit:contain;border-radius:12px;background:#111";
    d.showModal();
  }
  function compararFotos(a) {
    const [ f1, f2 ] = [ ...selFotos ].map((id) => (fotos[a.id] || []).find((f) => f.id === id)).filter(Boolean).sort((x, y) => x.data.localeCompare(y.data));
    if (!f1 || !f2) return;
    const d = document.createElement("dialog"); d.className = "ac-dialogo";
    const dias = Math.round((new Date(f2.data) - new Date(f1.data)) / 864e5);
    d.innerHTML = `<div><header><h2>Antes e depois — ${esc(primeiro(a))}</h2><p class="ajuda">${dias} dias de diferença</p></header>
      <div class="ac-corpo"><div class="ac-comparar"><figure><img src="${esc(P.fotoUrl(f1.imagem))}" alt=""><figcaption>Antes · ${esc(P.dataBR(f1.data))}</figcaption></figure>
      <figure><img src="${esc(P.fotoUrl(f2.imagem))}" alt=""><figcaption>Depois · ${esc(P.dataBR(f2.data))}</figcaption></figure></div></div>
      <footer><span class="espaco"></span><button type="button" class="botao-principal" data-f>Fechar</button></footer></div>`;
    document.body.appendChild(d); d.addEventListener("close", () => d.remove()); d.querySelector("[data-f]").onclick = () => d.close(); d.showModal();
  }

  // ---- mensalidades
  function abaMensalidades(alvo, a) {
    if (!P.pode("ver_financeiro")) { alvo.innerHTML = `<p class="ac-vazio">Você não tem acesso ao financeiro.</p>`; return; }
    const rec = recDe(a).sort((x, y) => String(y.vencimento || "").localeCompare(String(x.vencimento || "")));
    const pl = planoDe(a); const gerir = P.pode("gerir_financeiro");
    const aberto = rec.filter((r) => r.situacao === "aberto"); const atr = atrasadas(a);
    alvo.innerHTML = `<div class="ac-pagina">
      <div class="ac-cartao"><div class="ac-mini">
        <div><span>Plano</span><strong>${pl ? esc(P.moeda(pl.valor)) : "—"}</strong><span>${pl ? esc(`${pl.nome} · ${MESES_PLANO[pl.meses]}`) : "sem plano"}</span></div>
        <div><span>Vencimento</span><strong>dia ${esc(a.dia_vencimento)}</strong></div>
        <div><span>Em aberto</span><strong>${esc(P.moeda(aberto.reduce((s, r) => s + Number(r.valor || 0), 0)))}</strong><span>${aberto.length} parcela${aberto.length === 1 ? "" : "s"}</span></div>
        <div><span>Em atraso</span><strong>${esc(P.moeda(atr.reduce((s, r) => s + Number(r.valor || 0), 0)))}</strong>${atr.length ? `<em class="ruim">${atr.length} vencida${atr.length > 1 ? "s" : ""}</em>` : `<em class="bom">em dia</em>`}</div>
      </div></div>
      <div class="ac-barra"><span class="espaco"></span>
        ${atr.length && pessoaDe(a).celular ? `<button type="button" class="botao" data-a="cobrar">💬 Cobrar pelo WhatsApp</button>` : ""}
        ${gerir ? `<button type="button" class="botao" data-a="avulsa">+ Cobrança avulsa</button><button type="button" class="botao-principal" data-a="gerarMens">Gerar próximas mensalidades</button>` : ""}</div>
      ${rec.length ? `<div class="ac-cartao tabela-rol"><table class="tabela"><thead><tr><th>Descrição</th><th>Vencimento</th><th>Valor</th><th>Situação</th><th></th></tr></thead><tbody>
        ${rec.map((r) => { const venc = r.situacao === "aberto" && r.vencimento < hoje();
          return `<tr><td>${esc(r.descricao)}</td><td>${esc(P.dataBR(r.vencimento))}</td><td>${esc(P.moeda(r.valor))}</td>
          <td>${r.situacao === "recebido" ? chip(`pago ${P.dataBR(r.recebido_em)}${r.forma ? " · " + (P.nomeForma ? P.nomeForma(r.forma) : r.forma) : ""}`, "verde") : venc ? chip("atrasada", "vermelho") : chip("a vencer", "azul")}</td>
          <td>${r.situacao === "aberto" && gerir ? `<button type="button" class="botao pequeno" data-a="receber" data-id="${r.id}">Receber</button>` : ""}
            ${r.situacao === "recebido" && P.funcao("recibo") ? `<button type="button" class="link-botao" data-a="recibo" data-id="${r.id}">🧾 recibo</button>` : ""}</td></tr>`; }).join("")}
      </tbody></table></div>` : `<p class="ac-vazio">Nenhuma mensalidade lançada.</p>`}</div>`;
  }

  // ---- frequência
  function abaFrequencia(alvo, a) {
    const atv = atividades(a); const h = hoje();
    const porDia = {}; for (const x of atv) porDia[x.data] = (porDia[x.data] || 0) + 1;
    const ini = segunda(P.somarDias(h, -7 * 15));
    const cel = [];
    for (let i = 0; i < 16 * 7; i++) { const d = P.somarDias(ini, i); const w = (diaSemana(d) + 6) % 7; if (cel.length === 0 && w !== 0) continue;
      const n = porDia[d] || 0; cel.push(`<i class="${n >= 2 ? "n2" : n ? "n1" : ""} ${d === h ? "hoje" : ""}" title="${esc(P.dataBR(d))}${n ? ` · ${n}` : ""}"></i>`); }
    const mes = atv.filter((x) => x.data.slice(0, 7) === h.slice(0, 7)).length;
    const sem8 = atv.filter((x) => -P.diasAte(x.data) < 56).length / 8;
    const tr = (id) => P.porId("acad_turmas", id);
    alvo.innerHTML = `<div class="ac-pagina"><div class="ac-cartao"><div class="ac-mini">
        <div><span>Neste mês</span><strong>${mes}</strong></div><div><span>Média por semana (8 semanas)</span><strong>${esc(num(sem8))}</strong></div>
        <div><span>Sem treinar há</span><strong>${diasParado(a) >= 999 ? "—" : diasParado(a) + " dias"}</strong></div></div></div>
      <div class="ac-cartao"><h3>Últimas 16 semanas</h3><div class="ac-calor">${cel.join("")}</div><p class="ac-sub">Cada quadrado é um dia (de segunda a domingo). Mais escuro = mais atividades.</p></div>
      <div class="ac-cartao"><h3>Histórico</h3>${atv.length ? `<ul class="ac-atencao">${atv.slice(0, 25).map((x) => `<li><span class="ac-ic">${x.tipo === "aula" ? "📅" : "🏋️"}</span>
        <div><strong>${x.tipo === "aula" ? esc(tr(x.ref.turma_id)?.nome || "Aula") : `Treino ${esc(x.ref.divisao)} — ${esc(P.porId("acad_treinos", x.ref.treino_id)?.nome || "")}`}</strong>
        <div class="ac-sub">${esc(P.dataBR(x.data))} · ${esc(DIAS_LONGO[diaSemana(x.data)])}${x.tipo === "treino" && x.ref.origem === "aluno" ? " · marcado pelo aluno no app" : ""}</div></div></li>`).join("")}</ul>` : `<p class="ac-vazio">Sem registros.</p>`}</div></div>`;
  }

  // ---- LGPD
  const termo = () => {
    const nome = P.marcaAtual?.nome || P.estado.escritorio.nome;
    return `<div class="ac-termo"><strong>Termo de ciência — dados pessoais sensíveis (LGPD, Lei 13.709/2018, art. 11)</strong>
      <p>A ${esc(nome)} trata dados de saúde do aluno (anamnese, restrições, medidas, avaliações físicas e, se autorizado, fotos de evolução) somente para planejar e acompanhar os treinos com segurança.</p>
      <ul><li><b>Quem acessa:</b> a gerência e o professor/personal responsável pelo aluno. A recepção não vê esses dados.</li>
        <li><b>Fornecedor do sistema:</b> a SKL Soluções Digitais pode acessar os dados apenas para suporte técnico e segurança, sob sigilo.</li>
        <li>Os dados não são vendidos nem usados para publicidade.</li>
        <li><b>Fotos de evolução são opcionais:</b> só são aceitas com autorização, e o aluno pode apagá-las quando quiser.</li>
        <li>O aluno pode pedir acesso, correção ou exclusão dos dados e retirar esta ciência a qualquer momento (no app ou na recepção).</li>
        <li>O acompanhamento físico não substitui avaliação médica.</li></ul></div>`;
  };
  function abaLgpd(alvo, a) {
    const ok = !!a.lgpd_ciente_em;
    alvo.innerHTML = `<div class="ac-pagina">
      ${ok ? `<div class="ac-lgpd-ok"><span>✅</span><div><strong>Ciência registrada em ${esc(P.dataHoraBR(a.lgpd_ciente_em))}</strong>
          <div class="ac-sub">${a.lgpd_origem === "portal" ? "Pelo próprio aluno, no app" : `Presencialmente${a.lgpd_registrado_por ? ", registrada por " + esc(P.nomeUsuario(a.lgpd_registrado_por)) : ""}`} · termo versão ${esc(a.lgpd_versao || "")}
          · fotos de evolução: <b>${a.fotos_aceitas ? "autorizadas" : "não autorizadas"}</b></div></div></div>`
        : `<div class="ac-cadeado"><div class="ac-cadeado-ic">📝</div><div><h4>Ciência ainda não registrada</h4><p>Sem ela, o sistema não guarda saúde, avaliações nem fotos deste aluno. O aluno pode dar a ciência pelo app, ou você registra aqui com ele presente.</p></div></div>`}
      <div class="ac-cartao"><h3>O que o aluno lê</h3>${termo()}</div>
      ${podeEditar() ? `<div class="ac-barra"><span class="espaco"></span>${ok ? `<button type="button" class="link-botao perigo" data-a="lgpdRevogar">registrar que o aluno retirou a ciência</button>` : ""}
        <button type="button" class="botao-principal" data-a="lgpdRegistrar">${ok ? "Alterar autorização de fotos" : "Registrar ciência (presencial)"}</button></div>` : ""}</div>`;
  }
  async function registrarLgpd(a) {
    const d = document.createElement("dialog"); d.className = "ac-dialogo";
    d.innerHTML = `<form method="dialog"><header><h2>Ciência da LGPD — ${esc(nomeDe(a))}</h2><p class="ajuda">Mostre o termo ao aluno. Marque só o que ele confirmar.</p></header>
      <div class="ac-corpo">${termo()}
        <label class="check"><input type="checkbox" name="ciente" ${a.lgpd_ciente_em ? "checked" : ""} required> O aluno leu e está ciente do tratamento dos dados de saúde.</label>
        <label class="check"><input type="checkbox" name="fotos" ${a.fotos_aceitas ? "checked" : ""}> O aluno autoriza guardar fotos de evolução (opcional).</label>
        <p class="erro" hidden></p></div>
      <footer><span class="espaco"></span><button type="button" class="botao" data-f="cancelar">Cancelar</button><button type="submit" class="botao-principal">Registrar</button></footer></form>`;
    document.body.appendChild(d); d.addEventListener("close", () => d.remove());
    d.querySelector('[data-f="cancelar"]').onclick = () => d.close();
    d.querySelector("form").onsubmit = async (e) => {
      e.preventDefault(); const f = e.target;
      const { error } = await P.sb.rpc("proc_acad_lgpd_registrar", { p_aluno: a.id, p_ciente: f.ciente.checked, p_fotos: f.fotos.checked });
      if (error) { const er = d.querySelector(".erro"); er.textContent = P.msgErro(error); er.hidden = false; return; }
      d.close(); await P.carregar([ "acad_alunos" ]); P.toast("Ciência registrada."); P.redesenhar();
    };
    d.showModal();
  }

  // ---- ações da ficha
  async function acaoFicha(acao, t, a) {
    const id = t.dataset.id;
    switch (acao) {
      case "lgpdRegistrar": return registrarLgpd(a);
      case "lgpdRevogar": {
        if (!confirm(`Registrar que ${primeiro(a)} retirou a ciência da LGPD? Os dados de saúde ficam guardados, mas ninguém consegue lançar dados novos até uma nova ciência. Para apagar dados, use os botões de excluir de cada aba.`)) return;
        const { error } = await P.sb.rpc("proc_acad_lgpd_registrar", { p_aluno: a.id, p_ciente: false, p_fotos: false });
        if (error) return P.toast(P.msgErro(error));
        await P.carregar([ "acad_alunos" ]); return P.redesenhar();
      }
      case "novoTreino": return editorTreino(a, null);
      case "editarTreino": return editorTreino(a, P.porId("acad_treinos", id));
      case "duplicarTreino": return editorTreino(a, P.porId("acad_treinos", id), true);
      case "ativarTreino": { const tr = P.porId("acad_treinos", id);
        try { await P.salvar("acad_treinos", { id, version: tr.version, ativo: !tr.ativo }); P.redesenhar(); } catch (e) { P.toast(P.msgErro(e)); } return; }
      case "imprimirTreino": return imprimirTreino(a, P.porId("acad_treinos", id));
      case "feito": { const tr = P.porId("acad_treinos", id);
        const v = await P.form({ titulo: "Registrar treino feito", subtitulo: nomeDe(a), campos: [
          { id: "divisao", rotulo: "Divisão", tipo: "select", vazio: false, opcoes: (tr.divisoes || []).map((d) => [ d.letra, `${d.letra} — ${d.nome || ""}` ]) },
          { id: "data", rotulo: "Data", tipo: "date", obrig: true } ], valores: { data: hoje(), divisao: letraAtual[tr.id] || tr.divisoes?.[0]?.letra },
          aoSalvar: (v) => P.salvar("acad_treino_registros", { ...v, treino_id: tr.id, aluno_id: a.id, origem: "equipe" }) });
        if (v) P.redesenhar(); return; }
      case "novaAval": return formAvaliacao(a, null);
      case "novaBio": return formAvaliacao(a, null, { bio: true });
      case "editarAval": return formAvaliacao(a, P.porId("acad_avaliacoes", id));
      case "editarSaude": return formSaude(a);
      case "novaFoto": return document.getElementById("acFotoArq")?.click();
      case "comparar": return compararFotos(a);
      case "comentarFoto": { const f = (fotos[a.id] || []).find((x) => x.id === id); if (!f) return;
        const v = await P.form({ titulo: "Comentário para o aluno", subtitulo: "Aparece para o aluno no app, junto da foto.", campos: [ { id: "comentario", rotulo: "Comentário", tipo: "textarea" } ],
          valores: f, aoSalvar: (v) => P.salvar("acad_fotos", { id: f.id, comentario: v.comentario, comentado_por: eu(), comentado_em: new Date().toISOString() }, { recarregar: false }) });
        if (v) { await carregarFotos(a.id); P.redesenhar(); } return; }
      case "apagarFoto": {
        if (!confirm("Apagar esta foto? Não dá para desfazer.")) return;
        try { await P.excluir("acad_fotos", id, [ "acad_alunos" ]); selFotos.delete(id); await carregarFotos(a.id); P.redesenhar(); } catch (e) { P.toast(P.msgErro(e)); } return; }
      case "receber": return P.formBaixa(P.porId("recebiveis", id));
      case "recibo": return P.acaoExtra("recibo", id);
      case "avulsa": return P.formRecebivel(a.projeto_id, null);
      case "gerarMens": return gerarMensalidades(a);
      case "cobrar": {
        const atr = atrasadas(a); const total = atr.reduce((s, r) => s + Number(r.valor || 0), 0);
        const nome = P.marcaAtual?.nome || P.estado.escritorio.nome;
        return P.abrirWhatsApp(pessoaDe(a).celular, `Olá, ${primeiro(a)}! Tudo bem? Aqui é da ${nome}. Consta em aberto: ${atr.map((r) => `${r.descricao} (venc. ${P.dataBR(r.vencimento)})`).join(", ")} — total ${P.moeda(total)}. Se já pagou, desconsidere. Qualquer dúvida, estamos à disposição! 💪`);
      }
      default: return null;
    }
  }
  // clique em foto (ver grande) — fora do switch porque vem de <img>
  document.addEventListener("click", (e) => {
    const img = e.target.closest?.(".ac-foto img[data-ver]"); if (!img) return;
    verFoto(img.src, img.closest("figure")?.querySelector("strong")?.textContent || "Foto");
  });

  // ---------------- editor de treino ----------------
  function editorTreino(a, tr, duplicar = false) {
    const base = tr ? JSON.parse(JSON.stringify(tr)) : null;
    let divs = base?.divisoes?.length ? base.divisoes : [ { letra: "A", nome: "", itens: [ {} ] } ];
    const exs = D("acad_exercicios").filter((x) => x.ativo).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
    const outros = D("acad_treinos").filter((x) => x.id !== tr?.id).sort((x, y) => String(y.inicio).localeCompare(String(x.inicio)));
    const d = document.createElement("dialog"); d.className = "ac-dialogo";
    const valor = (k, padrao = "") => esc(base?.[k] ?? padrao);
    d.innerHTML = `<form method="dialog"><header><h2>${tr && !duplicar ? "Editar ficha de treino" : "Montar ficha de treino"}</h2><p class="ajuda">${esc(nomeDe(a))}</p></header>
      <div class="ac-corpo">
        ${!tr && outros.length ? `<label class="ac-sub">Começar a partir de outra ficha (opcional)<select id="acCopiar"><option value="">— ficha em branco —</option>${outros.map((o) => `<option value="${o.id}">${esc(o.nome)} · ${esc(nomeDe(P.porId("acad_alunos", o.aluno_id)))}</option>`).join("")}</select></label>` : ""}
        <div class="ac-campos">
          <label class="inteira">Nome da ficha *<input name="nome" required value="${duplicar ? esc((base?.nome || "") + " (cópia)") : valor("nome")}" placeholder="Ex.: Hipertrofia ABC — fase 1"></label>
          <label>Objetivo<select name="objetivo"><option value="">—</option>${Object.entries(OBJ).map(([ k, t ]) => `<option value="${k}" ${(base?.objetivo || a.objetivo) === k ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
          <label>Nível<select name="nivel"><option value="">—</option>${Object.entries(NIVEL).map(([ k, t ]) => `<option value="${k}" ${base?.nivel === k ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
          <label>Professor<select name="professor_id">${P.opEquipe().map(([ id, n ]) => `<option value="${id}" ${(base?.professor_id || a.professor_id || eu()) === id ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
          <label>Início<input type="date" name="inicio" value="${duplicar ? hoje() : valor("inicio", hoje())}"></label>
          <label>Validade<input type="date" name="validade" value="${duplicar || !tr ? P.somarDias(hoje(), 45) : valor("validade")}"></label>
          <label class="inteira">Orientações gerais<textarea name="observacoes" rows="2">${valor("observacoes")}</textarea></label>
        </div>
        <datalist id="acExLista">${exs.map((x) => `<option value="${esc(x.nome)}">${esc(GRUPOS[x.grupo] || "")}</option>`).join("")}</datalist>
        <div id="acDivs"></div>
        <div class="ac-barra"><button type="button" class="botao" data-e="maisDiv">+ Divisão (A, B, C…)</button><span class="ac-sub">Digite o nome do exercício: a lista sugere os da biblioteca.</span></div>
        <p class="erro" hidden></p>
      </div>
      <footer><span class="espaco"></span><button type="button" class="botao" data-e="cancelar">Cancelar</button><button type="submit" class="botao-principal">Salvar ficha</button></footer></form>`;
    document.body.appendChild(d); d.addEventListener("close", () => d.remove());
    const caixa = d.querySelector("#acDivs");
    const ler = () => { // tela → divs
      divs = [ ...caixa.querySelectorAll(".ac-div") ].map((b) => ({
        letra: b.querySelector("input.letra").value.trim().toUpperCase().slice(0, 3), nome: b.querySelector("input.nome").value.trim(),
        itens: [ ...b.querySelectorAll("tbody tr") ].map((r) => { const g = (n) => r.querySelector(`[name="${n}"]`).value.trim();
          const nome = g("ex"); const ex = exs.find((x) => P.semAcento(x.nome) === P.semAcento(nome));
          return { exercicio_id: ex?.id || null, nome: ex?.nome || nome, series: g("series") ? Number(g("series")) : null, reps: g("reps"), carga: g("carga"), descanso: g("descanso") ? Number(g("descanso")) : null, obs: g("obs") }; }),
      }));
    };
    const desenhar = () => {
      caixa.innerHTML = divs.map((dv, i) => `<div class="ac-div" data-i="${i}"><div class="ac-div-cab">
          <input class="letra" value="${esc(dv.letra || "")}" maxlength="3" aria-label="Letra"><input class="nome" value="${esc(dv.nome || "")}" placeholder="Ex.: Peito, ombros e tríceps" aria-label="Nome da divisão">
          ${divs.length > 1 ? `<button type="button" class="ac-icone-bt" data-e="tiraDiv" data-i="${i}" title="Remover divisão">🗑</button>` : ""}</div>
        <table class="ac-itens"><thead><tr><th>Exercício</th><th>Séries</th><th>Repetições</th><th>Carga</th><th>Descanso (s)</th><th>Observação</th><th></th></tr></thead><tbody>
          ${(dv.itens || []).map((it, j) => `<tr><td><input name="ex" list="acExLista" value="${esc(it.nome || "")}" placeholder="Exercício"></td>
            <td class="n"><input name="series" type="number" min="1" max="20" value="${esc(it.series ?? "")}"></td><td class="m"><input name="reps" value="${esc(it.reps ?? "")}" placeholder="10-12"></td>
            <td class="m"><input name="carga" value="${esc(it.carga ?? "")}" placeholder="20 kg"></td><td class="n"><input name="descanso" type="number" min="0" step="5" value="${esc(it.descanso ?? "")}"></td>
            <td class="obs"><input name="obs" value="${esc(it.obs ?? "")}"></td>
            <td class="acoes"><button type="button" class="ac-icone-bt" data-e="sobe" data-i="${i}" data-j="${j}" title="Subir">↑</button><button type="button" class="ac-icone-bt" data-e="desce" data-i="${i}" data-j="${j}" title="Descer">↓</button><button type="button" class="ac-icone-bt" data-e="tira" data-i="${i}" data-j="${j}" title="Remover">✕</button></td></tr>`).join("")}
        </tbody></table><button type="button" class="link-botao" data-e="maisEx" data-i="${i}">+ exercício</button></div>`).join("");
    };
    desenhar();
    const copiar = d.querySelector("#acCopiar");
    if (copiar) copiar.onchange = () => { const o = P.porId("acad_treinos", copiar.value); if (!o) return;
      divs = JSON.parse(JSON.stringify(o.divisoes || [])); const f = d.querySelector("form");
      if (!f.nome.value) f.nome.value = o.nome; f.nivel.value = o.nivel || ""; f.observacoes.value = o.observacoes || ""; desenhar(); };
    d.addEventListener("click", (e) => {
      const b = e.target.closest("[data-e]"); if (!b) return;
      const op = b.dataset.e; if (op === "cancelar") return d.close();
      ler(); const i = Number(b.dataset.i), j = Number(b.dataset.j);
      if (op === "maisDiv") divs.push({ letra: String.fromCharCode(65 + divs.length), nome: "", itens: [ {} ] });
      if (op === "tiraDiv") divs.splice(i, 1);
      if (op === "maisEx") divs[i].itens.push({});
      if (op === "tira") divs[i].itens.splice(j, 1);
      if (op === "sobe" && j > 0) [ divs[i].itens[j - 1], divs[i].itens[j] ] = [ divs[i].itens[j], divs[i].itens[j - 1] ];
      if (op === "desce" && j < divs[i].itens.length - 1) [ divs[i].itens[j + 1], divs[i].itens[j] ] = [ divs[i].itens[j], divs[i].itens[j + 1] ];
      desenhar();
    });
    d.querySelector("form").onsubmit = async (e) => {
      e.preventDefault(); ler();
      const f = e.target; const er = d.querySelector(".erro");
      const limpas = divs.map((x) => ({ ...x, itens: x.itens.filter((it) => it.nome) })).filter((x) => x.letra && x.itens.length);
      if (!limpas.length) { er.textContent = "Coloque ao menos uma divisão com um exercício."; er.hidden = false; return; }
      if (new Set(limpas.map((x) => x.letra)).size !== limpas.length) { er.textContent = "Cada divisão precisa de uma letra diferente."; er.hidden = false; return; }
      const dados = { aluno_id: a.id, nome: f.nome.value.trim(), objetivo: f.objetivo.value || null, nivel: f.nivel.value || null, professor_id: f.professor_id.value || null,
        inicio: f.inicio.value || hoje(), validade: f.validade.value || null, observacoes: f.observacoes.value.trim() || null, divisoes: limpas, ativo: true };
      try {
        if (tr && !duplicar) await P.salvar("acad_treinos", { ...dados, id: tr.id, version: tr.version });
        else await P.salvar("acad_treinos", dados);
        d.close(); P.toast("Ficha de treino salva."); P.redesenhar();
      } catch (err) { er.textContent = P.msgErro(err); er.hidden = false; }
    };
    d.showModal();
  }

  // ---------------- impressos ----------------
  function imprimirTreino(a, t) {
    const sessoes = 8;
    P.imprimir(`<div class="acr">${P.cabecalhoDoc()}
      <h1>Ficha de treino</h1><div class="acr-sub">${esc(nomeDe(a))} · ${esc(t.nome)} · professor ${esc(P.nomeUsuario(t.professor_id))} · ${esc(P.dataBR(t.inicio))}${t.validade ? " a " + esc(P.dataBR(t.validade)) : ""}</div>
      ${(t.divisoes || []).map((d) => `<div class="acr-div"><h3>Treino ${esc(d.letra)}${d.nome ? " — " + esc(d.nome) : ""}</h3>
        <table class="acr-check"><thead><tr><th>Exercício</th><th>Séries</th><th>Rep.</th><th>Carga</th><th>Desc.</th>${Array.from({ length: sessoes }, (_, i) => `<th class="num">${i + 1}</th>`).join("")}</tr></thead><tbody>
        ${(d.itens || []).map((it) => `<tr><td>${esc(it.nome)}${it.obs ? `<br><small>${esc(it.obs)}</small>` : ""}</td><td>${esc(it.series ?? "")}</td><td>${esc(it.reps ?? "")}</td><td>${esc(it.carga ?? "")}</td><td>${it.descanso ? esc(it.descanso) + "s" : ""}</td>${Array.from({ length: sessoes }, () => `<td class="c"></td>`).join("")}</tr>`).join("")}
        </tbody></table></div>`).join("")}
      ${t.observacoes ? `<h2>Orientações</h2><p>${esc(t.observacoes)}</p>` : ""}
      <div class="acr-rodape">Marque a data de cada treino nas colunas 1 a ${sessoes}. Sentiu dor ou mal-estar? Pare e avise o professor. · Emitido em ${esc(P.dataBR(hoje()))}</div></div>`);
  }

  // bloco de bioimpedância do relatório (primeira × última leitura do período, segmentar e gráfico do músculo)
  function relBio(a, av) {
    const bs = comBio(av); if (!bs.length) return "";
    const p = bs[0], u = bs[bs.length - 1]; const v = bs.length > 1;
    const linhas = BIO.filter(([ k ]) => u.bio[k] != null).map(([ k, t, un, c, dir ]) => { const d = v && p.bio[k] != null ? u.bio[k] - p.bio[k] : null;
      const cls = d == null || d === 0 || !dir ? "" : (dir === "mais" ? d > 0 : d < 0) ? "bom" : "ruim";
      return `<tr><td>${esc(t)}</td>${v ? `<td class="num">${esc(num(p.bio[k], c))}</td>` : ""}<td class="num">${esc(num(u.bio[k], c))} ${esc(un)}</td>${v ? `<td class="num ${cls}">${d == null ? "" : (d > 0 ? "+" : d < 0 ? "−" : "") + esc(num(Math.abs(d), c))}</td>` : ""}</tr>`; }).join("");
    const seg = SEG.filter(([ s ]) => u.bio["seg_musc_" + s] != null).map(([ s, t ]) => `<tr><td>${esc(t)}</td><td class="num">${esc(num(u.bio["seg_musc_" + s], 2))} kg</td><td class="num">${u.bio["seg_gord_" + s] != null ? esc(num(u.bio["seg_gord_" + s])) + "%" : "—"}</td></tr>`).join("");
    return `<h2>Bioimpedância</h2>
      <div class="acr-graf"><div><h5>Massa muscular (kg)</h5>${grafico(bs.map((x) => ({ x: x.data, y: x.bio.musculo_kg })), { sufixo: " kg", w: 240, h: 130 })}</div>
        <div><h5>Massa de gordura (kg)</h5>${grafico(bs.map((x) => ({ x: x.data, y: x.bio.massa_gorda_kg })), { sufixo: " kg", w: 240, h: 130 })}</div>
        <div><h5>Gordura visceral</h5>${grafico(bs.map((x) => ({ x: x.data, y: x.bio.visceral })), { casas: 0, w: 240, h: 130 })}</div></div>
      <table><thead><tr><th>Indicador</th>${v ? `<th class="num">${esc(P.dataBR(p.data))}</th>` : ""}<th class="num">${esc(P.dataBR(u.data))}</th>${v ? "<th class=\"num\">Diferença</th>" : ""}</tr></thead><tbody>${linhas}</tbody></table>
      ${seg ? `<h2>Análise segmentar (${esc(P.dataBR(u.data))})</h2><table><thead><tr><th>Segmento</th><th class="num">Músculo</th><th class="num">Gordura</th></tr></thead><tbody>${seg}</tbody></table>` : ""}`;
  }
  async function relatorioEvolucao(a) {
    const v = await P.form({
      titulo: "Relatório de evolução", subtitulo: "Gera um PDF para entregar ao aluno. Contém dados de saúde: entregue só a ele.",
      campos: [
        { id: "periodo", rotulo: "Período", tipo: "select", vazio: false, opcoes: [ [ "0", "Desde o início" ], [ "90", "Últimos 3 meses" ], [ "180", "Últimos 6 meses" ], [ "365", "Último ano" ] ] },
        ...(a.fotos_aceitas ? [ { id: "fotos", rotulo: "Fotos", tipo: "checkbox", texto: "Incluir a primeira e a última foto de frente (antes e depois)" } ] : []),
        { id: "comentario", rotulo: "Comentário do professor", tipo: "textarea", linhas: 4, ajuda: "Ex.: conquistas do período e foco do próximo ciclo." },
      ],
      valores: { periodo: "0", fotos: false }, salvarTexto: "Gerar PDF",
    });
    if (!v) return;
    const desde = v.periodo === "0" ? "0000-00-00" : P.somarDias(hoje(), -Number(v.periodo));
    const av = avalDe(a).filter((x) => x.data >= desde); const comp = av.filter((x) => !x.informado_pelo_aluno);
    if (!av.length) return P.toast("Não há avaliações nesse período.");
    const s = saudeDe(a); const p = pessoaDe(a);
    const ini = av[0], fim = av[av.length - 1], ci = comp[0], cf = comp[comp.length - 1];
    const atv = atividades(a).filter((x) => x.data >= (desde === "0000-00-00" ? a.inicio : desde));
    const semanas = Math.max(1, Math.round((new Date(hoje()) - new Date(desde === "0000-00-00" ? a.inicio : desde)) / (7 * 864e5)));
    let fotosHtml = "";
    if (v.fotos) {
      const fs = (await carregarFotos(a.id)).filter((f) => f.data >= desde && (f.posicao === "frente" || !f.posicao)).sort((x, y) => x.data.localeCompare(y.data));
      if (fs.length >= 2) fotosHtml = `<h2>Antes e depois</h2><div class="acr-fotos"><figure><img src="${esc(P.fotoUrl(fs[0].imagem))}" alt=""><figcaption>${esc(P.dataBR(fs[0].data))}</figcaption></figure>
        <figure><img src="${esc(P.fotoUrl(fs[fs.length - 1].imagem))}" alt=""><figcaption>${esc(P.dataBR(fs[fs.length - 1].data))}</figcaption></figure></div>`;
    }
    const card = (rot, val, d) => `<div class="acr-card"><span>${esc(rot)}</span><strong>${val}</strong>${d || ""}</div>`;
    const ganho = a.objetivo === "hipertrofia";
    const metaBarra = (rot, atual, inicial, meta, suf) => {
      if (meta == null || atual == null || inicial == null) return "";
      const total = Math.abs(meta - inicial); const feito = Math.abs(atual - inicial) * (Math.sign(meta - inicial) === Math.sign(atual - inicial) ? 1 : 0);
      const pct = total ? Math.max(0, Math.min(100, Math.round(feito / total * 100))) : 100;
      return `<div class="acr-meta"><strong>${esc(rot)}:</strong> ${esc(num(inicial))}${suf} → ${esc(num(atual))}${suf} (meta ${esc(num(meta))}${suf}) — ${pct}% do caminho<div class="barra"><i data-largura="${pct}"></i></div></div>`;
    };
    const linhasMed = MEDIDAS.filter(([ k ]) => ci?.medidas?.[k] != null && cf?.medidas?.[k] != null).map(([ k, t ]) => {
      const dv = cf.medidas[k] - ci.medidas[k]; const aumentaBom = ganho && [ "peito", "braco_d", "braco_e", "coxa_d", "coxa_e", "panturrilha" ].includes(k);
      const bom = dv === 0 ? "" : (aumentaBom ? dv > 0 : dv < 0) ? "bom" : "ruim";
      return `<tr><td>${esc(t)}</td><td class="num">${esc(num(ci.medidas[k]))}</td><td class="num">${esc(num(cf.medidas[k]))}</td><td class="num ${bom}">${dv > 0 ? "+" : dv < 0 ? "−" : ""}${esc(num(Math.abs(dv)))}</td></tr>`;
    }).join("");
    const meses = {}; for (const x of atv) meses[x.data.slice(0, 7)] = (meses[x.data.slice(0, 7)] || 0) + 1;
    P.imprimir(`<div class="acr">${P.cabecalhoDoc()}
      <h1>Relatório de evolução</h1>
      <div class="acr-sub">${esc(p.nome)}${idade(a.nascimento) != null ? ` · ${idade(a.nascimento)} anos` : ""}${a.objetivo ? " · objetivo: " + esc(OBJ[a.objetivo]) : ""} · professor ${esc(P.nomeUsuario(a.professor_id))}<br>
        Período: ${esc(P.dataBR(ini.data))} a ${esc(P.dataBR(fim.data))} · emitido em ${esc(P.dataBR(hoje()))}</div>
      <h2>Resumo</h2>
      <div class="acr-cards">
        ${card("Peso", `${esc(num(fim.peso))} kg`, ini !== fim ? dif(fim.peso - ini.peso, 1, !ganho) : "")}
        ${cf ? card("Gordura corporal", `${esc(num(cf.gordura_pct))}%`, ci !== cf ? dif(cf.gordura_pct - ci.gordura_pct) : "") : ""}
        ${cf ? card("Massa magra", `${esc(num(magra(cf.peso, cf.gordura_pct)))} kg`, ci !== cf ? dif(magra(cf.peso, cf.gordura_pct) - magra(ci.peso, ci.gordura_pct), 1, false) : "") : ""}
        ${fim.altura_cm ? card("IMC", esc(num(imc(fim.peso, fim.altura_cm))), ini.altura_cm && ini !== fim ? dif(imc(fim.peso, fim.altura_cm) - imc(ini.peso, ini.altura_cm), 1, !ganho) : "") : ""}
        ${(() => { const bs = comBio(av); if (!bs.length) return ""; const p0 = bs[0], u0 = bs[bs.length - 1]; return card("Massa muscular", `${esc(num(u0.bio.musculo_kg))} kg`, bs.length > 1 && p0.bio.musculo_kg != null && u0.bio.musculo_kg != null ? dif(u0.bio.musculo_kg - p0.bio.musculo_kg, 1, false) : ""); })()}
        ${card("Treinos e aulas", String(atv.length), `<em>${esc(num(atv.length / semanas))} por semana</em>`)}
      </div>
      ${s && (s.meta_peso || s.meta_gordura) ? `<h2>Metas</h2>${metaBarra("Peso", fim.peso, ini.peso, s.meta_peso, " kg")}${metaBarra("Gordura", cf?.gordura_pct, ci?.gordura_pct, s.meta_gordura, "%")}${s.meta_texto ? `<p>${esc(s.meta_texto)}</p>` : ""}` : ""}
      <h2>Evolução</h2>
      <div class="acr-graf"><div><h5>Peso (kg)</h5>${grafico(av.map((x) => ({ x: x.data, y: x.peso, aluno: x.informado_pelo_aluno })), { meta: s?.meta_peso, sufixo: " kg", w: 240, h: 130 })}</div>
        <div><h5>Gordura (%)</h5>${grafico(comp.map((x) => ({ x: x.data, y: x.gordura_pct })), { meta: s?.meta_gordura, sufixo: "%", w: 240, h: 130 })}</div>
        <div><h5>Massa magra (kg)</h5>${grafico(comp.map((x) => ({ x: x.data, y: magra(x.peso, x.gordura_pct) })), { sufixo: " kg", w: 240, h: 130 })}</div></div>
      ${relBio(a, av)}
      ${linhasMed ? `<h2>Medidas (cm)</h2><table><thead><tr><th>Medida</th><th class="num">${esc(P.dataBR(ci.data))}</th><th class="num">${esc(P.dataBR(cf.data))}</th><th class="num">Diferença</th></tr></thead><tbody>${linhasMed}</tbody></table>` : ""}
      ${Object.keys(meses).length ? `<h2>Frequência por mês</h2><table><thead><tr>${Object.keys(meses).sort().map((m) => `<th class="num">${esc(m.slice(5) + "/" + m.slice(2, 4))}</th>`).join("")}</tr></thead><tbody><tr>${Object.keys(meses).sort().map((m) => `<td class="num">${meses[m]}</td>`).join("")}</tr></tbody></table>` : ""}
      ${fotosHtml}
      ${v.comentario ? `<h2>Comentário do professor</h2><div class="acr-coment">${esc(v.comentario)}</div>` : ""}
      <div class="acr-rodape">Relatório de acompanhamento físico, feito a partir das avaliações registradas pela academia. Não é diagnóstico nem substitui avaliação médica.
        Contém dados pessoais sensíveis (LGPD): uso exclusivo do aluno.</div></div>`);
  }

  // ---------------- app do aluno (link sem senha) ----------------
  async function dialogoApp(a) {
    const p = pessoaDe(a);
    const { data } = await P.sb.from("proc_portal_links").select("id, created_at, ultimo_acesso_em, acessos").eq("pessoa_id", p.id).is("revogado_em", null).limit(1);
    const s = data?.[0];
    const d = document.createElement("dialog"); d.className = "ac-dialogo";
    d.innerHTML = `<div><header><h2>📱 App do aluno</h2><p class="ajuda">${esc(p.nome)}</p></header>
      <div class="ac-corpo">
        <p>O aluno abre um link no celular, sem senha, e pode instalar como aplicativo. Ali ele vê o treino do dia e marca como feito, reserva aulas,
          acompanha mensalidades e recibos, a evolução (gráficos) e, se autorizar, manda fotos para o professor.</p>
        ${s ? `<p>✅ Link ativo desde ${esc(P.dataBR(s.created_at))} · ${s.acessos ? `aberto ${s.acessos} vez${s.acessos > 1 ? "es" : ""}, a última em ${esc(P.dataHoraBR(s.ultimo_acesso_em))}` : "ainda não foi aberto"}.</p>
          <p class="ac-sub">Por segurança o link só aparece na hora em que é gerado. Para mandar de novo, gere outro (o anterior para de funcionar).</p>` : `<p class="ac-sub">Ainda não tem link.</p>`}
      </div>
      <footer>${s ? `<button type="button" class="link-botao perigo" data-f="cancelar">cancelar o link</button>` : ""}<span class="espaco"></span>
        <button type="button" class="botao" data-f="fechar">Fechar</button><button type="button" class="botao-principal" data-f="gerar">${s ? "Gerar link novo" : "Gerar link"}</button></footer></div>`;
    document.body.appendChild(d); d.addEventListener("close", () => d.remove());
    d.querySelector('[data-f="fechar"]').onclick = () => d.close();
    const canc = d.querySelector('[data-f="cancelar"]');
    if (canc) canc.onclick = async () => { if (!confirm("Cancelar o link? O aluno não consegue mais abrir o app até receber outro.")) return;
      const { error } = await P.sb.rpc("proc_portal_cancelar", { p_pessoa: p.id }); if (error) return P.toast(P.msgErro(error)); P.toast("Link cancelado."); d.close(); };
    d.querySelector('[data-f="gerar"]').onclick = async () => {
      if (s && !confirm("Gerar um link novo? O link que o aluno já tem para de funcionar.")) return;
      const { data: g, error } = await P.sb.rpc("proc_portal_gerar", { p_pessoa: p.id });
      if (error) return P.toast(P.msgErro(error));
      d.close();
      const url = `${linkBase()}aluno.html#t=${g.token}`;
      const nome = P.marcaAtual?.nome || P.estado.escritorio.nome;
      await P.form({ titulo: "Link do app do aluno", subtitulo: "Copie ou mande agora: depois o link não aparece mais.",
        campos: [ { id: "link", rotulo: "Link do aluno", largura: "inteira" } ], valores: { link: url }, salvarTexto: "💬 Mandar pelo WhatsApp",
        aoSalvar: () => { P.abrirWhatsApp(p.celular, `Olá, ${primeiro(a)}! 💪 Este é o seu app da ${nome}: treino do dia, reserva de aulas, mensalidades e a sua evolução.\n\n${url}\n\nNão precisa de senha. No celular, toque em "Instalar" para deixar o ícone na tela. Guarde este link; se perder, é só pedir outro.`); return true; } });
    };
    d.showModal();
  }

  // ======================================================================
  // AULAS E TURMAS
  // ======================================================================
  let semanaVista = null; let mostrarTurmas = false;
  function paginaAulas(el) {
    if (!semanaVista) semanaVista = segunda(hoje());
    const dias = Array.from({ length: 7 }, (_, i) => P.somarDias(semanaVista, i));
    const turmas = D("acad_turmas").sort((a, b) => hora(a.hora).localeCompare(hora(b.hora)));
    el.innerHTML = `<div class="ac ac-pagina">
      <div class="ac-barra"><button type="button" class="botao" data-a="ant">‹</button><strong>${esc(P.dataBR(dias[0]).slice(0, 5))} a ${esc(P.dataBR(dias[6]))}</strong>
        <button type="button" class="botao" data-a="prox">›</button><button type="button" class="link-botao" data-a="hoje">esta semana</button><span class="espaco"></span>
        <button type="button" class="botao" data-a="turmas">${mostrarTurmas ? "Ver a semana" : "⚙️ Turmas e horários"}</button>
        ${podeEditar() ? `<button type="button" class="botao-principal" data-a="novaTurma">+ Nova turma</button>` : ""}</div>
      ${mostrarTurmas ? `<div class="ac-cartao tabela-rol"><table class="tabela"><thead><tr><th>Turma</th><th>Dias e hora</th><th>Professor</th><th>Vagas</th><th>Sala</th><th></th></tr></thead><tbody>
          ${turmas.map((t) => `<tr class="${t.ativo ? "" : "inativo"}"><td><span class="ac-chip" data-cor="${esc(t.cor || "#EEF0F3")}">&nbsp;</span> <strong>${esc(t.nome)}</strong><br><small class="ac-sub">${esc((t.modalidade_id && P.porId("acad_modalidades", t.modalidade_id)?.nome) || t.modalidade || "")}${t.lugares ? ` · ${t.lugares} lugares` : ""}</small>${conflitosTurma(t).map((c) => `<br><small class="${t.conflito_motivo || c.o.conflito_motivo ? "ac-sub" : "txt-alerta"}">⚠ ${esc(textoConflito(c))}${t.conflito_motivo ? ` — de propósito: ${esc(t.conflito_motivo)}` : c.o.conflito_motivo ? " — aceito na outra turma" : ""}</small>`).join("")}</td>
            <td>${esc((t.dias || []).map((x) => DIAS[x]).join(", "))} · ${esc(hora(t.hora))} (${t.duracao_min} min)</td><td>${esc(P.nomeUsuario(t.professor_id))}</td><td>${t.vagas}</td><td>${esc(t.sala || "")}</td>
            <td>${podeEditar() ? `<button type="button" class="link-botao" data-a="editarTurma" data-id="${t.id}">editar</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="6">Nenhuma turma.</td></tr>`}
        </tbody></table></div>`
      : `<div class="ac-semana">${dias.map((d) => { const ts = turmasDoDia(d);
          return `<div class="ac-dia ${d === hoje() ? "hoje" : ""}"><div class="ac-dia-cab">${esc(DIAS[diaSemana(d)])}<b>${esc(d.slice(8))}</b></div>
            ${ts.map((t) => { const rs = reservasDa(t.id, d); const o = ocupadas(rs); const esp = rs.filter((r) => r.situacao === "espera").length; const pres = rs.filter((r) => r.situacao === "presente").length;
              return `<button type="button" class="ac-aula" data-aula="${t.id}" data-dia="${d}" data-borda="${esc(t.cor || "#999")}"><strong>${esc(hora(t.hora))} ${esc(t.nome)}</strong>
                <small>${esc(P.nomeUsuario(t.professor_id))}${t.sala ? " · " + esc(t.sala) : ""}</small>
                ${conflitosTurma(t).length && !t.conflito_motivo && !conflitosTurma(t).every((c) => c.o.conflito_motivo) ? `<small class="txt-alerta">⚠ conflito de horário</small>` : ""}
                <small>${o}/${t.vagas} vagas${esp ? ` · ${esp} na espera` : ""}${d < hoje() ? ` · ${pres} presente${pres === 1 ? "" : "s"}` : ""}</small>
                <div class="ac-ocup ${o >= t.vagas ? "cheia" : ""}"><i data-largura="${Math.min(100, Math.round(o / t.vagas * 100))}"></i></div></button>`; }).join("") || `<span class="ac-sub">sem aulas</span>`}</div>`; }).join("")}</div>`}
    </div>`;
    el.onclick = (e) => {
      const au = e.target.closest("[data-aula]"); if (au) return dialogoAula(P.porId("acad_turmas", au.dataset.aula), au.dataset.dia);
      const a = e.target.closest("[data-a]"); if (!a) return;
      const op = a.dataset.a;
      if (op === "ant") semanaVista = P.somarDias(semanaVista, -7);
      if (op === "prox") semanaVista = P.somarDias(semanaVista, 7);
      if (op === "hoje") semanaVista = segunda(hoje());
      if (op === "turmas") mostrarTurmas = !mostrarTurmas;
      if (op === "novaTurma") return formTurma(null);
      if (op === "editarTurma") return formTurma(P.porId("acad_turmas", a.dataset.id));
      paginaAulas(el);
    };
  }
  // turmas ativas que se cruzam com esta: mesmo professor ou mesma sala, inclusive aula que passa da meia-noite (sábado → domingo também). Terminar às 20h e outra começar
  // às 20h não é conflito. O banco confere a mesma regra ao gravar (_proc_acad_turma_conflito).
  const minutos = (h) => { const [ a, b ] = hora(h).split(":").map(Number); return a * 60 + (b || 0); };
  const salaIgual = (a, b) => !!String(a || "").trim() && String(a).trim().toLowerCase() === String(b || "").trim().toLowerCase();
  function conflitosTurma(v) {
    if (v.ativo === false || !v.hora) return [];
    const faixa = (t) => ({ dias: (t.dias || []).map(Number), ini: minutos(t.hora), dur: Number(t.duracao_min || 50) }); const eu = faixa(v);
    return D("acad_turmas").filter((o) => o.ativo && o.id !== v.id && window.SKLRegras.cruzam(eu, faixa(o)))
      .map((o) => ({ o, prof: !!v.professor_id && o.professor_id === v.professor_id, sala: salaIgual(v.sala, o.sala) })).filter((x) => x.prof || x.sala);
  }
  const textoConflito = ({ o, prof, sala }) => `${prof && sala ? "mesmo professor e mesma sala" : prof ? "mesmo professor" : "mesma sala"} de “${o.nome}” (${(o.dias || []).map((x) => DIAS[x]).join(", ")} às ${hora(o.hora)}, ${o.duracao_min} min)`;
  async function formTurma(t) {
    await P.form({
      titulo: t ? "Editar turma" : "Nova turma", campos: [
        { id: "nome", rotulo: "Nome", obrig: true },
        { id: "modalidade_id", rotulo: "Modalidade", tipo: "select", vazio: "— sem modalidade —", opcoes: () => D("acad_modalidades").filter((m) => m.ativo || m.id === t?.modalidade_id).map((m) => [ m.id, m.nome ]),
          ajuda: "Liga a turma às ferramentas da modalidade (WOD, faixas, bikes…). Crie em Modalidades." },
        { id: "professor_id", rotulo: "Professor", tipo: "select", opcoes: P.opEquipe() },
        { id: "dias", rotulo: "Dias da semana", tipo: "checks", opcoes: [ 1, 2, 3, 4, 5, 6, 0 ].map((x) => [ x, DIAS[x] ]) },
        { id: "hora", rotulo: "Horário", tipo: "time", obrig: true },
        { id: "duracao_min", rotulo: "Duração (min)", tipo: "number", passo: "5" },
        { id: "vagas", rotulo: "Vagas", tipo: "number", passo: "1", obrig: true },
        { id: "lugares", rotulo: "Bikes / lugares numerados", tipo: "number", passo: "1", ajuda: "Só para aulas com lugar marcado (ciclismo indoor). O aluno escolhe a bike no app. Vazio = sem lugar marcado." },
        { id: "sala", rotulo: "Sala" },
        { id: "cor", rotulo: "Cor na agenda", tipo: "color" },
        { id: "descricao", rotulo: "Descrição (aparece no app do aluno)", tipo: "textarea" },
        { id: "conflito_motivo", rotulo: "Motivo para manter dois horários ao mesmo tempo", largura: "inteira", placeholder: "Ex.: aula compartilhada; a outra turma fica com o professor substituto",
          ajuda: "Só preencha se o sistema avisar que o professor ou a sala já está ocupado e isso for de propósito." },
        { id: "ativo", rotulo: "Situação", tipo: "checkbox", texto: "Turma ativa" },
      ],
      valores: t ? { ...t, hora: hora(t.hora) } : { duracao_min: 50, vagas: 12, cor: "#2563EB", ativo: true, dias: [ 1, 3, 5 ] },
      aoSalvar: (v) => {
        const dias = (v.dias || []).map(Number); if (!dias.length) throw new Error("Escolha ao menos um dia da semana.");
        const mod = v.modalidade_id ? P.porId("acad_modalidades", v.modalidade_id) : null;
        const lugares = v.lugares ? Math.round(Number(v.lugares)) : null;
        if (lugares && lugares < Number(v.vagas || 0)) throw new Error("Com lugares numerados, as vagas não podem passar do número de bikes/lugares.");
        const choques = conflitosTurma({ ...v, dias, id: t?.id });
        if (v.conflito_motivo && v.conflito_motivo.length < 3) throw new Error("Escreva o motivo com um pouco mais de detalhe.");
        if (choques.length && !v.conflito_motivo) throw new Error(`Conflito de horário: ${choques.map(textoConflito).join("; ")}. Mude o horário, o professor ou a sala. Se for de propósito, escreva o motivo no campo “Motivo para manter dois horários ao mesmo tempo”.`);
        if (!choques.length) v.conflito_motivo = null;
        return P.salvar("acad_turmas", { ...v, dias, lugares, modalidade: mod ? mod.nome : (t?.modalidade_id ? null : t?.modalidade ?? null), id: t?.id, version: t?.version });
      },
      aoExcluir: t ? () => P.excluir("acad_turmas", t.id, [ "acad_turmas", "acad_reservas" ]) : null,
    });
    P.redesenhar();
  }
  function dialogoAula(t, dia) {
    if (!t) return;
    const d = document.createElement("dialog"); d.className = "ac-dialogo";
    const SITS = { reservado: [ "Reservado", "azul" ], espera: [ "Na espera", "roxo" ], presente: [ "Presente", "verde" ], faltou: [ "Faltou", "vermelho" ] };
    const desenhar = () => {
      const rs = D("acad_reservas").filter((r) => r.turma_id === t.id && r.data === dia && r.situacao !== "cancelado")
        .sort((x, y) => (x.situacao === "espera") - (y.situacao === "espera") || String(x.created_at).localeCompare(String(y.created_at)));
      const ja = new Set(rs.map((r) => r.aluno_id));
      const livres = D("acad_alunos").filter((a) => [ "ativo", "experimental" ].includes(a.situacao) && !ja.has(a.id)).sort((x, y) => nomeDe(x).localeCompare(nomeDe(y), "pt-BR"));
      const o = ocupadas(rs);
      d.innerHTML = `<div><header><h2>${esc(t.nome)} — ${esc(DIAS_LONGO[diaSemana(dia)])}, ${esc(P.dataBR(dia))} às ${esc(hora(t.hora))}</h2>
          <p class="ajuda">${esc(P.nomeUsuario(t.professor_id))}${t.sala ? " · " + esc(t.sala) : ""} · ${o}/${t.vagas} vagas</p></header>
        <div class="ac-corpo">
          ${rs.length ? `<ul class="ac-lista-aula">${rs.map((r) => { const a = P.porId("acad_alunos", r.aluno_id);
            return `<li>${avatar(nomeDe(a))}<div><strong>${esc(nomeDe(a))}</strong><div class="ac-sub">${r.origem === "aluno" ? "reservou pelo app" : "reservado pela equipe"}</div></div><span class="espaco"></span>
              ${t.lugares && r.situacao !== "espera" ? (podeEditar() ? `<select class="ac-lugar" data-lugar="${r.id}" title="Bike / lugar"><option value="">bike?</option>${Array.from({ length: t.lugares }, (_, i) => i + 1).map((n) => `<option value="${n}" ${r.lugar === n ? "selected" : ""} ${rs.some((o) => o !== r && o.lugar === n) ? "disabled" : ""}>${n}</option>`).join("")}</select>` : (r.lugar ? chip("bike " + r.lugar, "escuro") : "")) : ""}
              ${chip(SITS[r.situacao][0], SITS[r.situacao][1])}
              ${podeEditar() ? `<button type="button" class="ac-icone-bt" data-r="presente" data-id="${r.id}" title="Presente">✅</button><button type="button" class="ac-icone-bt" data-r="faltou" data-id="${r.id}" title="Faltou">❌</button>
                <button type="button" class="ac-icone-bt" data-r="cancelado" data-id="${r.id}" title="Cancelar reserva">🗑</button>` : ""}</li>`; }).join("")}</ul>` : `<p class="ac-vazio">Ninguém reservou ainda.</p>`}
          ${podeEditar() ? `<div class="ac-barra"><select id="acAddAluno"><option value="">Reservar para um aluno…</option>${livres.map((a) => `<option value="${a.id}">${esc(nomeDe(a))}</option>`).join("")}</select>
            <button type="button" class="botao" data-r="add">Reservar</button>${rs.some((r) => r.situacao === "reservado") ? `<span class="espaco"></span><button type="button" class="botao" data-r="todos">✅ Todos presentes</button>` : ""}</div>` : ""}
          ${t.descricao ? `<p class="ac-sub">${esc(t.descricao)}</p>` : ""}
          <p class="erro" hidden></p></div>
        <footer><span class="espaco"></span><button type="button" class="botao-principal" data-r="fechar">Fechar</button></footer></div>`;
    };
    const salvarRes = async (r, situacao) => P.salvar("acad_reservas", { id: r.id, version: r.version, situacao }, { recarregar: false });
    d.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-r]"); if (!b) return;
      const op = b.dataset.r; if (op === "fechar") return d.close();
      const er = () => d.querySelector(".erro");
      try {
        if (op === "add") {
          const alunoId = d.querySelector("#acAddAluno").value; if (!alunoId) return;
          const velha = D("acad_reservas").find((r) => r.turma_id === t.id && r.data === dia && r.aluno_id === alunoId);
          if (velha) await salvarRes(velha, "reservado");
          else await P.salvar("acad_reservas", { turma_id: t.id, aluno_id: alunoId, data: dia, situacao: "reservado", origem: "equipe" }, { recarregar: false });
        } else if (op === "todos") {
          for (const r of D("acad_reservas").filter((r) => r.turma_id === t.id && r.data === dia && r.situacao === "reservado")) await salvarRes(r, "presente");
        } else await salvarRes(P.porId("acad_reservas", b.dataset.id), op);
        await P.carregar([ "acad_reservas" ]); desenhar();
      } catch (err) { const x = er(); if (x) { x.textContent = P.msgErro(err); x.hidden = false; } }
    });
    d.addEventListener("change", async (e) => {
      const sel = e.target.closest("[data-lugar]"); if (!sel) return;
      const r = P.porId("acad_reservas", sel.dataset.lugar); const x = d.querySelector(".erro");
      try { await P.salvar("acad_reservas", { id: r.id, version: r.version, lugar: sel.value ? Number(sel.value) : null }); desenhar(); }
      catch (err) { if (x) { x.textContent = /proc_acad_reservas_lugar|duplicate/i.test(String(err.message)) ? "Essa bike já está com outro aluno." : P.msgErro(err); x.hidden = false; } }
    });
    d.addEventListener("close", () => { d.remove(); P.redesenhar(); });
    document.body.appendChild(d); desenhar(); d.showModal();
  }

  // ======================================================================
  // TREINOS (fichas de todos + biblioteca de exercícios)
  // ======================================================================
  let abaTreinos = "fichas"; let soMeus = null; let buscaEx = "";
  function paginaTreinos(el) {
    if (soMeus === null) soMeus = papel() === "tecnico";
    const ts = D("acad_treinos").filter((t) => t.ativo).filter((t) => { const a = P.porId("acad_alunos", t.aluno_id); return a && [ "ativo", "experimental" ].includes(a.situacao) && (!soMeus || a.professor_id === eu() || t.professor_id === eu()); })
      .sort((x, y) => String(x.validade || "9").localeCompare(String(y.validade || "9")));
    const semTreino = D("acad_alunos").filter((a) => [ "ativo", "experimental" ].includes(a.situacao) && !D("acad_treinos").some((t) => t.aluno_id === a.id && t.ativo) && (!soMeus || a.professor_id === eu()));
    const exs = D("acad_exercicios").filter((x) => P.contem(`${x.nome} ${GRUPOS[x.grupo]} ${x.equipamento || ""}`, buscaEx)).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
    const porGrupo = {}; for (const x of exs) (porGrupo[x.grupo] = porGrupo[x.grupo] || []).push(x);
    el.innerHTML = `<div class="ac ac-pagina">
      <nav class="ac-abas"><button type="button" data-t="fichas" class="${abaTreinos === "fichas" ? "ativo" : ""}">📋 Fichas dos alunos</button><button type="button" data-t="biblioteca" class="${abaTreinos === "biblioteca" ? "ativo" : ""}">📚 Biblioteca de exercícios</button></nav>
      ${abaTreinos === "fichas" ? `
        <div class="ac-barra"><label class="check"><input type="checkbox" id="acSoMeus" ${soMeus ? "checked" : ""}> Só os meus alunos</label></div>
        ${semTreino.length ? `<div class="ac-cartao"><h3>🆕 Alunos sem ficha de treino (${semTreino.length})</h3><div class="ac-chips">${semTreino.map((a) => `<button type="button" class="ac-chip azul" data-aluno="${a.id}">${esc(nomeDe(a))}</button>`).join("")}</div></div>` : ""}
        <div class="ac-cartao tabela-rol"><table class="tabela"><thead><tr><th>Aluno</th><th>Ficha</th><th>Professor</th><th>Validade</th><th>Último treino</th></tr></thead><tbody>
          ${ts.map((t) => { const a = P.porId("acad_alunos", t.aluno_id); const u = D("acad_treino_registros").filter((r) => r.treino_id === t.id).sort((x, y) => y.data.localeCompare(x.data))[0];
            const v = t.validade ? P.diasAte(t.validade) : null;
            return `<tr class="clicavel" data-aluno="${a.id}"><td><strong>${esc(nomeDe(a))}</strong></td><td>${esc(t.nome)}<br><small class="ac-sub">${esc((t.divisoes || []).map((x) => x.letra).join(" · "))}</small></td>
              <td>${esc(P.nomeUsuario(t.professor_id))}</td><td>${v == null ? "—" : v < 0 ? chip("vencida", "vermelho") : v <= 7 ? chip(`${v} dia${v === 1 ? "" : "s"}`, "ambar") : esc(P.dataBR(t.validade))}</td>
              <td>${u ? esc(P.dataBR(u.data)) + (u.origem === "aluno" ? " 📱" : "") : "—"}</td></tr>`; }).join("") || `<tr><td colspan="5">Nenhuma ficha ativa.</td></tr>`}
        </tbody></table></div>`
      : `<div class="ac-barra"><input type="search" id="acBuscaEx" placeholder="Buscar exercício" value="${esc(buscaEx)}"><span class="espaco"></span>
          ${podeEditar() ? `<button type="button" class="botao" data-a="padrao">Adicionar os exercícios padrão</button><button type="button" class="botao-principal" data-a="novoEx">+ Exercício</button>` : ""}</div>
        ${Object.keys(GRUPOS).filter((g) => porGrupo[g]).map((g) => `<div class="ac-cartao"><h3>${esc(GRUPOS[g])} <span class="ac-sub">(${porGrupo[g].length})</span></h3>
          <div class="ac-chips">${porGrupo[g].map((x) => `<button type="button" class="ac-chip ${x.ativo ? "" : "ambar"}" data-ex="${x.id}" title="${esc(x.equipamento || "")}">${esc(x.nome)}</button>`).join("")}</div></div>`).join("") || `<p class="ac-vazio">Nenhum exercício.</p>`}`}
    </div>`;
    const sm = el.querySelector("#acSoMeus"); if (sm) sm.onchange = () => { soMeus = sm.checked; paginaTreinos(el); };
    const be = el.querySelector("#acBuscaEx"); if (be) be.oninput = () => { buscaEx = be.value; const pos = be.selectionStart; paginaTreinos(el); const n = el.querySelector("#acBuscaEx"); n.focus(); n.setSelectionRange(pos, pos); };
    el.onclick = async (e) => {
      const tb = e.target.closest("[data-t]"); if (tb) { abaTreinos = tb.dataset.t; return paginaTreinos(el); }
      const al = e.target.closest("[data-aluno]"); if (al) return P.ir("alunos", { aluno: al.dataset.aluno, aba: "treino" });
      const ex = e.target.closest("[data-ex]"); if (ex) return formExercicio(P.porId("acad_exercicios", ex.dataset.ex));
      const a = e.target.closest("[data-a]")?.dataset.a;
      if (a === "novoEx") return formExercicio(null);
      if (a === "padrao") { const { data, error } = await P.sb.rpc("proc_acad_exercicios_padrao", { p_escritorio: E() });
        if (error) return P.toast(P.msgErro(error)); P.toast(data ? `${data} exercícios adicionados.` : "A biblioteca já tem todos os exercícios padrão."); await P.carregar([ "acad_exercicios" ]); P.redesenhar(); }
    };
  }
  async function formExercicio(x) {
    await P.form({
      titulo: x ? "Editar exercício" : "Novo exercício", campos: [
        { id: "nome", rotulo: "Nome", obrig: true },
        { id: "grupo", rotulo: "Grupo muscular", tipo: "select", vazio: false, opcoes: Object.entries(GRUPOS) },
        { id: "equipamento", rotulo: "Equipamento" },
        { id: "instrucoes", rotulo: "Como fazer", tipo: "textarea" },
        { id: "video_url", rotulo: "Link de vídeo (https://…)", ajuda: "Aparece para o aluno no app, no exercício." },
        { id: "ativo", rotulo: "Situação", tipo: "checkbox", texto: "Aparece na lista ao montar treinos" },
      ],
      valores: x || { grupo: "outro", ativo: true },
      aoSalvar: (v) => P.salvar("acad_exercicios", { ...v, id: x?.id, version: x?.version }),
    });
    P.redesenhar();
  }

  // ======================================================================
  // APARELHOS
  // ======================================================================
  let filtroAp = "";
  let abaAp = "lista";
  function paginaAparelhos(el) {
    const abasAp = `<nav class="ac-abas"><button type="button" data-apaba="lista" class="${abaAp === "lista" ? "ativo" : ""}">🏋️ Aparelhos e manutenção</button>
      <button type="button" data-apaba="qr" class="${abaAp === "qr" ? "ativo" : ""}">📱 QR-Codes e dicas</button></nav>`;
    if (abaAp === "qr") return window.SKLAcadQR ? window.SKLAcadQR.render(el, abasAp, () => { abaAp = "lista"; paginaAparelhos(el); }) : null;
    const h = hoje(); const ap = D("acad_aparelhos");
    const venc = (x) => x.proxima_manutencao && x.proxima_manutencao < h;
    const lista = ap.filter((x) => !filtroAp || (filtroAp === "vencida" ? venc(x) : x.situacao === filtroAp)).sort((x, y) => {
      const ord = { parado: 0, manutencao: 1, atencao: 2, ok: 3 }; return ord[x.situacao] - ord[y.situacao] || String(x.proxima_manutencao || "9").localeCompare(String(y.proxima_manutencao || "9")); });
    const custo = D("acad_manutencoes").filter((m) => m.data >= P.somarDias(h, -365)).reduce((s, m) => s + Number(m.custo || 0), 0);
    const kp = (ic, rot, n, f, cls = "") => `<button type="button" class="ac-kpi ${cls}" data-f="${f}"><div class="ac-kpi-ic">${ic}</div><span>${esc(rot)}</span><strong>${esc(n)}</strong></button>`;
    el.innerHTML = `<div class="ac ac-pagina">${abasAp}
      <div class="ac-kpis">${kp("🏋️", "Aparelhos", ap.length, "")}${kp("✅", "Funcionando", ap.filter((x) => x.situacao === "ok").length, "ok", "ok")}
        ${kp("⚠️", "Atenção", ap.filter((x) => x.situacao === "atencao").length, "atencao")}${kp("🔧", "Em manutenção", ap.filter((x) => x.situacao === "manutencao").length, "manutencao")}
        ${kp("⛔", "Parados", ap.filter((x) => x.situacao === "parado").length, "parado", ap.some((x) => x.situacao === "parado") ? "alerta" : "")}
        ${kp("📅", "Revisão vencida", ap.filter(venc).length, "vencida", ap.some(venc) ? "alerta" : "")}
        ${P.pode("ver_financeiro") ? kp("💰", "Gasto em 12 meses", P.moeda(custo), "") : ""}</div>
      <div class="ac-barra">${filtroAp ? `<span class="ac-sub">Filtro: ${esc(filtroAp === "vencida" ? "revisão vencida" : SIT_AP[filtroAp][0])}</span><button type="button" class="link-botao" data-f="">limpar</button>` : ""}<span class="espaco"></span>
        ${podeEditar() ? `<button type="button" class="botao-principal" data-a="novo">+ Aparelho</button>` : ""}</div>
      ${lista.length ? `<div class="ac-aparelhos">${lista.map((x) => { const ms = D("acad_manutencoes").filter((m) => m.aparelho_id === x.id).sort((a, b) => b.data.localeCompare(a.data));
        const dv = x.proxima_manutencao ? P.diasAte(x.proxima_manutencao) : null;
        return `<article class="ac-aparelho ${x.situacao}"><div class="ac-aparelho-cab">${P.miniFoto(x.foto)}<div><h4>${esc(x.nome)}</h4><div class="ac-sub">${esc([ CAT_AP[x.categoria], x.sala, [ x.marca, x.modelo ].filter(Boolean).join(" ") ].filter(Boolean).join(" · "))}</div></div></div>
          <div class="ac-chips">${chip(SIT_AP[x.situacao][0], SIT_AP[x.situacao][1])}${dv == null ? "" : dv < 0 ? chip(`revisão vencida há ${-dv} dias`, "vermelho") : dv <= 15 ? chip(`revisão em ${dv} dias`, "ambar") : chip(`revisão ${P.dataBR(x.proxima_manutencao)}`)}
            ${x.garantia_ate && x.garantia_ate >= h ? chip(`garantia até ${P.dataBR(x.garantia_ate)}`, "azul") : ""}</div>
          ${x.observacoes ? `<p class="ac-sub">📝 ${esc(x.observacoes)}</p>` : ""}
          ${ms.length ? `<details><summary>Histórico (${ms.length})</summary><ul class="ac-atencao">${ms.map((m) => `<li><span class="ac-ic">${m.tipo === "corretiva" ? "🛠️" : m.tipo === "limpeza" ? "🧽" : "🔧"}</span><div><strong>${esc(P.dataBR(m.data))} · ${esc(m.tipo)}</strong><div class="ac-sub">${esc([ m.descricao, m.fornecedor, m.custo ? P.moeda(m.custo) : "" ].filter(Boolean).join(" · "))}</div></div></li>`).join("")}</ul></details>` : ""}
          ${podeEditar() ? `<div class="mini-acoes"><button type="button" class="botao pequeno" data-a="manut" data-id="${x.id}">🔧 Registrar manutenção</button>${P.funcao("acad_qr_aparelhos") ? `<button type="button" class="botao pequeno" data-a="dicas" data-id="${x.id}">📱 Dicas ${x.dicas && Object.keys(x.dicas).length ? "✓" : ""}</button>` : ""}<button type="button" class="link-botao" data-a="editar" data-id="${x.id}">editar</button></div>` : ""}
        </article>`; }).join("")}</div>` : `<p class="ac-vazio">Nenhum aparelho${filtroAp ? " com esse filtro" : ""}.</p>`}</div>`;
    el.onclick = (e) => {
      const ab = e.target.closest("[data-apaba]"); if (ab) { abaAp = ab.dataset.apaba; return paginaAparelhos(el); }
      const f = e.target.closest("[data-f]"); if (f) { filtroAp = f.dataset.f; return paginaAparelhos(el); }
      if (e.target.closest('[data-a="dicas"]')) return window.SKLAcadQR?.editarDicas(P.porId("acad_aparelhos", e.target.closest('[data-a="dicas"]').dataset.id));
      const b = e.target.closest("[data-a]"); if (!b) return;
      if (b.dataset.a === "novo") return formAparelho(null);
      if (b.dataset.a === "editar") return formAparelho(P.porId("acad_aparelhos", b.dataset.id));
      if (b.dataset.a === "manut") return formManutencao(P.porId("acad_aparelhos", b.dataset.id));
    };
  }
  async function formAparelho(x) {
    await P.form({
      titulo: x ? "Editar aparelho" : "Novo aparelho", campos: [
        { id: "nome", rotulo: "Nome", obrig: true },
        { id: "categoria", rotulo: "Categoria", tipo: "select", vazio: false, opcoes: Object.entries(CAT_AP) },
        { id: "situacao", rotulo: "Situação", tipo: "select", vazio: false, opcoes: Object.entries(SIT_AP).map(([ k, [ t ] ]) => [ k, t ]) },
        { id: "marca", rotulo: "Marca" }, { id: "modelo", rotulo: "Modelo" }, { id: "numero_serie", rotulo: "Número de série" }, { id: "sala", rotulo: "Local / sala" },
        { id: "comprado_em", rotulo: "Comprado em", tipo: "date" }, { id: "garantia_ate", rotulo: "Garantia até", tipo: "date" },
        { id: "periodicidade_dias", rotulo: "Revisão a cada (dias)", tipo: "number", passo: "1", ajuda: "Ex.: 90 para revisão trimestral." },
        { id: "proxima_manutencao", rotulo: "Próxima revisão", tipo: "date" },
        { id: "foto", rotulo: "Foto", tipo: "foto" },
        { id: "observacoes", rotulo: "Observações", tipo: "textarea" },
      ],
      valores: x || { categoria: "musculacao", situacao: "ok", periodicidade_dias: 90 },
      aoSalvar: (v) => P.salvar("acad_aparelhos", { ...v, id: x?.id, version: x?.version }),
      aoExcluir: x ? () => P.excluir("acad_aparelhos", x.id, [ "acad_aparelhos", "acad_manutencoes" ]) : null,
    });
    P.redesenhar();
  }
  async function formManutencao(x) {
    await P.form({
      titulo: "Registrar manutenção", subtitulo: x.nome, campos: [
        { id: "data", rotulo: "Data", tipo: "date", obrig: true },
        { id: "tipo", rotulo: "Tipo", tipo: "select", vazio: false, opcoes: [ [ "preventiva", "Preventiva (revisão)" ], [ "corretiva", "Corretiva (conserto)" ], [ "limpeza", "Limpeza" ] ] },
        { id: "descricao", rotulo: "O que foi feito", tipo: "textarea", obrig: true },
        { id: "custo", rotulo: "Custo (R$)", tipo: "number", passo: "0.01" },
        { id: "fornecedor", rotulo: "Fornecedor / técnico" },
        { id: "responsavel_id", rotulo: "Quem acompanhou", tipo: "select", opcoes: P.opEquipe() },
        { id: "proxima", rotulo: "Próxima revisão", tipo: "date", ajuda: x.periodicidade_dias ? `Vazio = daqui a ${x.periodicidade_dias} dias.` : "" },
        { id: "situacao_depois", rotulo: "Como o aparelho ficou", tipo: "select", vazio: false, opcoes: Object.entries(SIT_AP).map(([ k, [ t ] ]) => [ k, t ]) },
      ],
      valores: { data: hoje(), tipo: "preventiva", responsavel_id: eu(), situacao_depois: "ok" },
      aoSalvar: async (v) => {
        const { situacao_depois, ...m } = v;
        await P.salvar("acad_manutencoes", { ...m, aparelho_id: x.id }, { recarregar: false });
        await P.carregar([ "acad_aparelhos" ]);
        const atual = P.porId("acad_aparelhos", x.id);
        if (atual.situacao !== situacao_depois) await P.salvar("acad_aparelhos", { id: x.id, version: atual.version, situacao: situacao_depois }, { recarregar: false });
        await P.carregar([ "acad_aparelhos", "acad_manutencoes" ]);
        return true;
      },
    });
    P.redesenhar();
  }

  // ======================================================================
  // PLANOS
  // ======================================================================
  function paginaPlanos(el) {
    const pls = D("acad_planos").sort((x, y) => (y.ativo - x.ativo) || Number(x.valor) / x.meses - Number(y.valor) / y.meses);
    const ativos = D("acad_alunos").filter((a) => a.situacao === "ativo");
    const mensal = ativos.reduce((s, a) => { const p = planoDe(a); return s + (p ? Number(p.valor) / p.meses : 0); }, 0);
    el.innerHTML = `<div class="ac ac-pagina">
      <div class="ac-kpis">
        <div class="ac-kpi"><div class="ac-kpi-ic">🏋️</div><span>Alunos ativos</span><strong>${ativos.length}</strong></div>
        ${P.pode("ver_financeiro") ? `<div class="ac-kpi"><div class="ac-kpi-ic">💰</div><span>Receita mensal prevista</span><strong>${esc(P.moeda(mensal))}</strong></div>
          <div class="ac-kpi"><div class="ac-kpi-ic">🎯</div><span>Ticket médio por aluno</span><strong>${esc(P.moeda(ativos.length ? mensal / ativos.length : 0))}</strong></div>` : ""}
      </div>
      <div class="ac-barra"><span class="ac-sub">O plano define o valor e a frequência das mensalidades (geradas no dia de vencimento de cada aluno).</span><span class="espaco"></span>
        ${P.pode("gerir_financeiro") ? `<button type="button" class="botao" data-a="gerar">💸 Gerar mensalidades dos próximos 35 dias</button>` : ""}
        ${P.pode("configurar") ? `<button type="button" class="botao-principal" data-a="novo">+ Plano</button>` : ""}</div>
      <div class="ac-planos">${pls.map((p) => { const n = ativos.filter((a) => a.plano_id === p.id).length;
        return `<article class="ac-plano ${p.ativo ? "" : "inativo"}"><h3>${esc(p.nome)}</h3>
          <div class="ac-preco">${esc(P.moeda(p.valor))} <small>${esc(MESES_PLANO[p.meses])}</small></div>
          ${p.meses > 1 ? `<div class="ac-sub">equivale a ${esc(P.moeda(p.valor / p.meses))} por mês</div>` : ""}
          <div class="ac-chips">${chip(`${n} aluno${n === 1 ? "" : "s"}`, "escuro")}${p.aulas_semana ? chip(`até ${p.aulas_semana} aulas/semana`, "azul") : chip("aulas livres", "verde")}${p.taxa_matricula ? chip(`matrícula ${P.moeda(p.taxa_matricula)}`) : ""}${!p.ativo ? chip("desativado") : ""}</div>
          ${p.modalidades ? `<p class="ac-sub">${esc(p.modalidades)}</p>` : ""}${p.descricao ? `<p>${esc(p.descricao)}</p>` : ""}
          ${P.pode("configurar") ? `<div class="mini-acoes"><button type="button" class="link-botao" data-a="editar" data-id="${p.id}">editar</button></div>` : ""}</article>`; }).join("") || `<p class="ac-vazio">Nenhum plano ainda.</p>`}</div></div>`;
    el.onclick = (e) => {
      const b = e.target.closest("[data-a]"); if (!b) return;
      if (b.dataset.a === "gerar") return gerarMensalidades(null);
      if (b.dataset.a === "novo") return formPlano(null);
      if (b.dataset.a === "editar") return formPlano(P.porId("acad_planos", b.dataset.id));
    };
  }
  async function formPlano(p) {
    await P.form({
      titulo: p ? "Editar plano" : "Novo plano", campos: [
        { id: "nome", rotulo: "Nome", obrig: true },
        { id: "valor", rotulo: "Valor de cada cobrança (R$)", tipo: "number", passo: "0.01", obrig: true },
        { id: "meses", rotulo: "Cobrança", tipo: "select", vazio: false, opcoes: Object.entries(MESES_PLANO).map(([ k, t ]) => [ k, t ]) },
        { id: "aulas_semana", rotulo: "Limite de aulas por semana", tipo: "number", passo: "1", ajuda: "Vazio = sem limite. O app do aluno respeita esse limite ao reservar." },
        { id: "taxa_matricula", rotulo: "Taxa de matrícula (R$)", tipo: "number", passo: "0.01" },
        { id: "modalidades", rotulo: "Modalidades incluídas" },
        { id: "descricao", rotulo: "Descrição", tipo: "textarea" },
        { id: "ativo", rotulo: "Situação", tipo: "checkbox", texto: "Plano disponível para novas matrículas" },
      ],
      valores: p ? { ...p, meses: String(p.meses) } : { meses: "1", ativo: true },
      aoSalvar: (v) => P.salvar("acad_planos", { ...v, meses: Number(v.meses), id: p?.id, version: p?.version }),
    });
    P.redesenhar();
  }

  // ======================================================================
  // registro das telas e ganchos no resto do sistema
  // ======================================================================
  P.pagina("alunos", { titulo: "Alunos", render(el, param) {
    const a = param?.aluno && P.porId("acad_alunos", param.aluno);
    if (a) return fichaAluno(el, a, param.aba);
    return listaAlunos(el);
  } });
  P.pagina("aulas", { titulo: "Aulas e turmas", render: paginaAulas });
  P.pagina("treinos", { titulo: "Treinos", render: paginaTreinos });
  P.pagina("aparelhos", { titulo: "Aparelhos", render: paginaAparelhos });
  P.pagina("planos", { titulo: "Planos", render: paginaPlanos });


  // ---------------- Tutoriais (ramo academia) ----------------
  const TUTORIAIS = [
    { t: "Primeiro: como o sistema da academia funciona", p: [
      "O sistema organiza alunos, planos e mensalidades, aulas e turmas, fichas de treino, avaliações físicas (inclusive bioimpedância) e aparelhos, e dá a cada aluno um app próprio no celular.",
      "Quem faz o quê: a GERÊNCIA vê e faz tudo; o PROFESSOR / PERSONAL monta treinos, lança avaliações e vê a saúde só dos alunos dele; a RECEPÇÃO / FINANCEIRO cuida de matrícula, mensalidades e aulas, sem ver dados de saúde.",
      "O sistema só mostra a realidade se for alimentado: presença na aula, treino feito, avaliação e pagamento recebido. Leva segundos.",
    ] },
    { t: "Painel da academia", p: [
      "É a primeira tela: alunos ativos, aulas de hoje com as reservas, mensalidades atrasadas, fotos novas que os alunos mandaram, aparelhos com problema e alunos sem a ciência da LGPD.",
      "\"Precisa de atenção\" lista o que fazer agora (cobrar, ver fotos, renovar fichas de treino, falar com quem sumiu há 14 dias). Toque no item para abrir a lista já filtrada.",
      "Aniversariantes do mês: o botão 🎉 Parabéns abre o WhatsApp com a mensagem pronta.",
    ] },
    { t: "Cadastrar um aluno (matrícula)", p: [
      "Alunos → + Novo aluno: nome, celular, nascimento, objetivo, plano, professor responsável, dia do vencimento e contatos de emergência (e do responsável, se for menor).",
      "Ao salvar, o sistema cria a matrícula e, se houver plano, as mensalidades dos próximos 35 dias. Em seguida abre a aba LGPD para registrar a ciência.",
      "Não escreva dados de saúde em Observações: eles ficam na aba Saúde, que é protegida.",
    ] },
    { t: "Ciência da LGPD (dados de saúde)", p: [
      "Saúde, avaliações e fotos são dados sensíveis (LGPD, art. 11). O sistema só guarda depois que o aluno dá ciência do termo.",
      "O aluno pode dar a ciência sozinho pelo app (aba Perfil), ou a equipe registra na ficha → aba LGPD → \"Registrar ciência (presencial)\", com o aluno presente.",
      "Fotos de evolução são OPCIONAIS: só com a autorização do aluno. Ele pode retirar a autorização e apagar as fotos quando quiser.",
      "Quem vê: a gerência e o professor responsável pelo aluno. A recepção não vê. A SKL só acessa para suporte técnico, com sigilo.",
    ] },
    { t: "Montar a ficha de treino", p: [
      "Na ficha do aluno → aba Treino → \"+ Montar treino\". Dê um nome (ex.: Hipertrofia ABC — fase 1), objetivo, nível, professor e validade.",
      "Crie as divisões (A, B, C…) e os exercícios de cada uma: séries, repetições, carga, descanso e observação. Ao digitar o nome, a lista sugere os exercícios da biblioteca.",
      "Para ganhar tempo, \"Começar a partir de outra ficha\" copia um treino pronto; depois é só ajustar. \"Duplicar\" faz o mesmo a partir da ficha do aluno.",
      "\"🖨️ Imprimir\" gera a ficha com colunas para marcar 8 treinos. A ficha aparece no app do aluno, com a divisão do dia.",
    ] },
    { t: "Treino feito e frequência", p: [
      "O aluno marca \"Concluir treino\" no app; a equipe também pode marcar em \"✓ Treino feito\" na ficha.",
      "Aba Frequência: quadro das últimas 16 semanas, média por semana e há quantos dias o aluno não treina. Quem passa de 14 dias aparece no Painel.",
    ] },
    { t: "Avaliação física (dobras e fita)", p: [
      "Ficha do aluno → aba Avaliações → \"+ Avaliação (dobras / fita)\": peso, altura, % de gordura, protocolo, medidas e sinais (pressão e frequência cardíaca).",
      "Os gráficos de peso, gordura, massa magra e cintura se montam sozinhos. Metas de peso e gordura (aba Saúde) aparecem como linha tracejada.",
      "Os pontos dourados no gráfico de peso são pesos que o próprio aluno informou pelo app.",
    ] },
    { t: "Bioimpedância", p: [
      "Ficha do aluno → aba Avaliações → \"⚡ Bioimpedância\": copie da balança a massa muscular, massa de gordura, gordura visceral, água corporal, metabolismo basal, idade metabólica, massa óssea e ângulo de fase.",
      "Se a balança faz análise segmentar, preencha músculo (kg) e gordura (%) de cada braço, perna e do tronco. O sistema mostra o desenho por região e avisa quando um lado tem mais de 8% de diferença.",
      "Cada indicador mostra a diferença desde a primeira leitura (verde = melhorou). As faixas (visceral, água, idade metabólica) são só orientação: cada fabricante tem a sua.",
      "Para comparar de verdade: mesma balança, mesmo horário, em jejum e sem treinar antes.",
    ] },
    { t: "Fotos de evolução", p: [
      "Com a autorização do aluno, ele manda fotos pelo app (frente, lado, costas) e o professor recebe um aviso no sino. A equipe também pode adicionar fotos na aba Fotos.",
      "Marque 2 fotos e toque em \"↔️ Comparar\" para ver antes e depois lado a lado. \"💬 Comentar\" deixa um recado que o aluno vê no app.",
    ] },
    { t: "Relatório de evolução (PDF)", p: [
      "Na ficha do aluno, \"📈 Relatório de evolução\": escolha o período, se quer incluir as fotos de antes e depois e escreva um comentário.",
      "Sai um PDF com a marca da academia: resumo com as diferenças, metas, gráficos, bioimpedância e análise segmentar, medidas, frequência por mês e o comentário do professor.",
      "Tem dados de saúde: entregue só ao próprio aluno. Não é diagnóstico médico.",
    ] },
    { t: "Aulas e turmas", p: [
      "Aulas e turmas → \"+ Nova turma\": nome, modalidade, professor, dias da semana, horário, duração, vagas, sala e cor.",
      "A semana mostra cada aula com as vagas ocupadas. Toque na aula para reservar para um aluno, marcar presente / faltou ou \"Todos presentes\".",
      "Turma cheia vai para a lista de espera; se alguém cancelar, o primeiro da espera entra sozinho. O limite de aulas por semana do plano é respeitado no app.",
    ] },
    { t: "Mensalidades e recibo", p: [
      "Ficha do aluno → aba Mensalidades: plano, vencimento, em aberto e em atraso. \"Receber\" dá baixa (PIX, cartão, dinheiro…) e \"🧾 recibo\" gera o recibo.",
      "\"Gerar próximas mensalidades\" (no aluno ou em Planos, para todos) cria as que faltam até 35 dias à frente, no dia de vencimento de cada um.",
      "\"💬 Cobrar pelo WhatsApp\" abre a mensagem pronta com as mensalidades vencidas.",
    ] },
    { t: "App do aluno", p: [
      "Na ficha do aluno, \"📱 App do aluno\" → \"Gerar link\" → \"Mandar pelo WhatsApp\". O link é pessoal e não precisa de senha; o aluno pode instalar como app no celular.",
      "No app o aluno vê o treino do dia (e marca como feito), reserva aulas, acompanha a evolução e a bioimpedância, informa o peso, manda fotos (se autorizar), vê as mensalidades e baixa os recibos.",
      "Perdeu o celular? Gere um link novo: o antigo para de funcionar na hora.",
      "Em Configurações → Funções dá para desligar fotos pelo app, peso informado pelo aluno e reserva de aulas pelo app.",
    ] },
    { t: "Aparelhos e manutenção", p: [
      "Aparelhos → \"+ Aparelho\": nome, categoria, marca, local, garantia e de quantos em quantos dias faz revisão.",
      "\"🔧 Registrar manutenção\": preventiva, corretiva ou limpeza, custo e fornecedor. A próxima revisão é marcada sozinha e o aparelho fica com a situação escolhida.",
      "O Painel avisa aparelhos parados, em manutenção ou com revisão vencendo.",
    ] },
    { t: "Planos", p: [
      "Planos → \"+ Plano\": valor de cada cobrança, de quanto em quanto tempo (mensal, trimestral, anual…), limite de aulas por semana e taxa de matrícula.",
      "A tela mostra a receita mensal prevista e o ticket médio dos alunos ativos.",
    ] },
    { t: "Modalidades: musculação, cross, corrida, lutas, bike e dança", p: [
      "Menu Modalidades → \"+ Modalidade\" e escolha um modelo pronto: Cross training, Corrida e endurance, Jiu-jitsu (adulto ou kids), Muay Thai, Ciclismo indoor, Dança fitness, Musculação ou Outra (pilates, yoga, natação…). Depois mude nome, cor e listas em ⚙️ Configurar.",
      "Ligue cada turma à modalidade: Aulas e turmas → editar a turma → campo \"Modalidade\". É assim que as presenças contam para a faixa e para a frequência da modalidade.",
      "Coloque os alunos: na modalidade (👥 Alunos → \"+ Incluir aluno\") ou na ficha do aluno (aba 🥋 Modalidades). Ali vão a faixa atual, a categoria (RX/Adaptado) e o objetivo (ex.: meia maratona).",
      "O que o professor registra não é dado de saúde (só carga, tempo, distância, esforço e zona), por isso toda a equipe vê. Saúde e avaliações continuam protegidas.",
    ] },
    { t: "Cross training: WOD do dia, ranking e recordes", p: [
      "Modalidade → 🔥 WOD do dia → \"+ WOD\". Dá para começar de um benchmark (Fran, Cindy, Grace, Helen, Karen, Murph) ou escrever o seu: formato (For Time, AMRAP, EMOM, Tabata…), como pontua (tempo, rounds, carga, repetições), time cap e versão adaptada.",
      "\"+ Lançar resultado\": escolha o aluno, digite o tempo (5:40), os rounds + repetições ou a carga e marque se fez RX. O ranking se monta sozinho (RX primeiro). \"🖨️ Quadro\" imprime o WOD com o ranking para pendurar no box.",
      "🏆 Recordes (PR): carga máxima, tempo de benchmark ou repetições por movimento. A lista de movimentos fica em ⚙️ Configurar.",
      "Com a função \"Aluno lança resultados pelo app\" ligada, o próprio aluno lança o WOD e os recordes no celular (aparece com 📱). O professor pode corrigir.",
    ] },
    { t: "Lutas: faixas, graus e quem está apto a graduar", p: [
      "Jiu-jitsu e Muay Thai já vêm com as faixas (modelo IBJJF e kruang). Em ⚙️ Configurar, cada linha é uma faixa: nome ; cor ; cor da ponta ; graus ; meses por grau ; meses até a próxima ; aulas ; idade mínima. Confira com a sua federação.",
      "🎖️ Graduações mostra quantos alunos há em cada faixa e separa quem já cumpre tempo, aulas e idade (\"Aptos a graduar\") de quem está a caminho. É só uma ajuda: quem decide é o professor.",
      "\"Graduar\": escolha a faixa e o grau, a data e uma observação (exame, banca). Fica no 📜 Histórico e na ficha do aluno, e o aluno vê a faixa nova no app.",
    ] },
    { t: "Corrida e endurance: treinos, provas e volume", p: [
      "🏃 Treinos e provas → \"+ Registrar\": esporte (corrida, ciclismo, natação, triatlo), distância, tempo, zona (Z1 a Z5) e esforço de 0 a 10. O ritmo por km sai sozinho.",
      "Provas e testes (ex.: 5 km) ficam marcados e aparecem na ficha do aluno com o tempo e o ritmo.",
      "📊 Volume semanal mostra os quilômetros de cada aluno nas últimas 8 semanas: aumentos grandes de uma semana para outra merecem atenção.",
    ] },
    { t: "Ciclismo indoor: bikes numeradas", p: [
      "Na turma de bike, informe quantas bikes há na sala (campo \"Bikes / lugares numerados\").",
      "Depois de reservar a aula no app, o aluno toca em \"🚴 Escolher bike\" e vê a sala com as bikes livres. A recepção também pode trocar a bike de alguém em 🚴 Sala e bikes ou na lista da aula.",
    ] },
    { t: "QR-Code nos aparelhos", p: [
      "Aparelhos → 📱 QR-Codes e dicas. Em cada aparelho, \"✏️ Dicas\": músculos trabalhados, regulagem, passo a passo, erros comuns, segurança, respiração, sugestão para iniciantes e, se quiser, um vídeo do YouTube.",
      "Marque os aparelhos e toque em \"🖨️ Imprimir etiquetas\" (média: 6 por folha, grande: 2 por folha). Imprima em papel adesivo e cole num lugar visível do aparelho.",
      "O aluno aponta a câmera do celular e abre a página com as dicas, sem login e sem nada pessoal. \"👁️ Ver como o aluno vê\" mostra a página.",
      "Etiqueta arrancada ou fotografada fora da academia? \"mais…\" → gerar código novo: a etiqueta antiga para de funcionar. Dá para desligar o QR de um aparelho ou de todos (Configurações → Funções).",
    ] },
    { t: "Loja e estoque (suplementos, luvas, bebidas…)", p: [
      "Loja e estoque → \"+ Produto\": nome, categoria, preço, custo, estoque inicial, estoque mínimo e validade.",
      "\"🛒 Nova venda\": toque nos produtos, escolha a forma (PIX, dinheiro, cartão ou na conta do aluno) e conclua. O estoque baixa sozinho e sai o recibo. \"Na conta do aluno\" vira uma cobrança no financeiro dele, junto da mensalidade.",
      "\"🔁 Entrada / ajuste\": compra (com custo e fornecedor), contagem (informe quanto tem), perda/vencido ou uso interno. Cada produto tem o histórico completo em 🔁 Movimentos.",
      "Os números do topo mostram vendas e lucro do mês, o valor parado em estoque, o que está abaixo do mínimo e o que vence em 30 dias. Cancelar uma venda devolve os itens ao estoque.",
    ] },
  ];
  const tutOrig = P.paginas.tutoriais;
  if (tutOrig) P.pagina("tutoriais", {
    titulo: "Tutoriais",
    render(el, param) {
      if (!ativo()) return tutOrig.render(el, param);
      el.innerHTML = `<div class="cartao"><p class="ajuda">Passo a passo de cada parte do sistema da academia. Suporte: contato@sklgeosolucoes.com.br · (66) 99273-7646.</p></div>
        ${TUTORIAIS.map((x, i) => `<details class="cartao tutorial" ${i === 0 ? "open" : ""}><summary>${esc(x.t)}</summary><ol>${x.p.map((l) => `<li>${esc(l)}</li>`).join("")}</ol></details>`).join("")}`;
    },
  });

  // o "Hoje" vira o painel da academia
  const hojeOrig = P.paginas.hoje; P.NOME_TELA.hoje = () => ativo() && "Painel";
  if (hojeOrig) P.pagina("hoje", {
    titulo: "Hoje",
    render(el, param) { return ativo() ? painel(el) : hojeOrig.render(el, param); },
  });
  // links do financeiro/agenda que abririam o processo (a matrícula) vão para a ficha do aluno
  const abrirProjOrig = P.abrirProjeto;
  P.abrirProjeto = (id, aba) => { if (ativo()) { const a = D("acad_alunos").find((x) => x.projeto_id === id); if (a) return P.ir("alunos", { aluno: a.id, aba: "mensalidades" }); } return abrirProjOrig(id, aba); };
  const abrirPessoaOrig = P.abrirPessoa;
  P.abrirPessoa = (id) => { if (ativo()) { const a = D("acad_alunos").find((x) => x.pessoa_id === id); if (a) return P.ir("alunos", { aluno: a.id }); } return abrirPessoaOrig(id); };
})();
