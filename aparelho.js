// Página pública do QR-Code colado no aparelho: aparelho.html?c=<código de 16 letras/números>.
// Sem login e sem dado de aluno: só o nome do aparelho, a foto e as dicas que a academia cadastrou
// (músculos, regulagem, passo a passo, erros comuns, segurança, respiração, sugestão de séries e vídeo).
// Lê pela função proc_acad_aparelho_publico; código trocado ou função desligada = aviso.
(() => {
  "use strict";
  const CFG = window.SKL_PROC_CONFIG;
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CAT = { musculacao: "Musculação", cardio: "Cardio", aulas: "Aulas", funcional: "Funcional", outro: "Equipamento" };
  const SIT = { atencao: [ "⚠️", "Use com atenção: este aparelho está com um aviso da academia." ], manutencao: [ "🔧", "Em manutenção. Use outro aparelho por enquanto." ],
    parado: [ "⛔", "Aparelho parado. Não use: fale com a equipe." ] };
  const codigo = (new URLSearchParams(location.search).get("c") || new URLSearchParams(location.hash.slice(1)).get("c") || "").toLowerCase();

  const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [ (n >> 16) & 255, (n >> 8) & 255, n & 255 ]; };
  const rgbHex = (r) => "#" + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const misturar = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); return rgbHex(x.map((v, i) => v + (y[i] - v) * t)); };
  function marca(ac) {
    const m = ac?.marca || {};
    const c1 = /^#[0-9a-f]{6}$/i.test(m.cor_primaria || "") ? m.cor_primaria : "#1B1F3B";
    const c2 = /^#[0-9a-f]{6}$/i.test(m.cor_destaque || "") ? m.cor_destaque : "#FF6B2C";
    const r = document.documentElement.style;
    r.setProperty("--cor", c1); r.setProperty("--cor-escura", misturar(c1, "#000000", .3)); r.setProperty("--cor-clara", misturar(c1, "#ffffff", .9));
    r.setProperty("--destaque", c2); r.setProperty("--destaque-claro", misturar(c2, "#ffffff", .85));
    document.querySelector('meta[name="theme-color"]').setAttribute("content", c1);
    if (m.logo && /^(data:image\/|https:\/\/)/.test(m.logo)) $("logo").src = m.logo;
    $("nomeAcademia").textContent = m.nome || ac?.nome || "Academia";
  }
  function aviso(ic, t, x) { $("conteudo").innerHTML = `<section class="ap-cartao ap-aviso"><div class="ap-aviso-ic">${ic}</div><h1>${esc(t)}</h1><p>${esc(x)}</p></section>`; }
  const lista = (v) => (Array.isArray(v) ? v : String(v || "").split("\n")).map((x) => String(x).trim()).filter(Boolean);
  // só aceita vídeo do YouTube (mostra a capa e abre o vídeo no app/navegador)
  function youtubeId(url) {
    const m = String(url || "").match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/); return m ? m[1] : null;
  }

  async function iniciar() {
    if (!/^[0-9a-f]{16}$/.test(codigo)) return aviso("🔍", "QR-Code incompleto", "Aponte a câmera de novo para a etiqueta do aparelho.");
    let r;
    try {
      const resp = await fetch(`${CFG.supabase_url}/rest/v1/rpc/proc_acad_aparelho_publico`, { method: "POST", cache: "no-store",
        headers: { apikey: CFG.supabase_anon_key, Authorization: `Bearer ${CFG.supabase_anon_key}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_codigo: codigo }) });
      if (!resp.ok) throw new Error("REDE");
      r = await resp.json();
    } catch { return aviso("📶", "Sem conexão", "Confira a internet do celular e tente de novo."); }
    if (r?.erro === "DESLIGADO") return aviso("🔒", "Dicas indisponíveis", "A academia desligou as dicas pelo QR-Code. Peça ajuda ao professor.");
    if (r?.erro) return aviso("🔍", "Etiqueta antiga", "Este QR-Code não vale mais. Avise a recepção para trocar a etiqueta.");
    marca(r.academia);
    document.title = `${r.nome} · Como usar`;
    const d = r.dicas || {};
    const passos = lista(d.passos), ajustes = lista(d.ajustes), erros = lista(d.erros), seg = lista(d.seguranca);
    const sit = SIT[r.situacao]; const yt = youtubeId(d.video);
    const vazio = !passos.length && !ajustes.length && !erros.length && !seg.length && !d.musculos;
    $("conteudo").innerHTML = `
      <section class="ap-hero">${r.foto ? `<img src="${esc(r.foto)}" alt="">` : `<div class="ap-hero-ic">🏋️</div>`}
        <div><span class="ap-eyebrow">${esc(CAT[r.categoria] || "Equipamento")}${r.sala && r.sala !== CAT[r.categoria] ? " · " + esc(r.sala) : ""}</span><h1>${esc(r.nome)}</h1>
        ${r.marca || r.modelo ? `<p class="ap-sub">${esc([ r.marca, r.modelo ].filter(Boolean).join(" "))}</p>` : ""}</div></section>
      ${sit ? `<section class="ap-cartao ap-alerta ${esc(r.situacao)}"><span>${sit[0]}</span><p>${esc(sit[1])}</p></section>` : ""}
      ${d.musculos ? `<section class="ap-cartao"><h2>💪 Músculos trabalhados</h2><p class="ap-musc">${esc(d.musculos)}</p></section>` : ""}
      ${yt ? `<a class="ap-cartao ap-video" href="https://www.youtube.com/watch?v=${yt}" target="_blank" rel="noopener"><img src="https://i.ytimg.com/vi/${yt}/hqdefault.jpg" alt=""><span>▶ Ver o vídeo</span></a>` : ""}
      ${ajustes.length ? `<section class="ap-cartao"><h2>⚙️ Antes de começar: regule</h2><ul class="ap-check">${ajustes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
      ${passos.length ? `<section class="ap-cartao"><h2>▶️ Passo a passo</h2><ol class="ap-passos">${passos.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></section>` : ""}
      ${d.respiracao ? `<section class="ap-cartao ap-resp"><h2>🌬️ Respiração</h2><p>${esc(d.respiracao)}</p></section>` : ""}
      ${erros.length ? `<section class="ap-cartao"><h2>❌ Erros comuns</h2><ul class="ap-erros">${erros.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
      ${seg.length ? `<section class="ap-cartao ap-seg"><h2>🛡️ Segurança</h2><ul>${seg.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
      ${d.serie ? `<section class="ap-cartao ap-serie"><h2>📋 Sugestão para quem está começando</h2><p>${esc(d.serie)}</p><small>Seu treino é o que o professor montou para você: siga a sua ficha.</small></section>` : ""}
      ${vazio ? `<section class="ap-cartao ap-aviso"><div class="ap-aviso-ic">🙋</div><p>A academia ainda não cadastrou as dicas deste aparelho. Peça ao professor para mostrar como usar.</p></section>` : ""}`;
  }
  iniciar();
})();
