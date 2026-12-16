// App do aluno (página pública, sem senha): o link pessoal aluno.html#t=<token> abre o treino do dia, as aulas da semana
// (reservar / cancelar), a evolução (peso, gordura, fotos), as mensalidades com recibo e o perfil com a ciência da LGPD.
// O token fica depois do "#" e também guardado no aparelho (para o app instalado abrir sozinho); no banco só existe o
// sha256 dele. Dados de saúde só aparecem depois da ciência da LGPD; fotos só com a autorização do próprio aluno.
// Tudo passa por 2 funções do banco: proc_acad_portal_dados (ler) e proc_acad_portal_acao (gravar).
(() => {
  "use strict";
  const CFG = window.SKL_PROC_CONFIG;
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const somar = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const dataBR = (iso) => { if (!iso) return ""; const [ a, m, d ] = String(iso).slice(0, 10).split("-"); return `${d}/${m}/${a}`; };
  const diasAte = (iso) => Math.round((new Date(String(iso).slice(0, 10) + "T12:00:00") - new Date(hoje() + "T12:00:00")) / 864e5);
  const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const num = (v, c = 1) => v == null || v === "" ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c });
  const DIAS = [ "Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado" ];
  const dow = (iso) => new Date(iso + "T12:00:00").getDay();
  const OBJ = { emagrecimento: "Emagrecimento", hipertrofia: "Hipertrofia", condicionamento: "Condicionamento", saude: "Saúde e qualidade de vida", desempenho: "Desempenho", reabilitacao: "Reabilitação" };
  const FORMAS = { pix: "PIX", cartao_credito: "cartão de crédito", cartao_debito: "cartão de débito", boleto: "boleto", transferencia: "transferência", deposito: "depósito", dinheiro: "dinheiro", cheque: "cheque", cartao: "cartão" };
  const ERROS = {
    LINK_INVALIDO: "Este link não vale mais. Peça um link novo na recepção da academia.",
    PORTAL_DESLIGADO: "O app do aluno está desligado no momento. Fale com a academia.",
    MATRICULA_CANCELADA: "Sua matrícula está cancelada.", MATRICULA_INATIVA: "Sua matrícula não está ativa: fale com a recepção para reservar aulas.",
    FUNCAO_DESLIGADA: "A academia não liberou esta função no app.", AULA_INVALIDA: "Aula não encontrada.",
    FORA_DO_PRAZO: "Essa aula já começou ou está muito longe (reservas até 14 dias antes).",
    LIMITE_SEMANA: "Você já chegou ao limite de aulas desta semana do seu plano.",
    LGPD_PENDENTE: "Antes, leia e dê ciência sobre os seus dados (aba Perfil).", FOTOS_NAO_ACEITAS: "Autorize as fotos de evolução no Perfil para enviar.",
    MUITOS_ENVIOS: "Você já enviou bastante hoje. Tente amanhã.", DADOS_INVALIDOS: "Confira os dados e tente de novo.",
  };
  const msg = (c) => ERROS[c] || "Não foi possível agora. Confira a internet e tente de novo.";

  // ---------------- token (link) ----------------
  const CHAVE = (CFG.prefixo || "skl_proc") + "_aluno_token";
  function token() {
    const h = new URLSearchParams(location.hash.slice(1)).get("t") || new URLSearchParams(location.search).get("t") || "";
    if (/^[0-9a-f]{48}$/.test(h)) { try { localStorage.setItem(CHAVE, h); } catch { /* */ } return h; }
    try { const g = localStorage.getItem(CHAVE) || ""; return /^[0-9a-f]{48}$/.test(g) ? g : ""; } catch { return ""; }
  }
  const TK = token();

  async function rpc(nome, corpo) {
    const r = await fetch(`${CFG.supabase_url}/rest/v1/rpc/${nome}`, { method: "POST", cache: "no-store",
      headers: { apikey: CFG.supabase_anon_key, Authorization: `Bearer ${CFG.supabase_anon_key}`, "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    if (!r.ok) throw new Error("REDE");
    return r.json();
  }
  const ler = (semana) => rpc("proc_acad_portal_dados", { p_token: TK, p_semana: semana || null });
  async function acao(a, dados) {
    let r; try { r = await rpc("proc_acad_portal_acao", { p_token: TK, p_acao: a, p_dados: dados || {} }); } catch { r = { erro: "REDE" }; }
    if (r?.erro) { toast(msg(r.erro)); return null; }
    return r;
  }
  let tToast;
  function toast(t) { const el = $("toast"); el.textContent = t; el.hidden = false; clearTimeout(tToast); tToast = setTimeout(() => { el.hidden = true; }, 3800); }

  // ---------------- marca ----------------
  const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [ (n >> 16) & 255, (n >> 8) & 255, n & 255 ]; };
  const rgbHex = (r) => "#" + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const misturar = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); return rgbHex(x.map((v, i) => v + (y[i] - v) * t)); };
  function marca(e) {
    const c1 = /^#[0-9a-f]{6}$/i.test(e.cor_primaria || "") ? e.cor_primaria : "#1B1F3B";
    const c2 = /^#[0-9a-f]{6}$/i.test(e.cor_destaque || "") ? e.cor_destaque : "#FF6B2C";
    const r = document.documentElement.style;
    r.setProperty("--cor", c1); r.setProperty("--cor-escura", misturar(c1, "#000000", .3)); r.setProperty("--cor-clara", misturar(c1, "#ffffff", .9));
    r.setProperty("--destaque", c2); r.setProperty("--destaque-claro", misturar(c2, "#ffffff", .85));
    document.querySelector('meta[name="theme-color"]').setAttribute("content", c1);
    if (e.logo) { $("logo").src = e.logo; document.querySelector('link[rel="icon"]').href = e.logo; }
    $("nomeAcademia").textContent = e.nome || "Academia";
    document.title = `${e.nome || "Academia"} · Meu treino`;
  }

  // ---------------- estado ----------------
  let D = null; let tela = "treino"; let semana = null; let ocupado = false;
  const letraEscolhida = {};
  async function carregar(manter) {
    let r; try { r = await ler(semana); } catch { r = { erro: "REDE" }; }
    if (r?.erro) {
      if (r.erro === "LINK_INVALIDO") { try { localStorage.removeItem(CHAVE); } catch { /* */ } }
      if (!manter || !D) aviso(r.erro === "REDE" ? "Sem conexão" : "Não foi possível abrir", msg(r.erro));
      return;
    }
    D = r; marca(D.escritorio || {});
    $("saudacao").textContent = `Olá, ${(D.aluno.apelido || D.aluno.nome || "").split(" ")[0]}!`;
    $("nav").hidden = false;
    $("navPag").hidden = !D.funcoes?.financeiro;
    desenhar();
  }
  function aviso(t, x) { $("conteudo").innerHTML = `<section class="al-cartao al-aviso"><div class="al-aviso-ic">🔒</div><h2>${esc(t)}</h2><p>${esc(x)}</p></section>`; $("nav").hidden = true; }

  function desenhar() {
    document.querySelectorAll("#nav [data-tela]").forEach((b) => b.classList.toggle("ativo", b.dataset.tela === tela));
    const el = $("conteudo");
    ({ treino: telaTreino, aulas: telaAulas, evolucao: telaEvolucao, pagamentos: telaPagamentos, perfil: telaPerfil }[tela] || telaTreino)(el);
    el.querySelectorAll("[data-largura]").forEach((x) => { x.style.width = x.dataset.largura + "%"; });
    el.querySelectorAll("[data-cor]").forEach((x) => { x.style.background = x.dataset.cor; });
  }

  // ---------------- treino ----------------
  function proximaDivisao(t) {
    const divs = t.divisoes || []; if (!divs.length) return null;
    const feitoHoje = (t.feitos || []).find((f) => f.data === hoje());
    if (feitoHoje) return feitoHoje.divisao;
    const ult = (t.feitos || [])[0]; if (!ult) return divs[0].letra;
    const i = divs.findIndex((d) => d.letra === ult.divisao);
    return divs[(i + 1) % divs.length].letra;
  }
  const chaveCheck = (t, L) => `${CHAVE}_ck_${t.id}_${L}_${hoje()}`;
  const lerChecks = (t, L) => { try { return new Set(JSON.parse(localStorage.getItem(chaveCheck(t, L)) || "[]")); } catch { return new Set(); } };
  const gravarChecks = (t, L, s) => { try { localStorage.setItem(chaveCheck(t, L), JSON.stringify([ ...s ])); } catch { /* */ } };

  function telaTreino(el) {
    const ts = D.treinos || [];
    const semLgpd = !D.aluno.lgpd ? `<button type="button" class="al-faixa" data-ir="perfil"><span>📝</span><div><strong>Seus dados de saúde</strong><small>Leia e dê ciência para acompanhar sua evolução no app.</small></div><b>›</b></button>` : "";
    const freq = D.frequencia || {};
    const resumo = `<section class="al-numeros"><div><strong>${freq.mes ?? 0}</strong><span>treinos e aulas no mês</span></div><div><strong>${freq.trinta ?? 0}</strong><span>nos últimos 30 dias</span></div>
      <div><strong>${proximaAula() || "—"}</strong><span>próxima aula</span></div></section>`;
    if (!ts.length) { el.innerHTML = `${semLgpd}${resumo}<section class="al-cartao al-vazio"><div class="al-aviso-ic">🏋️</div><h2>Seu treino ainda não foi montado</h2><p>${D.aluno.professor ? `O(a) ${esc(D.aluno.professor)} vai montar a sua ficha.` : "Fale com um professor para montar a sua ficha."}</p></section>`; return; }
    const t = ts[0];
    const L = letraEscolhida[t.id] || proximaDivisao(t);
    const d = (t.divisoes || []).find((x) => x.letra === L) || t.divisoes[0];
    const feito = (t.feitos || []).some((f) => f.data === hoje() && f.divisao === d.letra);
    const ck = lerChecks(t, d.letra);
    const total = (d.itens || []).length; const marcados = (d.itens || []).filter((_, i) => ck.has(i)).length;
    const venc = t.validade ? diasAte(t.validade) : null;
    el.innerHTML = `${semLgpd}${resumo}
      <section class="al-treino-hero"><div><span class="al-eyebrow">${feito ? "Treino de hoje concluído ✓" : "Treino de hoje"}</span><h2>Treino ${esc(d.letra)}${d.nome ? ` · ${esc(d.nome)}` : ""}</h2>
        <small>${esc(t.nome)}${t.professor ? ` · ${esc(t.professor)}` : ""}${venc != null && venc < 0 ? " · ficha vencida: peça a próxima ao professor" : ""}</small></div>
        <div class="al-anel" data-pct="${total ? Math.round(marcados / total * 100) : 0}"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9" class="fundo"/><circle cx="18" cy="18" r="15.9" class="valor" stroke-dasharray="${total ? Math.round(marcados / total * 100) : 0} 100"/></svg><b>${marcados}/${total}</b></div></section>
      ${(t.divisoes || []).length > 1 ? `<div class="al-letras">${t.divisoes.map((x) => `<button type="button" data-letra="${esc(x.letra)}" class="${x.letra === d.letra ? "ativo" : ""}">${esc(x.letra)}${(t.feitos || []).some((f) => f.data === hoje() && f.divisao === x.letra) ? " ✓" : ""}</button>`).join("")}</div>` : ""}
      <ol class="al-exs">${(d.itens || []).map((it, i) => `<li class="${ck.has(i) ? "feito" : ""}"><button type="button" class="al-check" data-ck="${i}" aria-label="Marcar ${esc(it.nome)}">${ck.has(i) ? "✓" : i + 1}</button>
          <div class="al-ex-txt"><strong>${esc(it.nome)}</strong><span>${esc([ it.series && it.reps ? `${it.series} × ${it.reps}` : it.series ? `${it.series} séries` : it.reps, it.carga, it.descanso ? `${it.descanso}s de descanso` : "" ].filter(Boolean).join(" · "))}</span>${it.obs ? `<small>💡 ${esc(it.obs)}</small>` : ""}</div></li>`).join("")}</ol>
      ${t.observacoes ? `<p class="al-dica">💬 ${esc(t.observacoes)}</p>` : ""}
      <div class="al-acoes-fixas">${feito ? `<button type="button" class="al-bt secundario" data-a="desfazer">Desfazer “treino feito”</button>` : `<button type="button" class="al-bt" data-a="feito">✓ Concluir treino ${esc(d.letra)}</button>`}</div>
      <section class="al-cartao"><h3>Últimos treinos</h3>${(t.feitos || []).length ? `<div class="al-chips">${t.feitos.slice(0, 12).map((f) => `<span class="al-chip">${esc(f.divisao)} · ${esc(dataBR(f.data).slice(0, 5))}</span>`).join("")}</div>` : `<p class="al-sub">Nenhum ainda. Bora começar! 💪</p>`}</section>`;
    el.onclick = async (e) => {
      const ir = e.target.closest("[data-ir]"); if (ir) { tela = ir.dataset.ir; return desenhar(); }
      const lt = e.target.closest("[data-letra]"); if (lt) { letraEscolhida[t.id] = lt.dataset.letra; return desenhar(); }
      const c = e.target.closest("[data-ck]"); if (c) { const i = Number(c.dataset.ck); ck.has(i) ? ck.delete(i) : ck.add(i); gravarChecks(t, d.letra, ck); return desenhar(); }
      const a = e.target.closest("[data-a]")?.dataset.a; if (!a || ocupado) return;
      ocupado = true;
      const r = await acao("treino_feito", { treino_id: t.id, divisao: d.letra, desfazer: a === "desfazer" });
      ocupado = false;
      if (r) { toast(a === "feito" ? "Treino concluído! Mandou bem 💪" : "Pronto, desfeito."); await carregar(true); }
    };
  }
  function proximaAula() {
    const agora = new Date();
    const prox = (D.aulas || []).filter((x) => [ "reservado", "espera" ].includes(x.minha) && new Date(`${x.data}T${x.hora}:00`) > agora)[0];
    return prox ? `${DIAS[dow(prox.data)].slice(0, 3)} ${prox.hora}` : "";
  }

  // ---------------- aulas ----------------
  function telaAulas(el) {
    const aulas = D.aulas || []; const ini = D.semana?.inicio || hoje();
    const dias = {}; for (const a of aulas) (dias[a.data] = dias[a.data] || []).push(a);
    const podeReservar = D.funcoes?.reserva && D.aluno.situacao === "ativo";
    const agora = new Date();
    el.innerHTML = `<div class="al-semana-nav"><button type="button" data-sem="-7" ${ini <= hoje() ? "disabled" : ""} aria-label="Semana anterior">‹</button>
        <strong>${esc(dataBR(ini).slice(0, 5))} a ${esc(dataBR(somar(ini, 6)).slice(0, 5))}</strong><button type="button" data-sem="7" ${ini >= somar(hoje(), 7) ? "disabled" : ""} aria-label="Próxima semana">›</button></div>
      ${D.plano?.aulas_semana ? `<p class="al-sub al-centro">Seu plano: até ${D.plano.aulas_semana} aulas por semana.</p>` : ""}
      ${!podeReservar ? `<p class="al-sub al-centro">${D.funcoes?.reserva ? "Reservas só com a matrícula ativa." : "As reservas são feitas na recepção."}</p>` : ""}
      ${Object.keys(dias).length ? Object.keys(dias).sort().map((dia) => `<section class="al-dia"><h3>${dia === hoje() ? "Hoje" : dia === somar(hoje(), 1) ? "Amanhã" : DIAS[dow(dia)]} <small>${esc(dataBR(dia).slice(0, 5))}</small></h3>
        ${dias[dia].map((a) => { const cheia = a.ocupadas >= a.vagas; const passou = new Date(`${a.data}T${a.hora}:00`) < agora;
          const pct = Math.min(100, Math.round(a.ocupadas / a.vagas * 100));
          return `<article class="al-aula ${a.minha === "reservado" || a.minha === "presente" ? "minha" : ""}"><span class="al-aula-cor" data-cor="${esc(a.cor || "#999")}"></span>
            <div class="al-aula-hora"><b>${esc(a.hora)}</b><small>${a.duracao} min</small></div>
            <div class="al-aula-txt"><strong>${esc(a.nome)}</strong><span>${esc([ a.professor, a.sala ].filter(Boolean).join(" · "))}</span>
              <div class="al-ocup ${cheia ? "cheia" : ""}"><i data-largura="${pct}"></i></div><small>${cheia ? "Turma cheia" : `${a.vagas - a.ocupadas} vaga${a.vagas - a.ocupadas === 1 ? "" : "s"}`}${a.espera ? ` · ${a.espera} na espera` : ""}</small></div>
            <div class="al-aula-acao">${a.minha === "presente" ? `<span class="al-selo verde">Presente</span>` : a.minha === "faltou" ? `<span class="al-selo vermelho">Faltou</span>`
              : passou ? "" : !podeReservar ? (a.minha === "reservado" ? `<span class="al-selo verde">Reservado</span>` : "")
              : a.minha === "reservado" ? `<span class="al-selo verde">Reservado</span><button type="button" class="al-link" data-cancelar="${a.turma_id}" data-dia="${a.data}">cancelar</button>`
              : a.minha === "espera" ? `<span class="al-selo roxo">Na espera</span><button type="button" class="al-link" data-cancelar="${a.turma_id}" data-dia="${a.data}">sair da fila</button>`
              : `<button type="button" class="al-bt pequeno ${cheia ? "secundario" : ""}" data-reservar="${a.turma_id}" data-dia="${a.data}">${cheia ? "Entrar na espera" : "Reservar"}</button>`}</div>
          </article>`; }).join("")}</section>`).join("") : `<section class="al-cartao al-vazio"><p>Nenhuma aula nesta semana.</p></section>`}`;
    el.onclick = async (e) => {
      const s = e.target.closest("[data-sem]"); if (s && !s.disabled) { semana = somar(ini, Number(s.dataset.sem)); if (semana < hoje()) semana = null; return carregar(true); }
      const b = e.target.closest("[data-reservar],[data-cancelar]"); if (!b || ocupado) return;
      const cancelar = !!b.dataset.cancelar;
      if (cancelar && !confirm("Cancelar esta reserva?")) return;
      ocupado = true; b.disabled = true;
      const r = await acao(cancelar ? "cancelar" : "reservar", { turma_id: b.dataset.reservar || b.dataset.cancelar, data: b.dataset.dia });
      ocupado = false;
      if (r) { toast(cancelar ? "Reserva cancelada." : r.situacao === "espera" ? "Você entrou na lista de espera. Avisamos a recepção se abrir vaga." : "Aula reservada! ✓"); await carregar(true); }
      else b.disabled = false;
    };
  }

  // ---------------- evolução ----------------
  function grafico(pontos, meta, suf) {
    const ps = pontos.filter((p) => p.y != null);
    if (!ps.length) return `<p class="al-sub">Sem dados ainda.</p>`;
    const w = 320, h = 140, L = 30, R = 10, T = 14, B = 20;
    const xs = ps.map((p) => new Date(p.x + "T12:00:00").getTime());
    let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x0 === x1) { x0 -= 864e5 * 15; x1 += 864e5 * 15; }
    const ys = ps.map((p) => Number(p.y)).concat(meta != null ? [ Number(meta) ] : []);
    let y0 = Math.min(...ys), y1 = Math.max(...ys); const f = Math.max((y1 - y0) * 0.15, 0.5); y0 -= f; y1 += f;
    const X = (t) => L + (t - x0) / (x1 - x0) * (w - L - R), Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (h - T - B);
    const pts = ps.map((p, i) => [ X(xs[i]), Y(Number(p.y)) ]);
    const linha = pts.map(([ x, y ], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    return `<svg class="al-graf" viewBox="0 0 ${w} ${h}">
      ${[ y0 + f, (y0 + y1) / 2, y1 - f ].map((v) => `<line class="eixo" x1="${L}" x2="${w - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text x="${L - 4}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${num(v)}</text>`).join("")}
      ${meta != null ? `<line class="meta" x1="${L}" x2="${w - R}" y1="${Y(meta).toFixed(1)}" y2="${Y(meta).toFixed(1)}"/><text class="meta-txt" x="${w - R}" y="${(Y(meta) - 4).toFixed(1)}" text-anchor="end">meta ${num(meta)}${suf}</text>` : ""}
      ${pts.length > 1 ? `<path class="area" d="${linha} L${pts[pts.length - 1][0].toFixed(1)},${h - B} L${pts[0][0].toFixed(1)},${h - B} Z"/><path class="linha" d="${linha}"/>` : ""}
      ${pts.map(([ x, y ], i) => `<circle class="ponto ${ps[i].aluno ? "aluno" : ""}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5"/>`).join("")}
      <text x="${L}" y="${h - 4}">${dataBR(ps[0].x).slice(0, 5)}</text><text x="${w - R}" y="${h - 4}" text-anchor="end">${dataBR(ps[ps.length - 1].x).slice(0, 5)}</text></svg>`;
  }
  // bioimpedância (leituras da balança que o professor lançou)
  const BIO = [ [ "musculo_kg", "Massa muscular", "kg", 1, "mais" ], [ "massa_gorda_kg", "Massa de gordura", "kg", 1, "menos" ], [ "visceral", "Gordura visceral", "nível", 0, "menos" ],
    [ "agua_pct", "Água corporal", "%", 1, "mais" ], [ "tmb_kcal", "Metabolismo basal", "kcal", 0, "mais" ], [ "idade_metabolica", "Idade metabólica", "anos", 0, "menos" ] ];
  const SEG = [ [ "bd", "Braço D" ], [ "tr", "Tronco" ], [ "be", "Braço E" ], [ "pd", "Perna D" ], [ "pe", "Perna E" ] ];
  function bioHtml(av) {
    const bs = av.filter((x) => x.bio && Object.keys(x.bio).length); if (!bs.length) return "";
    const p = bs[0], u = bs[bs.length - 1];
    const cards = BIO.filter(([ k ]) => u.bio[k] != null).map(([ k, t, un, c, dir ]) => { const d = bs.length > 1 && p.bio[k] != null ? u.bio[k] - p.bio[k] : null;
      const cls = !d ? "" : (dir === "mais" ? d > 0 : d < 0) ? "bom" : "ruim";
      return `<div><strong>${num(u.bio[k], c)}<small>${esc(un)}</small></strong><span>${esc(t)}</span>${d ? `<em class="${cls}">${d > 0 ? "▲" : "▼"} ${num(Math.abs(d), c)}</em>` : ""}</div>`; }).join("");
    const seg = SEG.filter(([ s ]) => u.bio["seg_musc_" + s] != null);
    return `<section class="al-cartao al-bio"><h3>⚡ Bioimpedância <span class="al-espaco"></span><small class="al-sub">${dataBR(u.data)}</small></h3>
      <div class="al-bio-grade">${cards}</div>
      ${bs.length > 1 ? `<p class="al-sub">Massa muscular (kg)</p>${grafico(bs.map((x) => ({ x: x.data, y: x.bio.musculo_kg })), null, " kg")}` : ""}
      ${seg.length ? `<p class="al-sub">Músculo por região</p><div class="al-seg">${seg.map(([ s, t ]) => `${s === "pe" ? "<div class=\"al-seg-vazio\">🧍</div>" : ""}<div><b>${esc(t)}</b><span>${num(u.bio["seg_musc_" + s], 2)} kg</span></div>`).join("")}</div>` : ""}
      <p class="al-sub">Compare sempre na mesma balança, no mesmo horário e em jejum.</p></section>`;
  }
  function telaEvolucao(el) {
    if (!D.aluno.lgpd) {
      el.innerHTML = `<section class="al-cartao al-vazio"><div class="al-aviso-ic">📝</div><h2>Antes, um combinado sobre os seus dados</h2>
        <p>Peso, medidas, avaliações e fotos são dados de saúde. Para guardá-los e mostrar a sua evolução, precisamos da sua ciência.</p>
        <button type="button" class="al-bt" data-ir="perfil">Ler e dar ciência</button></section>`;
      el.onclick = (e) => { if (e.target.closest("[data-ir]")) { tela = "perfil"; desenhar(); } };
      return;
    }
    const av = D.avaliacoes || []; const comp = av.filter((x) => !x.informado_pelo_aluno && x.gordura_pct != null);
    const ini = av[0], fim = av[av.length - 1]; const m = D.metas || {};
    const delta = (a, b, menosBom = true) => { if (a == null || b == null || a === b) return ""; const d = b - a; const bom = menosBom ? d < 0 : d > 0;
      return `<em class="${bom ? "bom" : "ruim"}">${d > 0 ? "▲" : "▼"} ${num(Math.abs(d))}</em>`; };
    const ganho = D.aluno.objetivo === "hipertrofia";
    const metaPct = (atual, inicial, meta) => { if (meta == null || atual == null || inicial == null) return null; const t = Math.abs(meta - inicial); if (!t) return 100;
      const feito = Math.sign(meta - inicial) === Math.sign(atual - inicial) ? Math.abs(atual - inicial) : 0; return Math.max(0, Math.min(100, Math.round(feito / t * 100))); };
    const pPeso = metaPct(fim?.peso, ini?.peso, m.peso);
    const fotos = D.fotos || [];
    el.innerHTML = `
      ${av.length ? `<section class="al-numeros">
        <div><strong>${num(fim.peso)}<small>kg</small></strong><span>peso ${delta(ini.peso, fim.peso, !ganho)}</span></div>
        ${comp.length ? `<div><strong>${num(comp[comp.length - 1].gordura_pct)}<small>%</small></strong><span>gordura ${delta(comp[0].gordura_pct, comp[comp.length - 1].gordura_pct)}</span></div>` : ""}
        <div><strong>${av.length}</strong><span>registros</span></div></section>` : ""}
      ${pPeso != null ? `<section class="al-cartao"><h3>🎯 Sua meta</h3><p class="al-sub">${esc(m.texto || `Chegar a ${num(m.peso)} kg`)}</p><div class="al-meta"><i data-largura="${pPeso}"></i></div><small class="al-sub">${pPeso}% do caminho</small></section>` : ""}
      <section class="al-cartao"><h3>Peso (kg) <span class="al-espaco"></span>${D.funcoes?.peso ? `<button type="button" class="al-bt pequeno" data-a="peso">+ Informar peso</button>` : ""}</h3>
        ${grafico(av.map((x) => ({ x: x.data, y: x.peso, aluno: x.informado_pelo_aluno })), m.peso, " kg")}
        <p class="al-sub al-legenda"><i class="pt"></i> avaliação com o professor <i class="pt aluno"></i> informado por você</p></section>
      ${bioHtml(av)}
      ${comp.length ? `<section class="al-cartao"><h3>Gordura corporal (%)</h3>${grafico(comp.map((x) => ({ x: x.data, y: x.gordura_pct })), m.gordura, "%")}</section>` : ""}
      ${D.funcoes?.fotos ? `<section class="al-cartao"><h3>📸 Fotos de evolução <span class="al-espaco"></span>${D.aluno.fotos_aceitas ? `<label class="al-bt pequeno">+ Foto<input type="file" accept="image/*" id="arqFoto" hidden></label>` : ""}</h3>
        ${!D.aluno.fotos_aceitas ? `<p class="al-sub">Quer mandar fotos para o seu professor acompanhar a evolução? É opcional. Só a gerência e o seu professor veem.</p><button type="button" class="al-bt secundario" data-ir="perfil">Autorizar fotos no Perfil</button>`
          : fotos.length ? `<div class="al-fotos">${fotos.map((f) => `<figure><img src="${esc(f.imagem)}" alt="" data-ver="${esc(f.id)}"><figcaption>${esc(dataBR(f.data).slice(0, 5))}${f.posicao ? " · " + esc(f.posicao) : ""}${f.enviado_por === "aluno" ? (f.vista ? " · 👀 visto" : " · enviada") : ""}</figcaption>
              ${f.comentario ? `<p class="al-coment">💬 ${esc(f.comentario)}</p>` : ""}</figure>`).join("")}</div>`
          : `<p class="al-sub">Nenhuma foto ainda. Tire de frente e de lado, com a mesma luz, para comparar depois.</p>`}</section>` : ""}`;
    el.onclick = async (e) => {
      if (e.target.closest("[data-ir]")) { tela = "perfil"; return desenhar(); }
      const ver = e.target.closest("[data-ver]"); if (ver) return verFoto(fotos.find((f) => f.id === ver.dataset.ver));
      if (e.target.closest('[data-a="peso"]')) return informarPeso();
    };
    const arq = $("arqFoto"); if (arq) arq.onchange = () => { const f = arq.files[0]; arq.value = ""; if (f) enviarFoto(f); };
  }
  function folha(html, aoAbrir) {
    const d = document.createElement("dialog"); d.className = "al-folha"; d.innerHTML = `<div class="al-folha-corpo">${html}</div>`;
    document.body.appendChild(d); d.addEventListener("close", () => d.remove());
    d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-fechar]")) d.close(); });
    d.showModal(); if (aoAbrir) aoAbrir(d); return d;
  }
  function informarPeso() {
    const d = folha(`<h3>Informar meu peso</h3><p class="al-sub">Pese-se de preferência pela manhã, em jejum. Vai para o gráfico marcado como “informado por você”.</p>
      <label class="al-campo">Peso de hoje (kg)<input type="text" inputmode="decimal" id="pesoIn" placeholder="Ex.: 72,4"></label>
      <div class="al-folha-acoes"><button type="button" class="al-bt secundario" data-fechar>Cancelar</button><button type="button" class="al-bt" id="pesoOk">Salvar</button></div>`);
    d.querySelector("#pesoIn").focus();
    d.querySelector("#pesoOk").onclick = async () => {
      const v = d.querySelector("#pesoIn").value.trim();
      if (!/^\d{1,3}([.,]\d{1,2})?$/.test(v)) return toast("Digite só o número, ex.: 72,4");
      const r = await acao("peso", { peso: v }); if (r) { d.close(); toast("Peso registrado ✓"); await carregar(true); }
    };
  }
  function reduzir(arq, lado) {
    return new Promise((ok, erro) => {
      const img = new Image(); const url = URL.createObjectURL(arq);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, lado / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
        const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(img, 0, 0, w, h);
        let q = 0.82, s = c.toDataURL("image/jpeg", q);
        while (s.length > 580000 && q > 0.4) { q -= 0.08; s = c.toDataURL("image/jpeg", q); }
        s.length > 580000 ? erro(new Error("GRANDE")) : ok(s);
      };
      img.onerror = () => { URL.revokeObjectURL(url); erro(new Error("IMG")); };
      img.src = url;
    });
  }
  async function enviarFoto(arq) {
    let imagem; try { imagem = await reduzir(arq, 1000); } catch { return toast("Não foi possível ler esta foto. Tente outra."); }
    const d = folha(`<h3>Enviar foto ao professor</h3><img class="al-previa" src="${esc(imagem)}" alt="">
      <div class="al-posicoes">${[ [ "frente", "De frente" ], [ "lado", "De lado" ], [ "costas", "De costas" ], [ "outra", "Outra" ] ].map(([ k, t ], i) => `<label><input type="radio" name="pos" value="${k}" ${i === 0 ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>
      <label class="al-campo">Recado (opcional)<input type="text" id="legIn" maxlength="200" placeholder="Ex.: 2 meses de treino!"></label>
      <p class="al-sub">🔒 Só a gerência e o seu professor veem. Você pode apagar quando quiser.</p>
      <div class="al-folha-acoes"><button type="button" class="al-bt secundario" data-fechar>Cancelar</button><button type="button" class="al-bt" id="fotoOk">Enviar</button></div>`);
    d.querySelector("#fotoOk").onclick = async (e) => {
      e.target.disabled = true;
      const r = await acao("foto", { imagem, posicao: d.querySelector('[name="pos"]:checked').value, legenda: d.querySelector("#legIn").value });
      if (r) { d.close(); toast("Foto enviada ao seu professor ✓"); await carregar(true); } else e.target.disabled = false;
    };
  }
  function verFoto(f) {
    if (!f) return;
    const d = folha(`<img class="al-foto-grande" src="${esc(f.imagem)}" alt=""><p><strong>${esc(dataBR(f.data))}</strong>${f.posicao ? " · " + esc(f.posicao) : ""}${f.legenda ? `<br>“${esc(f.legenda)}”` : ""}</p>
      ${f.comentario ? `<p class="al-coment">💬 ${esc(f.comentario)}</p>` : ""}
      <div class="al-folha-acoes">${f.enviado_por === "aluno" ? `<button type="button" class="al-bt perigo" id="apagaFoto">Apagar</button>` : ""}<button type="button" class="al-bt" data-fechar>Fechar</button></div>`);
    const ap = d.querySelector("#apagaFoto");
    if (ap) ap.onclick = async () => { if (!confirm("Apagar esta foto?")) return; const r = await acao("apagar_foto", { id: f.id }); if (r) { d.close(); toast("Foto apagada."); await carregar(true); } };
  }

  // ---------------- pagamentos ----------------
  function telaPagamentos(el) {
    const ms = D.mensalidades || [];
    const abertas = ms.filter((r) => r.situacao === "aberto").sort((a, b) => String(a.vencimento).localeCompare(String(b.vencimento)));
    const prox = abertas[0]; const atrasadas = abertas.filter((r) => r.vencimento < hoje());
    el.innerHTML = `
      ${prox ? `<section class="al-pag-hero ${atrasadas.length ? "atraso" : ""}"><span class="al-eyebrow">${atrasadas.length ? "Em atraso" : "Próxima mensalidade"}</span>
        <strong>${moeda(atrasadas.length ? atrasadas.reduce((s, r) => s + Number(r.valor), 0) : prox.valor)}</strong>
        <small>${atrasadas.length ? `${atrasadas.length} mensalidade${atrasadas.length > 1 ? "s" : ""} vencida${atrasadas.length > 1 ? "s" : ""} · fale com a recepção` : `vence em ${dataBR(prox.vencimento)}${diasAte(prox.vencimento) <= 5 ? ` (${diasAte(prox.vencimento) === 0 ? "hoje" : `em ${diasAte(prox.vencimento)} dia${diasAte(prox.vencimento) === 1 ? "" : "s"}`})` : ""}`}</small></section>`
        : `<section class="al-pag-hero ok"><span class="al-eyebrow">Tudo em dia</span><strong>✓</strong><small>Nenhuma mensalidade em aberto.</small></section>`}
      ${D.plano ? `<p class="al-sub al-centro">Plano ${esc(D.plano.nome)} · ${moeda(D.plano.valor)}${D.plano.meses > 1 ? ` a cada ${D.plano.meses} meses` : " por mês"}</p>` : ""}
      <section class="al-cartao"><h3>Histórico</h3>${ms.length ? `<ul class="al-lista">${ms.map((r) => { const venc = r.situacao === "aberto" && r.vencimento < hoje();
        return `<li><div><strong>${esc(r.descricao)}</strong><small>${r.situacao === "recebido" ? `pago em ${esc(dataBR(r.recebido_em))}${r.forma ? " · " + esc(FORMAS[r.forma] || r.forma) : ""}` : `vence ${esc(dataBR(r.vencimento))}`}</small></div>
          <div class="al-lista-dir"><b>${moeda(r.situacao === "recebido" ? (r.valor_recebido ?? r.valor) : r.valor)}</b>
          ${r.situacao === "recebido" ? `<button type="button" class="al-link" data-recibo="${esc(r.id)}">🧾 recibo</button>` : `<span class="al-selo ${venc ? "vermelho" : "azul"}">${venc ? "atrasada" : "a vencer"}</span>`}</div></li>`; }).join("")}</ul>` : `<p class="al-sub">Nada por aqui ainda.</p>`}</section>`;
    el.onclick = (e) => { const b = e.target.closest("[data-recibo]"); if (b) recibo(ms.find((r) => r.id === b.dataset.recibo)); };
  }
  function extenso(v) { // valor por extenso (reais), para o recibo
    const u = [ "", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove" ];
    const dz = [ "", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa" ];
    const ct = [ "", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos" ];
    const ate999 = (n) => { if (n === 100) return "cem"; const c = Math.floor(n / 100), r = n % 100; const p = [];
      if (c) p.push(ct[c]); if (r) p.push(r < 20 ? u[r] : dz[Math.floor(r / 10)] + (r % 10 ? " e " + u[r % 10] : "")); return p.join(" e "); };
    const reais = Math.floor(v), cent = Math.round((v - reais) * 100);
    const mil = Math.floor(reais / 1000), resto = reais % 1000; const p = [];
    if (mil) p.push(mil === 1 ? "mil" : ate999(mil) + " mil"); if (resto) p.push(ate999(resto));
    let t = p.join(resto && (resto < 100 || resto % 100 === 0) ? " e " : " ");
    t = reais ? `${t} ${reais === 1 ? "real" : "reais"}` : "";
    if (cent) t += `${t ? " e " : ""}${ate999(cent)} centavo${cent === 1 ? "" : "s"}`;
    return t || "zero real";
  }
  function recibo(r) {
    if (!r) return;
    const e = D.escritorio || {}; const v = Number(r.valor_recebido ?? r.valor);
    const html = `<div class="al-recibo"><div class="al-recibo-cab">${e.logo ? `<img src="${esc(e.logo)}" alt="">` : ""}<div><strong>${esc(e.nome || "Academia")}</strong><small>${esc([ e.cidade, e.uf ].filter(Boolean).join(" / "))}</small></div></div>
      <h2>RECIBO</h2><p class="al-recibo-valor">${moeda(v)}</p>
      <p>Recebemos de <b>${esc(D.aluno.nome)}</b> a quantia de <b>${esc(extenso(v))}</b>, referente a <b>${esc(r.descricao)}</b>${r.forma ? `, pago por ${esc(FORMAS[r.forma] || r.forma)}` : ""}.</p>
      <p>${esc(e.cidade || "")}${e.cidade ? ", " : ""}${esc(dataBR(r.recebido_em))}.</p>
      <div class="al-recibo-ass">${esc(e.nome || "Academia")}</div></div>`;
    const d = folha(`${html}<div class="al-folha-acoes"><button type="button" class="al-bt secundario" data-fechar>Fechar</button><button type="button" class="al-bt" id="impRecibo">🖨️ Imprimir / salvar PDF</button></div>`);
    d.querySelector("#impRecibo").onclick = () => { $("areaRecibo").innerHTML = html; document.body.classList.add("imprimindo"); d.close(); setTimeout(() => { window.print(); document.body.classList.remove("imprimindo"); }, 60); };
  }

  // ---------------- perfil + LGPD ----------------
  const termo = () => `<div class="al-termo"><p>A <b>${esc(D.escritorio?.nome || "academia")}</b> guarda dados de saúde seus (anamnese, restrições, peso, medidas, avaliações físicas e, se você quiser, fotos de evolução) <b>somente para planejar e acompanhar seus treinos com segurança</b>.</p>
    <ul><li><b>Quem vê:</b> a gerência e o seu professor/personal. A recepção não vê.</li>
      <li>A empresa do sistema (SKL Soluções Digitais) só acessa para suporte técnico e segurança, com sigilo.</li>
      <li>Seus dados não são vendidos nem usados para propaganda.</li>
      <li><b>Fotos são opcionais.</b> Você pode apagar as que enviou a qualquer momento.</li>
      <li>Você pode pedir para ver, corrigir ou apagar seus dados, e retirar esta ciência quando quiser.</li>
      <li>O acompanhamento físico não substitui o médico.</li></ul><small>Lei Geral de Proteção de Dados (Lei 13.709/2018), art. 11.</small></div>`;
  function telaPerfil(el) {
    const a = D.aluno;
    el.innerHTML = `<section class="al-perfil"><div class="al-avatar">${esc(String(a.nome || "?").split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase())}</div>
        <h2>${esc(a.nome)}</h2><small>${esc([ D.plano?.nome, a.objetivo ? OBJ[a.objetivo] : "", a.inicio ? `aluno desde ${dataBR(a.inicio)}` : "" ].filter(Boolean).join(" · "))}</small>
        ${a.professor ? `<p class="al-sub">Seu professor: <b>${esc(a.professor)}</b></p>` : ""}</section>
      <section class="al-cartao"><h3>🔒 Seus dados de saúde (LGPD)</h3>
        ${a.lgpd ? `<p class="al-ok">✅ Ciência registrada em ${esc(dataBR(a.lgpd_em))}</p>
          <label class="al-chave"><input type="checkbox" id="chFotos" ${a.fotos_aceitas ? "checked" : ""}><span></span>Autorizo enviar fotos de evolução ao meu professor</label>
          <details><summary>Ler o termo de novo</summary>${termo()}</details>
          <button type="button" class="al-link perigo" id="retirar">Retirar minha ciência</button>`
        : `${termo()}<label class="al-check"><input type="checkbox" id="ckCiente"> Li e estou ciente de como meus dados de saúde serão usados.</label>
          ${D.funcoes?.fotos ? `<label class="al-check"><input type="checkbox" id="ckFotos"> Quero poder enviar fotos de evolução ao meu professor (opcional).</label>` : ""}
          <button type="button" class="al-bt" id="darCiencia">Dar ciência</button>`}</section>
      <section class="al-cartao"><h3>📱 Este app</h3><p class="al-sub">Seu link é pessoal: não compartilhe. Se perder o celular, peça na recepção um link novo (o antigo para de funcionar).</p>
        <button type="button" class="al-bt secundario" id="instalar2">Como instalar na tela do celular</button></section>
      ${D.escritorio?.telefone ? `<a class="al-bt secundario al-bloco" href="https://wa.me/55${esc(String(D.escritorio.telefone).replace(/\D/g, "").replace(/^55/, ""))}" target="_blank" rel="noopener">💬 Falar com a academia</a>` : ""}`;
    const dar = $("darCiencia");
    if (dar) dar.onclick = async () => {
      if (!$("ckCiente").checked) return toast("Marque que leu e está ciente.");
      const r = await acao("lgpd", { ciente: true, fotos: !!$("ckFotos")?.checked });
      if (r) { toast("Obrigado! Ciência registrada ✓"); await carregar(true); }
    };
    const chf = $("chFotos");
    if (chf) chf.onchange = async () => {
      let apagar = false;
      if (!chf.checked) apagar = confirm("Também quer apagar as fotos que você já enviou? (OK = apagar, Cancelar = manter)");
      const r = await acao("lgpd", { ciente: true, fotos: chf.checked, apagar_fotos: apagar });
      if (r) { toast(chf.checked ? "Fotos autorizadas ✓" : "Autorização de fotos retirada."); await carregar(true); } else chf.checked = !chf.checked;
    };
    const ret = $("retirar");
    if (ret) ret.onclick = async () => {
      if (!confirm("Retirar a ciência? As fotos que você enviou serão apagadas e a academia não poderá registrar novos dados de saúde seus. Para apagar avaliações antigas, peça na recepção.")) return;
      const r = await acao("lgpd", { ciente: false, fotos: false }); if (r) { toast("Ciência retirada."); await carregar(true); }
    };
    $("instalar2").onclick = instrucoes;
  }

  // ---------------- instalar ----------------
  let promptInstalar = null;
  const instalado = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); promptInstalar = e; if (!instalado()) $("btInstalar").hidden = false; });
  function instrucoes() {
    if (promptInstalar) { promptInstalar.prompt(); promptInstalar.userChoice.finally(() => { promptInstalar = null; $("btInstalar").hidden = true; }); return; }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const embutido = /FBAN|FBAV|Instagram|WhatsApp|Line\//i.test(navigator.userAgent);
    folha(`<h3>Instalar o app</h3>${embutido ? `<p>Abra este link no ${ios ? "Safari" : "Chrome"} (menu ⋯ → “Abrir no navegador”) para instalar.</p>` : ios
      ? `<ol class="al-passos"><li>Toque em <b>Compartilhar</b> (quadrado com seta) na barra do Safari.</li><li>Escolha <b>Adicionar à Tela de Início</b>.</li><li>Toque em <b>Adicionar</b>.</li></ol>`
      : `<ol class="al-passos"><li>Toque nos <b>⋮</b> do Chrome.</li><li>Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li></ol>`}
      <div class="al-folha-acoes"><button type="button" class="al-bt" data-fechar>Entendi</button></div>`);
  }
  $("btInstalar").onclick = instrucoes;
  // manifesto só fora do iPhone (lá o Safari guarda o endereço da página, com o link)
  if (!/iphone|ipad|ipod/i.test(navigator.userAgent)) { const l = document.createElement("link"); l.rel = "manifest"; l.href = "aluno.webmanifest"; document.head.appendChild(l); }

  // ---------------- início ----------------
  $("nav").onclick = (e) => { const b = e.target.closest("[data-tela]"); if (!b) return; tela = b.dataset.tela; desenhar(); window.scrollTo(0, 0); };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && D) carregar(true); });
  if (!TK) aviso("Link incompleto", "Abra pelo link que a academia mandou para você no WhatsApp.");
  else carregar(false);
})();
