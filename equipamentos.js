// SKL Gestão — ramo Refrigeração e ar-condicionado: cadastro dos equipamentos de cada cliente, histórico de serviços
// (medições, checklist, defeito/solução, peças), próxima manutenção calculada, relatório técnico do atendimento e
// plano de manutenção (modelo de apoio ao PMOC). Tabelas proc_equipamentos e proc_equipamento_servicos (escrita por proc_salvar).
(() => {
  const P = window.SKLProc; const { esc } = P;
  P.segRefrig = () => P.segmentoDe(P.estado.escritorio) === "refrigeracao";

  const TIPO_EQ = { split_hiwall: "Split hi-wall", split_piso_teto: "Split piso-teto", cassete: "Cassete", janela: "Janela", portatil: "Portátil",
    multi_split: "Multi-split", vrf: "VRF / VRV", self: "Self-contained", chiller: "Chiller", camara_fria: "Câmara fria", expositor: "Expositor / balcão",
    geladeira: "Geladeira / freezer", bebedouro: "Bebedouro", outro: "Outro" };
  const TIPO_SV = { preventiva: "Manutenção preventiva", corretiva: "Conserto (corretiva)", instalacao: "Instalação", higienizacao: "Higienização",
    carga_gas: "Carga de fluido", desinstalacao: "Desinstalação", visita: "Visita / diagnóstico", outro: "Outro" };
  const GASES = [ "R-32", "R-410A", "R-22", "R-134a", "R-404A", "R-407C", "R-290", "R-600a", "Outro" ];
  // medições comuns: [chave, rótulo, unidade]
  const MED = [ [ "pressao_succao", "Pressão de sucção", "psi" ], [ "pressao_descarga", "Pressão de descarga", "psi" ],
    [ "temp_insuflamento", "Temperatura do ar que sai (insuflamento)", "°C" ], [ "temp_retorno", "Temperatura do ar que volta (retorno)", "°C" ],
    [ "temp_ambiente", "Temperatura do ambiente / câmara", "°C" ], [ "superaquecimento", "Superaquecimento", "K" ],
    [ "corrente", "Corrente do compressor", "A" ], [ "tensao", "Tensão", "V" ] ];
  const CHK = [ "Filtros limpos", "Serpentina da evaporadora limpa", "Dreno e bandeja desobstruídos", "Condensadora limpa",
    "Conexões elétricas reapertadas", "Ruído e vibração normais", "Isolamento da tubulação em bom estado", "Controle remoto / termostato funcionando" ];
  P.R.tipoEquipamento = TIPO_EQ; P.R.tipoServicoEquip = TIPO_SV;

  const D = (n) => P.dados[n] || [];
  const hoje = () => P.hojeISO();
  const pode = () => P.pode("editar_processos");
  const nomeCli = (id) => { const p = id && P.porId("pessoas", id); return p ? (p.apelido || p.nome) : "—"; };
  const servicosDe = (eqId) => D("equipamento_servicos").filter((s) => s.equipamento_id === eqId).sort((a, b) => String(b.data).localeCompare(String(a.data)));
  const descEq = (x) => [ TIPO_EQ[x.tipo] || x.tipo, [ x.marca, x.modelo ].filter(Boolean).join(" "), x.capacidade_btu ? Number(x.capacidade_btu).toLocaleString("pt-BR") + " BTUs" : "", x.gas ].filter(Boolean).join(" · ");
  const chip = (t, cls = "") => `<span class="eq-chip ${cls}">${esc(t)}</span>`;
  const chipProxima = (x) => {
    if (x.situacao !== "ativo") return chip(x.situacao === "removido" ? "removido" : "inativo", "cinza");
    if (!x.proxima_manutencao) return chip("sem data de manutenção", "cinza");
    const d = P.diasAte(x.proxima_manutencao);
    return d < 0 ? chip(`manutenção vencida há ${-d} dia${d === -1 ? "" : "s"}`, "vermelho") : d <= 30 ? chip(`manutenção em ${d} dia${d === 1 ? "" : "s"}`, "ambar") : chip(`manutenção ${P.dataBR(x.proxima_manutencao)}`, "verde");
  };
  const ordemMed = (k) => { const i = MED.findIndex((x) => x[0] === k); return i < 0 ? 99 : i; };
  const fmtMed = (m) => Object.entries(m || {}).filter(([ , v ]) => v !== null && v !== "").sort((a, b) => ordemMed(a[0]) - ordemMed(b[0])).map(([ k, v ]) => {
    const d = MED.find((x) => x[0] === k); return d ? `${d[1].replace(/ \(.*\)/, "")}: ${String(v).replace(".", ",")} ${d[2]}` : `${k}: ${v}`; });
  const deltaT = (m) => (m && m.temp_retorno != null && m.temp_insuflamento != null) ? Math.round((m.temp_retorno - m.temp_insuflamento) * 10) / 10 : null;

  // ---------------- página Equipamentos ----------------
  let filtro = "", busca = "", cliente = "";
  function pagina(el) {
    const eqs = D("equipamentos"); const ativos = eqs.filter((x) => x.situacao === "ativo"); const h = hoje();
    const venc = (x) => x.situacao === "ativo" && x.proxima_manutencao && x.proxima_manutencao < h;
    const prox = (x) => x.situacao === "ativo" && x.proxima_manutencao && x.proxima_manutencao >= h && P.diasAte(x.proxima_manutencao) <= 30;
    const gar = (x) => x.garantia_ate && x.garantia_ate >= h;
    const t = busca.trim().toLowerCase();
    const lista = eqs.filter((x) => (!cliente || x.cliente_id === cliente)
      && (filtro === "vencidos" ? venc(x) : filtro === "proximos" ? prox(x) : filtro === "garantia" ? gar(x) : filtro === "removidos" ? x.situacao !== "ativo" : x.situacao === "ativo")
      && (!t || [ x.ambiente, x.marca, x.modelo, x.numero_serie, x.gas, nomeCli(x.cliente_id), TIPO_EQ[x.tipo] ].join(" ").toLowerCase().includes(t)))
      .sort((a, b) => String(a.proxima_manutencao || "9999").localeCompare(String(b.proxima_manutencao || "9999")) || nomeCli(a.cliente_id).localeCompare(nomeCli(b.cliente_id)));
    const clientes = [ ...new Set(eqs.map((x) => x.cliente_id)) ].map((id) => [ id, nomeCli(id) ]).sort((a, b) => a[1].localeCompare(b[1]));
    const kp = (ic, rot, n, f, cls = "") => `<button type="button" class="eq-kpi ${cls} ${filtro === f ? "ativo" : ""}" data-f="${f}"><span class="eq-kpi-ic">${ic}</span><span>${esc(rot)}</span><strong>${n}</strong></button>`;
    el.innerHTML = `<div class="eq-pagina">
      <div class="eq-kpis">${kp("❄️", "Aparelhos ativos", ativos.length, "")}${kp("⛔", "Manutenção vencida", eqs.filter(venc).length, "vencidos", eqs.some(venc) ? "alerta" : "")}
        ${kp("📅", "Vence em 30 dias", eqs.filter(prox).length, "proximos")}${kp("🛡️", "Na garantia", eqs.filter(gar).length, "garantia")}${kp("📦", "Removidos / inativos", eqs.length - ativos.length, "removidos")}</div>
      <div class="eq-barra">
        <input type="search" id="eqBusca" placeholder="Buscar: ambiente, marca, modelo, série, cliente…" value="${esc(busca)}">
        <select id="eqCliente"><option value="">Todos os clientes</option>${clientes.map(([ id, n ]) => `<option value="${esc(id)}" ${id === cliente ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
        <span class="espaco"></span>
        <button type="button" class="botao" data-a="plano">🖨️ Plano de manutenção</button>
        ${pode() ? `<button type="button" class="botao-principal" data-a="novo">+ Equipamento</button>` : ""}
      </div>
      ${lista.length ? `<div class="eq-lista">${lista.map(cartao).join("")}</div>` : P.vazio(eqs.length ? "Nenhum equipamento com esse filtro." : "Nenhum equipamento cadastrado. Cadastre os aparelhos de cada cliente para controlar as manutenções.")}
    </div>`;
    el.querySelector("#eqBusca").oninput = (e) => { busca = e.target.value; clearTimeout(pagina.t); pagina.t = setTimeout(() => { pagina(el); const i = el.querySelector("#eqBusca"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
    el.querySelector("#eqCliente").onchange = (e) => { cliente = e.target.value; pagina(el); };
    el.onclick = (e) => {
      const f = e.target.closest("[data-f]"); if (f) { filtro = filtro === f.dataset.f ? "" : f.dataset.f; return pagina(el); }
      acao(e, null);
    };
  }
  function cartao(x, { naFicha = false } = {}) {
    const sv = servicosDe(x.id); const u = sv[0]; const dt = u ? deltaT(u.medicoes) : null;
    return `<article class="eq-cartao ${x.situacao}">
      <div class="eq-cab">${P.miniFoto(x.foto)}<div><h4>${esc(x.ambiente || TIPO_EQ[x.tipo] || "Equipamento")}</h4>
        <div class="sub">${naFicha ? "" : `<button type="button" class="link-botao" data-a="cliente" data-id="${esc(x.cliente_id)}">${esc(nomeCli(x.cliente_id))}</button> · `}${esc(descEq(x))}</div></div></div>
      <div class="eq-chips">${chipProxima(x)}${x.garantia_ate && x.garantia_ate >= hoje() ? chip(`garantia até ${P.dataBR(x.garantia_ate)}`, "azul") : ""}
        ${x.periodicidade_meses ? chip(`a cada ${x.periodicidade_meses} ${x.periodicidade_meses === 1 ? "mês" : "meses"}`) : ""}${x.numero_serie ? chip("série " + x.numero_serie) : ""}</div>
      ${u ? `<div class="sub">Último serviço: ${esc(P.dataBR(u.data))} · ${esc(TIPO_SV[u.tipo] || u.tipo)}${u.tecnico_id ? " · " + esc(P.nomeUsuario(u.tecnico_id)) : ""}${dt != null ? ` · ΔT ${String(dt).replace(".", ",")} °C` : ""}</div>` : ""}
      ${sv.length ? `<details class="eq-hist"><summary>Histórico (${sv.length})</summary><ul>${sv.map((s) => `<li><strong>${esc(P.dataBR(s.data))} · ${esc(TIPO_SV[s.tipo] || s.tipo)}</strong>${s.tecnico_id ? ` <span class="sub">· ${esc(P.nomeUsuario(s.tecnico_id))}</span>` : ""}
          ${fmtMed(s.medicoes).length ? `<div class="sub">📏 ${esc(fmtMed(s.medicoes).join(" · "))}</div>` : ""}
          ${(s.checklist || []).length ? `<div class="sub">✅ ${(s.checklist || []).filter((c) => c.ok).length}/${s.checklist.length} itens do checklist</div>` : ""}
          ${s.defeito ? `<div class="sub">⚠️ ${esc(s.defeito)}</div>` : ""}${s.solucao ? `<div class="sub">🛠️ ${esc(s.solucao)}</div>` : ""}${s.pecas ? `<div class="sub">🔩 ${esc(s.pecas)}</div>` : ""}
          ${s.projeto_id && !naFicha && P.porId("projetos", s.projeto_id) ? `<button type="button" class="link-botao" data-a="projeto" data-id="${esc(s.projeto_id)}">abrir ${esc(P.porId("projetos", s.projeto_id).codigo || "atendimento")}</button>` : ""}
          ${pode() ? ` <button type="button" class="link-botao" data-a="editar-sv" data-id="${esc(s.id)}">editar</button>` : ""}</li>`).join("")}</ul></details>` : ""}
      ${pode() ? `<div class="mini-acoes">${x.situacao === "ativo" ? `<button type="button" class="botao pequeno" data-a="servico" data-id="${esc(x.id)}">🔧 Registrar serviço</button>` : ""}
        ${!naFicha && x.situacao === "ativo" ? `<button type="button" class="botao pequeno" data-a="abrir" data-id="${esc(x.id)}">+ Atendimento</button>` : ""}
        <button type="button" class="link-botao" data-a="editar" data-id="${esc(x.id)}">editar</button></div>` : ""}
    </article>`;
  }
  async function acao(e, projeto) {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const a = b.dataset.a, id = b.dataset.id;
    if (a === "novo") return formEquip(null, projeto?.cliente_id || cliente || null);
    if (a === "editar") return formEquip(P.porId("equipamentos", id));
    if (a === "servico") return formServico(P.porId("equipamentos", id), null, projeto);
    if (a === "editar-sv") { const s = P.porId("equipamento_servicos", id); return formServico(P.porId("equipamentos", s.equipamento_id), s, projeto); }
    if (a === "cliente") return P.abrirPessoa(id);
    if (a === "projeto") return P.abrirProjeto(id, "equipamentos");
    if (a === "abrir") return abrirAtendimento(P.porId("equipamentos", id));
    if (a === "plano") return planoManutencao(projeto?.cliente_id || cliente);
    if (a === "relatorio") return relatorioTecnico(projeto);
  }

  async function formEquip(x, clientePadrao) {
    const r = await P.form({
      titulo: x ? "Editar equipamento" : "Novo equipamento", subtitulo: "Cada aparelho do cliente: onde está, o que é e de quanto em quanto tempo precisa de manutenção.",
      campos: [
        { id: "cliente_id", rotulo: "Cliente", tipo: "select", obrig: true, opcoes: () => P.opPessoas() },
        { id: "ambiente", rotulo: "Ambiente / local", placeholder: "Ex.: Consultório 1, Quarto do casal" },
        { id: "endereco", rotulo: "Endereço (se for outro local do cliente)" },
        { id: "tipo", rotulo: "Tipo", tipo: "select", vazio: false, opcoes: Object.entries(TIPO_EQ) },
        { id: "marca", rotulo: "Marca" }, { id: "modelo", rotulo: "Modelo" },
        { id: "capacidade_btu", rotulo: "Capacidade (BTUs)", tipo: "number", passo: "1" },
        { id: "gas", rotulo: "Fluido refrigerante", tipo: "select", opcoes: GASES.map((g) => [ g, g ]) },
        { id: "numero_serie", rotulo: "Número de série" }, { id: "tensao", rotulo: "Tensão", placeholder: "220 V" },
        { id: "instalado_em", rotulo: "Instalado em", tipo: "date" }, { id: "garantia_ate", rotulo: "Garantia até", tipo: "date" },
        { id: "periodicidade_meses", rotulo: "Manutenção a cada (meses)", tipo: "number", passo: "1", ajuda: "Ex.: 3 em clínica e comércio, 6 em residência. A próxima data é calculada sozinha." },
        { id: "proxima_manutencao", rotulo: "Próxima manutenção", tipo: "date", ajuda: "Deixe em branco para o sistema calcular." },
        { id: "situacao", rotulo: "Situação", tipo: "select", vazio: false, opcoes: [ [ "ativo", "Ativo" ], [ "inativo", "Inativo (desligado)" ], [ "removido", "Removido / trocado" ] ] },
        { id: "foto", rotulo: "Foto da etiqueta ou do aparelho", tipo: "foto" },
        { id: "observacoes", rotulo: "Observações", tipo: "textarea" },
      ],
      valores: x || { cliente_id: clientePadrao, tipo: "split_hiwall", situacao: "ativo", periodicidade_meses: 6 },
      aoSalvar: (v) => P.salvar("equipamentos", { ...v, id: x?.id, version: x?.version }),
      aoExcluir: x && P.estado.perm.papel === "administrador" ? () => P.excluir("equipamentos", x.id, [ "equipamentos", "equipamento_servicos" ]) : null,
    });
    if (r && r !== "excluido" && !x) P.toast("Equipamento cadastrado.");
    P.redesenhar();
  }

  async function formServico(x, s, projeto) {
    const chkAnt = new Set((s?.checklist || []).filter((c) => c.ok).map((c) => c.item));
    const itens = [ ...new Set([ ...CHK, ...(s?.checklist || []).map((c) => c.item) ]) ];
    const atend = D("projetos").filter((p) => p.cliente_id === x.cliente_id && p.situacao !== "cancelado").map((p) => [ p.id, `${p.codigo || ""} ${p.titulo}`.trim() ]);
    const valores = s ? { ...s, ...Object.fromEntries(Object.entries(s.medicoes || {}).map(([ k, v ]) => [ "m_" + k, v ])), chk: [ ...chkAnt ] }
      : { data: hoje(), tipo: "preventiva", tecnico_id: P.estado.usuario.id, projeto_id: projeto?.id || null, chk: [] };
    const r = await P.form({
      titulo: s ? "Editar serviço" : "Registrar serviço", subtitulo: `${x.ambiente || ""} — ${nomeCli(x.cliente_id)} · ${descEq(x)}`,
      campos: [
        { id: "data", rotulo: "Data", tipo: "date", obrig: true },
        { id: "tipo", rotulo: "Tipo de serviço", tipo: "select", vazio: false, opcoes: Object.entries(TIPO_SV) },
        { id: "tecnico_id", rotulo: "Técnico", tipo: "select", opcoes: P.opEquipe },
        { id: "projeto_id", rotulo: "Atendimento", tipo: "select", opcoes: atend, vazio: "Sem atendimento ligado" },
        { tipo: "titulo", rotulo: "Medições (preencha só o que mediu)" },
        ...MED.map(([ k, rot, un ]) => ({ id: "m_" + k, rotulo: `${rot} (${un})`, tipo: "number", passo: "0.1" })),
        { tipo: "titulo", rotulo: "Checklist" },
        { id: "chk", rotulo: "O que foi conferido", tipo: "checks", opcoes: itens.map((i) => [ i, i ]) },
        { tipo: "titulo", rotulo: "Defeito e solução" },
        { id: "defeito", rotulo: "Defeito encontrado", tipo: "textarea", linhas: 2 },
        { id: "solucao", rotulo: "Solução / o que foi feito", tipo: "textarea", linhas: 2 },
        { id: "pecas", rotulo: "Peças trocadas", placeholder: "Ex.: Capacitor 35+5 µF, 1,2 kg de R-410A" },
        { id: "proxima_manutencao", rotulo: "Próxima manutenção", tipo: "date", ajuda: `Em branco = ${x.periodicidade_meses || 6} meses depois desta data (visita e diagnóstico não contam).` },
        { id: "observacoes", rotulo: "Observações", tipo: "textarea", linhas: 2 },
      ],
      valores,
      aoSalvar: async (v) => {
        const medicoes = {}; for (const [ k ] of MED) if (v["m_" + k] != null) medicoes[k] = v["m_" + k];
        const marcados = new Set(v.chk || []);
        const checklist = marcados.size ? itens.map((item) => ({ item, ok: marcados.has(item) })) : [];
        const dados = { id: s?.id, version: s?.version, equipamento_id: x.id, data: v.data, tipo: v.tipo, tecnico_id: v.tecnico_id, projeto_id: v.projeto_id,
          medicoes, checklist, defeito: v.defeito, solucao: v.solucao, pecas: v.pecas, proxima_manutencao: v.proxima_manutencao, observacoes: v.observacoes };
        const out = await P.salvar("equipamento_servicos", dados);
        await P.carregar([ "equipamentos" ]);
        return out;
      },
      aoExcluir: s && P.estado.perm.papel === "administrador" ? () => P.excluir("equipamento_servicos", s.id, [ "equipamentos", "equipamento_servicos" ]) : null,
    });
    if (r && r !== "excluido") {
      const eq = P.porId("equipamentos", x.id);
      P.toast(eq?.proxima_manutencao ? `Serviço registrado. Próxima manutenção: ${P.dataBR(eq.proxima_manutencao)}.` : "Serviço registrado.");
    }
    P.redesenhar();
  }

  function abrirAtendimento(x) {
    const tipo = x.proxima_manutencao && x.proxima_manutencao <= P.somarDias(hoje(), 30) ? "preventiva" : "corretiva";
    const modelo = D("modelos").find((m) => m.ativo !== false && m.tipo === tipo);
    return P.novoProjeto({ titulo: `${tipo === "preventiva" ? "Manutenção preventiva" : "Atendimento"} — ${x.ambiente || TIPO_EQ[x.tipo]} — ${nomeCli(x.cliente_id)}`,
      cliente_id: x.cliente_id, modelo_id: modelo?.id || null });
  }

  // ---------------- aba na ficha do atendimento ----------------
  const antes = P.abasFichaExtra;
  P.abasFichaExtra = (p) => {
    const base = antes ? antes(p) : [];
    return P.segRefrig() ? [ ...base, [ "equipamentos", "❄️ Equipamentos", abaFicha ] ] : base;
  };
  function abaFicha(corpo, p) {
    const eqs = D("equipamentos").filter((x) => x.cliente_id && x.cliente_id === p.cliente_id && x.situacao === "ativo");
    const deste = D("equipamento_servicos").filter((s) => s.projeto_id === p.id);
    corpo.innerHTML = `<div class="eq-ficha">
      <div class="eq-barra"><p class="sub">${p.cliente_id ? `Aparelhos de <strong>${esc(nomeCli(p.cliente_id))}</strong>. Registre o serviço em cada aparelho atendido: entram no relatório técnico deste atendimento.` : "Escolha o cliente do atendimento para ver os aparelhos dele."}</p>
        <span class="espaco"></span>
        ${deste.length ? `<button type="button" class="botao" data-a="relatorio">🖨️ Relatório técnico (${deste.length})</button>` : ""}
        ${p.cliente_id ? `<button type="button" class="botao" data-a="plano">🖨️ Plano de manutenção</button>` : ""}
        ${pode() && p.cliente_id ? `<button type="button" class="botao-principal" data-a="novo">+ Equipamento</button>` : ""}</div>
      ${eqs.length ? `<div class="eq-lista">${eqs.map((x) => cartao(x, { naFicha: true })).join("")}</div>` : p.cliente_id ? P.vazio("Este cliente ainda não tem equipamentos cadastrados.") : ""}
    </div>`;
    corpo.onclick = (e) => acao(e, p);
  }

  // ---------------- documentos ----------------
  function relatorioTecnico(p) {
    const sv = D("equipamento_servicos").filter((s) => s.projeto_id === p.id).sort((a, b) => String(a.data).localeCompare(String(b.data)));
    const cli = p.cliente_id && P.porId("pessoas", p.cliente_id);
    const blocos = sv.map((s) => { const x = P.porId("equipamentos", s.equipamento_id) || {}; const dt = deltaT(s.medicoes);
      return `<section class="eq-doc-item"><h3>${esc(x.ambiente || TIPO_EQ[x.tipo] || "Equipamento")} — ${esc(TIPO_SV[s.tipo] || s.tipo)}</h3>
        <p class="eq-doc-sub">${esc(descEq(x))}${x.numero_serie ? " · série " + esc(x.numero_serie) : ""} · ${esc(P.dataBR(s.data))}${s.tecnico_id ? " · técnico: " + esc(P.nomeUsuario(s.tecnico_id)) : ""}</p>
        ${fmtMed(s.medicoes).length ? `<table class="eq-doc-tab"><tbody>${fmtMed(s.medicoes).map((l) => { const [ a, b ] = l.split(": "); return `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`; }).join("")}
          ${dt != null ? `<tr><td>Diferença retorno − insuflamento (ΔT)</td><td>${String(dt).replace(".", ",")} °C</td></tr>` : ""}</tbody></table>` : ""}
        ${(s.checklist || []).length ? `<ul class="eq-doc-chk">${s.checklist.map((c) => `<li>${c.ok ? "☑" : "☐"} ${esc(c.item)}</li>`).join("")}</ul>` : ""}
        ${s.defeito ? `<p><strong>Defeito:</strong> ${esc(s.defeito)}</p>` : ""}${s.solucao ? `<p><strong>Solução:</strong> ${esc(s.solucao)}</p>` : ""}
        ${s.pecas ? `<p><strong>Peças:</strong> ${esc(s.pecas)}</p>` : ""}${s.observacoes ? `<p>${esc(s.observacoes)}</p>` : ""}
        ${x.proxima_manutencao ? `<p><strong>Próxima manutenção:</strong> ${esc(P.dataBR(x.proxima_manutencao))}</p>` : ""}</section>`; }).join("");
    P.imprimir(`<div class="doc eq-doc">${P.cabecalhoDoc()}
      <h2>Relatório técnico de atendimento</h2>
      <p class="eq-doc-sub">${esc(p.codigo || "")} · ${esc(p.titulo)}<br>Cliente: ${esc(cli ? cli.nome : "—")}${cli?.observacoes ? " · " + esc(String(cli.observacoes).replace(/^Endereço:\s*/, "")) : ""}</p>
      ${blocos || "<p>Nenhum serviço registrado neste atendimento.</p>"}
      <div class="eq-doc-ass"><div>Técnico responsável</div><div>Cliente (recebi o serviço)</div></div>
      <p class="eq-doc-nota">Relatório dos serviços e medições feitos nesta data. Não substitui laudo técnico nem ART/TRT quando estes forem exigidos.</p></div>`);
  }
  // rotina sugerida por frequência (modelo de apoio; o responsável técnico ajusta)
  const ROTINA = [ [ "Mensal", "Limpar ou trocar os filtros de ar; conferir o dreno e a bandeja; observar ruído e vibração." ],
    [ "Trimestral", "Limpar a serpentina da evaporadora e a bandeja; medir temperaturas de insuflamento e retorno; medir corrente; reapertar conexões elétricas." ],
    [ "Semestral", "Limpar a condensadora; medir pressões; verificar isolamento da tubulação e sinais de vazamento; higienização completa com bactericida." ],
    [ "Anual", "Revisão geral; conferir carga de fluido, componentes elétricos (capacitor, contatora) e o estado geral do aparelho; atualizar o inventário." ] ];
  function planoManutencao(clienteId) {
    if (!clienteId) return P.toast("Escolha um cliente na lista para gerar o plano dele.");
    const cli = P.porId("pessoas", clienteId);
    const eqs = D("equipamentos").filter((x) => x.cliente_id === clienteId && x.situacao === "ativo").sort((a, b) => String(a.ambiente || "").localeCompare(String(b.ambiente || "")));
    const btu = eqs.reduce((s, x) => s + Number(x.capacidade_btu || 0), 0);
    P.imprimir(`<div class="doc eq-doc">${P.cabecalhoDoc()}
      <h2>Plano de manutenção dos equipamentos de climatização</h2>
      <p class="eq-doc-sub">Cliente: ${esc(cli?.nome || "—")}${cli?.observacoes ? " · " + esc(String(cli.observacoes).replace(/^Endereço:\s*/, "")) : ""}<br>
        ${eqs.length} aparelho${eqs.length === 1 ? "" : "s"}${btu ? ` · capacidade total ${btu.toLocaleString("pt-BR")} BTUs (${(btu / 12000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} TR)` : ""} · emitido em ${esc(P.dataBR(hoje()))}</p>
      <h3>1. Inventário</h3>
      <table class="eq-doc-tab larga"><thead><tr><th>Ambiente</th><th>Tipo / marca / modelo</th><th>BTUs</th><th>Fluido</th><th>Série</th><th>Frequência</th><th>Última</th><th>Próxima</th></tr></thead><tbody>
        ${eqs.map((x) => `<tr><td>${esc(x.ambiente || "—")}</td><td>${esc([ TIPO_EQ[x.tipo], x.marca, x.modelo ].filter(Boolean).join(" · "))}</td><td>${x.capacidade_btu ? Number(x.capacidade_btu).toLocaleString("pt-BR") : "—"}</td>
          <td>${esc(x.gas || "—")}</td><td>${esc(x.numero_serie || "—")}</td><td>${x.periodicidade_meses ? `${x.periodicidade_meses} ${x.periodicidade_meses === 1 ? "mês" : "meses"}` : "—"}</td>
          <td>${esc(x.ultima_manutencao ? P.dataBR(x.ultima_manutencao) : "—")}</td><td>${esc(x.proxima_manutencao ? P.dataBR(x.proxima_manutencao) : "—")}</td></tr>`).join("")}</tbody></table>
      <h3>2. Rotina de manutenção sugerida</h3>
      <table class="eq-doc-tab larga"><tbody>${ROTINA.map(([ f, t ]) => `<tr><td><strong>${f}</strong></td><td>${esc(t)}</td></tr>`).join("")}</tbody></table>
      <h3>3. Responsável técnico</h3>
      <table class="eq-doc-tab larga resp"><tbody><tr><td>Nome</td><td></td></tr><tr><td>Registro profissional (CREA / CFT)</td><td></td></tr><tr><td>ART / TRT nº</td><td></td></tr></tbody></table>
      <div class="eq-doc-ass"><div>Responsável técnico</div><div>${P.rot("Responsável pelo imóvel")}</div></div>
      <p class="eq-doc-nota">Modelo de apoio montado com o cadastro dos aparelhos. Em prédios públicos e de uso coletivo climatizados, a Lei 13.589/2018 exige o PMOC
        (Plano de Manutenção, Operação e Controle) com responsável técnico habilitado e ART/TRT; o conteúdo final e as frequências são definidos por esse responsável.</p></div>`);
  }

  P.pagina("equipamentos", { titulo: "Equipamentos", render: pagina });
  window.SKLEquip = { formServico, formEquip, planoManutencao, relatorioTecnico };
})();
