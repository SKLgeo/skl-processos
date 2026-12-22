// SKL Gestão — ramo Impressão 3D: fontes abertas (grátis, sem chave). Só leitura; nenhum dado do cliente é enviado, fora o
// CNPJ/NCM que a pessoa mandou pesquisar. Se uma fonte estiver fora do ar, a tela avisa e tudo pode ser digitado à mão.
//   Open Filament Database (MIT) — marcas, materiais, cores        SpoolmanDB (MIT) — peso do carretel vazio
//   ANEEL (pela função i3d-tarifa-energia) — tarifa por distribuidora   Banco Central — dólar   BrasilAPI — CNPJ, NCM, feriados
(() => {
  "use strict";
  const P = window.SKLProc; if (!P) return;
  const OFD = "https://api.openfilamentdatabase.org/api/v1/";
  const mem = new Map();
  const json = (url, ms = 15000) => {
    if (!mem.has(url)) mem.set(url, (async () => {
      const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(r.status === 404 ? "NAO_ACHEI" : "FONTE_FORA"); return r.json();
    })().catch((e) => { mem.delete(url); throw new Error(e.message === "NAO_ACHEI" ? "Não encontrei esse dado na fonte pública." : "A fonte pública não respondeu agora. Digite à mão ou tente mais tarde."); }));
    return mem.get(url);
  };
  const lim = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const A = window.SKL3DApis = {
    CREDITO: "Dados de filamento: Open Filament Database e SpoolmanDB (licença MIT).",
    marcas: async () => (await json(OFD + "brands/index.json")).brands.sort((a, b) => (b.origin === "BR") - (a.origin === "BR") || a.name.localeCompare(b.name)),
    materiais: async (marca) => (await json(`${OFD}brands/${marca}/index.json`)).materials,
    linhas: async (marca, mat) => (await json(`${OFD}brands/${marca}/materials/${mat}/index.json`)).filaments,
    linha: (marca, mat, linha) => json(`${OFD}brands/${marca}/materials/${mat}/filaments/${linha}/index.json`),
    tamanhos: async (marca, mat, linha, cor) => (await json(`${OFD}brands/${marca}/materials/${mat}/filaments/${linha}/variants/${cor}.json`)).sizes || [],
    // peso do carretel vazio mais comum da marca (de preferência no mesmo peso de filamento)
    tara: async (marca, peso = 1000) => {
      const l = (await json("https://donkie.github.io/SpoolmanDB/filaments.json", 30000)).filter((x) => lim(x.manufacturer) === lim(marca) && x.spool_weight > 0);
      const usar = l.filter((x) => x.weight === Number(peso)); const cont = new Map();
      for (const x of usar.length ? usar : l) cont.set(x.spool_weight, (cont.get(x.spool_weight) || 0) + 1);
      return [ ...cont ].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    },
    dolar: async () => { const [ x ] = await json("https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados/ultimos/1?formato=json"); const [ d, m, a ] = x.data.split("/"); return { valor: Number(x.valor), data: `${a}-${m}-${d}` }; },
    distribuidoras: async () => (await A._energia({ acao: "lista" })).distribuidoras,
    tarifa: (sigla) => A._energia({ acao: "tarifa", sigla }),
    _energia: (corpo) => { const k = JSON.stringify(corpo); if (!mem.has(k)) mem.set(k, A._energia1(corpo).catch((e) => { mem.delete(k); throw e; })); return mem.get(k); },
    _energia1: async (corpo) => { const { data, error } = await P.sb.functions.invoke("i3d-tarifa-energia", { body: corpo }); if (error || data?.erro) throw new Error("A ANEEL não respondeu agora. Digite o valor da sua conta de luz."); return data; },
    ncm: async (texto) => (await json("https://brasilapi.com.br/api/ncm/v1?search=" + encodeURIComponent(texto))).filter((x) => /^\d{4}\.\d{2}\.\d{2}$/.test(x.codigo)),
    cnpj: (n) => json("https://brasilapi.com.br/api/cnpj/v1/" + String(n).replace(/\D/g, "")),
    feriados: async (anos) => new Set((await Promise.all(anos.map((a) => json("https://brasilapi.com.br/api/feriados/v1/" + a).catch(() => [])))).flat().map((x) => x.date)),
  };
  // cadastro de pessoa: digitou um CNPJ completo → completa só os campos vazios
  document.addEventListener("change", async (e) => {
    if (!P.segI3D?.() || !e.target.matches?.('dialog.form-dialog input[name="documento"]')) return;
    const n = e.target.value.replace(/\D/g, ""); if (n.length !== 14) return;
    const f = e.target.form; if (!f?.elements.nome) return;
    try {
      const d = await A.cnpj(n); const por = (k, v) => { const c = f.elements[k]; if (c && !c.value && v) c.value = v; };
      if (f.elements.tipo) f.elements.tipo.value = "pj";
      por("nome", d.razao_social); por("apelido", d.nome_fantasia); por("email", (d.email || "").toLowerCase()); por("telefone", d.ddd_telefone_1);
      por("observacoes", [ [ d.descricao_tipo_de_logradouro, d.logradouro ].filter(Boolean).join(" "), d.numero, d.bairro, d.municipio && `${d.municipio}/${d.uf}`, d.cep && "CEP " + d.cep ].filter(Boolean).join(", "));
      P.toast(`Dados do CNPJ preenchidos (situação: ${d.descricao_situacao_cadastral || "—"}). Confira antes de salvar.`);
    } catch (er) { P.toast(er.message); }
  });
})();
