// SKL Processos — regras puras (sem tela e sem banco), para poderem ser testadas sozinhas: datas no calendário da empresa,
// horário dos avisos, situação do imóvel no mapa, conflito de turmas e estado da imagem do mapa. Testes: testes/regras.test.js.
(function (raiz, fazer) { const m = fazer(); if (typeof module !== "undefined" && module.exports) module.exports = m; else raiz.SKLRegras = m; })(this, () => {
  "use strict";
  // ---------- datas civis (AAAA-MM-DD): a conta é feita em UTC, então o fuso do aparelho não interfere ----------
  const utc = (iso) => Date.parse(String(iso).slice(0, 10) + "T12:00:00Z");
  const somarDias = (iso, n) => new Date(utc(iso) + Number(n) * 86400000).toISOString().slice(0, 10);
  const diasEntre = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);
  const somarMeses = (mes, n) => { const [ a, m ] = String(mes).split("-").map(Number); return new Date(Date.UTC(a, m - 1 + Number(n), 1)).toISOString().slice(0, 7); }; // "AAAA-MM"
  const idadeEm = (nasc, dia) => { if (!nasc) return null; const n = String(nasc).slice(0, 10), d = String(dia).slice(0, 10);
    return Number(d.slice(0, 4)) - Number(n.slice(0, 4)) - (d.slice(5) < n.slice(5) ? 1 : 0); };
  // ---------- fuso da empresa ----------
  const paraLocal = (ts, fuso) => new Date(ts).toLocaleString("sv-SE", { timeZone: fuso }).slice(0, 16).replace(" ", "T"); // "AAAA-MM-DDTHH:MM"
  // Horário de verão (só em fuso que tenha): hora que acontece DUAS vezes = a primeira; hora que NÃO existe = o relógio adiantado
  // (02:30 vira 03:30). Isso vale para conta automática (avisos). Hora digitada que não existe é recusada na tela (existeLocal).
  const deLocal = (txt, fuso) => { const alvo = Date.parse(txt.slice(0, 16) + ":00Z"), dif = (t) => Date.parse(paraLocal(t, fuso) + ":00Z") - t;
    const antes = alvo - dif(alvo - 86400000), depois = alvo - dif(alvo + 86400000); // com a diferença de um dia antes e a de um dia depois
    const certos = [ antes, depois ].filter((t) => t + dif(t) === alvo);
    return new Date(certos.length ? Math.min(...certos) : antes).toISOString(); };
  const existeLocal = (txt, fuso) => paraLocal(deLocal(txt, fuso), fuso) === txt.slice(0, 16);
  // ---------- avisos: quando cada um toca ----------
  const MINUTOS = { na_hora: 0, "15m": 15, "1h": 60 };
  // tipo "hora": base = data e hora do compromisso; "dia"/"vence": base = data, e o aviso sai na hora escolhida, N dias antes
  const quandoAviso = ({ tipo, chave, base, hora, fuso }) => {
    if (tipo === "hora") {
      if (chave !== "1d") return new Date(new Date(base).getTime() - (MINUTOS[chave] || 0) * 60000).toISOString();
      const l = paraLocal(base, fuso); return deLocal(somarDias(l, -1) + l.slice(10), fuso);
    }
    return deLocal(`${somarDias(base, -(chave === "dia" ? 0 : parseInt(chave, 10) || 0))}T${hora || "08:00"}`, fuso);
  };
  const horaDoAviso = (quando, fuso) => paraLocal(quando, fuso).slice(11, 16);
  // ---------- situação do imóvel pelos processos ligados a ele ----------
  const situacaoImovel = (sits) => !sits.length ? "sem" : sits.includes("ativo") ? "ativo" : sits.includes("pausado") ? "pausado"
    : sits.every((s) => s === "concluido") ? "concluido" : sits.every((s) => s === "cancelado") ? "cancelado" : "encerrado";
  // ---------- painel de eventos: o número do quadro e a lista que ele abre usam ESTA regra ----------
  // e: {status, data ("AAAA-MM-DD" ou vazio), tarefas (quantas tem)}
  const EV_FORA = [ "cancelado", "arquivado" ], EV_CERTOS = [ "confirmado", "planejamento", "pronto", "em_execucao" ];
  const eventoNoFiltro = (filtro, e, hoje) => {
    const vivo = !EV_FORA.includes(e.status) && e.status !== "concluido", futuro = vivo && !!e.data && e.data >= hoje;
    switch (filtro) {
      case "proximos": return futuro;
      case "30": return futuro && e.data <= somarDias(hoje, 30);
      case "confirmados": return futuro && EV_CERTOS.includes(e.status);
      case "semchecklist": return futuro && !e.tarefas;
      case "semdata": return vivo && !e.data;
      case "abertos": return vivo && !!e.data && e.data < hoje;
      case "realizados": return e.status === "concluido";
      case "cancelados": return e.status === "cancelado";
      case "passados": return !!e.data && e.data < hoje; // só pela data, em qualquer situação
      default: return true;
    }
  };
  // ---------- turmas: a semana é um círculo de 10.080 minutos (sábado à noite continua no domingo) ----------
  const SEMANA = 10080;
  const cruzam = (a, b) => a.dias.some((x) => b.dias.some((y) => { // {dias, ini (minutos do dia), dur}
    const d = (((y * 1440 + b.ini) - (x * 1440 + a.ini)) % SEMANA + SEMANA) % SEMANA; return d < a.dur || (SEMANA - d) % SEMANA < b.dur; }));
  // ---------- imagem de fundo do mapa ----------
  const estadoMapa = ({ ok, falhas, pendentes, acabouTempo }) => {
    if (pendentes > 0 && !acabouTempo) return "carregando";
    if (pendentes > 0 || falhas > 0) return ok > 0 ? "parcial" : "falhou";
    return "pronto";
  };
  // ---------- o título já diz quem é o cliente? (nome inteiro, com sobrenome; "Ana" dentro de "Banana" não conta) ----------
  const limpo = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const tituloDizNome = (titulo, nome) => { const t = limpo(titulo), n = limpo(nome); if (!t || !n) return false;
    return t === n || (n.includes(" ") && ` ${t} `.includes(` ${n} `)); };
  return { somarDias, diasEntre, somarMeses, idadeEm, paraLocal, deLocal, existeLocal, eventoNoFiltro, quandoAviso, horaDoAviso, situacaoImovel, cruzam, estadoMapa, tituloDizNome };
});
