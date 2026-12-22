// SKL Gestão — ramo Impressão 3D: contas puras (custo, preço por canal, lucro) e leitura do arquivo do fatiador.
// Sem tela e sem banco: o mesmo arquivo roda nos testes (testes/i3d-motor.test.js).
(function (raiz) {
  "use strict";
  const n = (v, p = 0) => { const x = Number(v); return Number.isFinite(x) && v !== "" && v != null ? x : p; };
  const r2 = (v) => Math.round((n(v) + Number.EPSILON) * 100) / 100;

  // valores iniciais (a empresa muda tudo em Financeiro → Valores e preços)
  const PADRAO = {
    kwh: 1.00, kwh_origem: "", distribuidora: "",
    potencia_w: 120, impressora_valor: 5000, vida_util_h: 5000, manutencao_h: 0.30,
    custo_fixo_mes: 0, horas_mes: 300,
    mao_obra_h: 30, modelagem_h: 60, embalagem: 2.50,
    falha_pct: 5, perda_pct: 3, imposto_pct: 6, lucro_pct: 30,
    arredondar: "0.90", base_filamento: "maior",
    materiais: { PLA: 110, "PLA+": 120, PETG: 115, ABS: 100, ASA: 150, TPU: 160, Resina: 180 }, material_outro: 120,
    canais: [
      { id: "direto", nome: "Venda direta / WhatsApp", taxa_pct: 0, taxa_fixa: 0, lucro_pct: null, ativo: true },
      { id: "site", nome: "Site próprio", taxa_pct: 1, taxa_fixa: 0, lucro_pct: null, ativo: true },
      { id: "marketplace", nome: "Marketplace", taxa_pct: 20, taxa_fixa: 4, lucro_pct: null, ativo: true },
    ],
    atacado: [ { min: 10, desc_pct: 5 }, { min: 50, desc_pct: 10 } ],
    dolar: null, dolar_data: null, importacao_pct: 60,
  };
  function valores(d) {
    const v = { ...PADRAO, ...(d || {}) };
    v.materiais = { ...(d && d.materiais ? d.materiais : PADRAO.materiais) };
    v.canais = (d && Array.isArray(d.canais) && d.canais.length ? d.canais : PADRAO.canais).map((c) => ({ ...c }));
    v.atacado = (d && Array.isArray(d.atacado) ? d.atacado : PADRAO.atacado).map((c) => ({ ...c }));
    return v;
  }

  // R$/kg usado na conta: bobina escolhida × tabela de reposição (Financeiro)
  function precoKg(item, V, bobina) {
    const tab = n(V.materiais[item.material || (bobina && bobina.material)], n(V.material_outro));
    const bob = bobina && n(bobina.preco_pago) > 0 ? n(bobina.preco_pago) / n(bobina.peso_liquido_g, 1000) * 1000 : null;
    if (bob == null || V.base_filamento === "reposicao") return tab;
    return V.base_filamento === "bobina" ? bob : Math.max(bob, tab);
  }

  // custo de UMA peça. ctx: { bobina(id), impressora(id) }
  function custo(p, V, ctx = {}) {
    const imp = (p.impressora_id && ctx.impressora && ctx.impressora(p.impressora_id)) || {};
    const h = n(p.horas); let gramas = 0, fil = 0;
    for (const it of p.consumo || []) {
      const g = n(it.gramas); const b = it.filamento_id && ctx.bobina ? ctx.bobina(it.filamento_id) : null;
      gramas += g; fil += g / 1000 * precoKg(it, V, b);
    }
    fil *= 1 + n(V.perda_pct) / 100;
    const energia = h * n(imp.potencia_w, n(V.potencia_w)) / 1000 * n(V.kwh);
    const desgaste = h * (n(imp.valor_compra, n(V.impressora_valor)) / Math.max(1, n(imp.vida_util_h, n(V.vida_util_h, 1))) + n(imp.manutencao_h, n(V.manutencao_h)));
    const falha = (fil + energia + desgaste) * n(V.falha_pct) / 100;
    const mao = n(p.mao_obra_min) / 60 * n(V.mao_obra_h);
    const fixo = n(V.custo_fixo_mes) > 0 ? h * n(V.custo_fixo_mes) / Math.max(1, n(V.horas_mes, 1)) : 0;
    const embalagem = p.embalagem == null || p.embalagem === "" ? n(V.embalagem) : n(p.embalagem);
    const partes = { filamento: r2(fil), energia: r2(energia), desgaste: r2(desgaste), falha: r2(falha), mao_obra: r2(mao), fixo: r2(fixo), embalagem: r2(embalagem), extra: r2(p.custo_extra) };
    return { ...partes, gramas: Math.round(gramas * 10) / 10, total: r2(Object.values(partes).reduce((s, x) => s + x, 0)) };
  }

  function arredondar(v, modo) {
    const c = Math.round(v * 100);                                      // centavos inteiros
    if (modo === "0.10") return Math.ceil(c / 10) / 10;
    if (modo === "0.50") return Math.ceil(c / 50) / 2;
    if (modo === "1") return Math.ceil(c / 100);
    if (modo === "0.90") { const b = Math.floor(c / 100) * 100 + 90; return (b >= c ? b : b + 100) / 100; }
    return c / 100;
  }
  // taxa, imposto e lucro saem do PREÇO FINAL: por isso divide em vez de somar por cima do custo
  function preco(custoTotal, canal, V, p = {}) {
    const lucro = n(p.lucro_pct, n(canal.lucro_pct, n(V.lucro_pct)));
    const div = 1 - (n(canal.taxa_pct) + n(V.imposto_pct) + lucro) / 100;
    if (div < 0.05) return { erro: "As porcentagens somam quase 100%: não existe preço que feche a conta.", preco: 0 };
    const fixo = p.precos_fixos && n(p.precos_fixos[canal.id]) > 0 ? n(p.precos_fixos[canal.id]) : null;
    const calculado = arredondar((n(custoTotal) + n(canal.taxa_fixa)) / div, V.arredondar);
    const val = fixo ?? calculado;
    return { preco: val, calculado, fixo: fixo != null, ...resultado(val, custoTotal, canal, V) };
  }
  function resultado(precoFinal, custoTotal, canal, V) {
    const taxa = r2(precoFinal * n(canal.taxa_pct) / 100 + n(canal.taxa_fixa)); const imposto = r2(precoFinal * n(V.imposto_pct) / 100);
    const sobra = r2(precoFinal - n(custoTotal) - taxa - imposto);
    return { taxa, imposto, lucro: sobra, margem: precoFinal > 0 ? Math.round(sobra / precoFinal * 1000) / 10 : 0 };
  }
  function descontoAtacado(qtd, V) { let d = 0; for (const f of V.atacado || []) if (n(qtd) >= n(f.min, 1e9)) d = Math.max(d, n(f.desc_pct)); return d; }

  // ---------------- arquivo do fatiador ----------------
  const tempoTxt = (t) => { let s = 0; for (const [ , q, u ] of String(t).matchAll(/([\d.]+)\s*(d|h|m|s)/gi)) s += Number(q) * { d: 86400, h: 3600, m: 60, s: 1 }[u.toLowerCase()]; return s; };
  const lista = (t) => String(t || "").split(/[;,]/).map((x) => x.trim()).filter((x) => x !== "");
  function lerGcode(txt) {
    const pega = (re) => { const m = re.exec(txt); return m ? m[1].trim() : null; };
    const cura = pega(/^;TIME:(\d+)/m);
    const t = pega(/^;\s*estimated printing time \(normal mode\)\s*=\s*(.+)$/mi) || pega(/total estimated time:\s*([^;\r\n]+)/i) || pega(/^;\s*(?:total )?estimated (?:printing )?time[^=:\r\n]*[=:]\s*([^;\r\n]+)/mi);
    const seg = cura ? Number(cura) : t ? tempoTxt(t) : 0;
    const gtx = pega(/^;\s*filament used \[g\]\s*=\s*(.+)$/mi) || pega(/^;\s*total filament (?:weight|used) \[g\]\s*[:=]\s*(.+)$/mi);
    let g = gtx ? lista(gtx).map(Number).filter((x) => x >= 0) : [];
    const tipos = lista(pega(/^;\s*filament_type\s*=\s*(.+)$/mi)), cores = lista(pega(/^;\s*filament_colou?r\s*=\s*(.+)$/mi));
    let aprox = false;
    if (!g.some((x) => x > 0)) {                                        // Cura grava só metros
      const m = pega(/^;Filament used:\s*(.+)$/mi);
      if (m) { g = lista(m).map((x) => parseFloat(x) * 1000 * Math.PI * (1.75 / 2) ** 2 / 1000 * 1.24); aprox = true; }
    }
    const programa = (/(BambuStudio|OrcaSlicer|PrusaSlicer|SuperSlicer|Creality[_ ]?Print|Cura|ElegooSlicer|AnycubicSlicer)/i.exec(txt) || [])[1] || "";
    const consumo = g.map((x, i) => ({ gramas: Math.round(x * 10) / 10, material: tipos[i] || tipos[0] || "PLA", cor_hex: /^#[0-9a-f]{6}/i.test(cores[i] || "") ? cores[i].slice(0, 7) : null })).filter((c) => c.gramas > 0);
    return { segundos: seg, horas: Math.round(seg / 36) / 100, consumo, programa, aproximado: aprox };
  }
  async function inflar(b) { return new Uint8Array(await new Response(new Blob([ b ]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()); }
  async function abrirZip(buf) {                                        // .3mf é um .zip
    const v = new DataView(buf), u = new Uint8Array(buf); let f = -1;
    for (let i = u.length - 22; i >= Math.max(0, u.length - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { f = i; break; }
    if (f < 0) throw new Error("Este .3mf não abriu: o arquivo parece incompleto.");
    const itens = new Map(); let o = v.getUint32(f + 16, true);
    for (let k = 0, q = v.getUint16(f + 10, true); k < q && o + 46 <= u.length && v.getUint32(o, true) === 0x02014b50; k++) {
      const nl = v.getUint16(o + 28, true), nome = new TextDecoder().decode(u.subarray(o + 46, o + 46 + nl));
      itens.set(nome, { met: v.getUint16(o + 10, true), tam: v.getUint32(o + 20, true), real: v.getUint32(o + 24, true), pos: v.getUint32(o + 42, true) });
      o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
    }
    const ler = async (nome) => { const e = itens.get(nome); if (!e) return null; if (e.real > 600e6) throw new Error("Arquivo grande demais.");
      const i = e.pos + 30 + v.getUint16(e.pos + 26, true) + v.getUint16(e.pos + 28, true); const d = u.subarray(i, i + e.tam); return e.met === 0 ? d : inflar(d); };
    return { nomes: [ ...itens.keys() ], ler };
  }
  const pontas = (u) => { const t = new TextDecoder(); return u.length <= 3e6 ? t.decode(u) : t.decode(u.subarray(0, 1e6)) + "\n" + t.decode(u.subarray(u.length - 2e6)); };
  async function ler3mf(buf) {
    const z = await abrirZip(buf); const conf = await z.ler("Metadata/slice_info.config"); const placas = [];
    if (conf) {
      const x = new TextDecoder().decode(conf);
      for (const [ , pl ] of x.matchAll(/<plate>([\s\S]*?)<\/plate>/g)) {
        const at = (k) => (new RegExp(`<metadata\\s+key="${k}"\\s+value="([^"]*)"`).exec(pl) || [])[1];
        const consumo = [ ...pl.matchAll(/<filament\s([^>]*)>/g) ].map(([ , a ]) => { const g = (k) => (new RegExp(`\\b${k}="([^"]*)"`).exec(a) || [])[1];
          return { gramas: Math.round(n(g("used_g")) * 10) / 10, material: g("type") || "PLA", cor_hex: /^#[0-9a-f]{6}/i.test(g("color") || "") ? g("color").slice(0, 7) : null }; }).filter((c) => c.gramas > 0);
        const seg = n(at("prediction")); if (!consumo.length && n(at("weight")) > 0) consumo.push({ gramas: Math.round(n(at("weight")) * 10) / 10, material: "PLA", cor_hex: null });
        if (seg || consumo.length) placas.push({ placa: n(at("index"), placas.length + 1), segundos: seg, horas: Math.round(seg / 36) / 100, consumo, programa: "", aproximado: false });
      }
    }
    if (!placas.length) for (const nome of z.nomes.filter((x) => /\.gcode$/i.test(x))) { const g = lerGcode(pontas(await z.ler(nome))); if (g.segundos || g.consumo.length) placas.push({ placa: placas.length + 1, ...g }); }
    if (!placas.length) throw new Error("Este .3mf ainda não foi fatiado. No fatiador, toque em Fatiar e exporte o arquivo fatiado (no Bambu Studio e no Orca: “Exportar arquivo fatiado”).");
    for (const p of placas) { const im = await z.ler(`Metadata/plate_${p.placa}.png`); if (im) p.imagem = new Blob([ im ], { type: "image/png" }); }
    return placas;
  }
  // arquivo (File) → [{ horas, consumo:[{gramas, material, cor_hex}], imagem? }] (uma por placa)
  async function lerArquivo(arq) {
    const nome = arq.name.toLowerCase();
    if (/\.3mf$/.test(nome)) return ler3mf(await arq.arrayBuffer());
    if (/\.bgcode$/.test(nome)) throw new Error("O .bgcode é um formato fechado em binário. Na Prusa, exporte como .gcode comum (desligue “G-code binário”).");
    if (/\.stl$|\.obj$|\.step$/.test(nome)) throw new Error("Esse é o modelo, sem peso nem tempo. Fatie primeiro e envie o .3mf ou o .gcode.");
    if (!/\.(gcode|gco|g)$/.test(nome)) throw new Error("Envie um arquivo .3mf (fatiado) ou .gcode.");
    const parte = async (a, b) => new TextDecoder().decode(await arq.slice(a, b).arrayBuffer());
    const g = lerGcode(arq.size <= 3e6 ? await parte(0, arq.size) : await parte(0, 1e6) + "\n" + await parte(arq.size - 2e6, arq.size));
    if (!g.segundos && !g.consumo.length) throw new Error("Não achei peso nem tempo neste arquivo. Digite os valores à mão.");
    return [ { placa: 1, ...g } ];
  }
  // soma dias úteis pulando fim de semana e feriados (Set de "AAAA-MM-DD")
  function somarUteis(iso, dias, feriados = new Set()) {
    const d = new Date(iso + "T12:00:00Z"); let f = Math.max(0, Math.round(n(dias)));
    while (f > 0) { d.setUTCDate(d.getUTCDate() + 1); if (![ 0, 6 ].includes(d.getUTCDay()) && !feriados.has(d.toISOString().slice(0, 10))) f--; }
    return d.toISOString().slice(0, 10);
  }
  const api = { PADRAO, valores, precoKg, custo, preco, resultado, arredondar, descontoAtacado, lerGcode, ler3mf, lerArquivo, somarUteis, r2 };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.SKL3D = api;
})(typeof window !== "undefined" ? window : globalThis);
