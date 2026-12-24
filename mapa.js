// SKL Processos — Mapa: localização e perímetro (KML/KMZ) de cada imóvel, mapa de satélite com todos os imóveis e rota
// para o campo. O arquivo é lido no próprio aparelho (rural.js); no banco fica só a geometria (GeoJSON) e o ponto.
(() => {
  "use strict";
  const P = window.SKLProc; const { esc } = P;
  const R = () => window.SKLRural;
  const CORES = { ativo: "#d9a21b", concluido: "#4f7a35", outro: "#8a8f86" };

  function camadas(L, mapa) {
    const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Esri" });
    const ruas = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" });
    acompanhar(L, mapa, { "Satélite": sat, "Ruas": ruas });
    sat.addTo(mapa);
    L.control.layers({ "Satélite": sat, "Ruas": ruas }, null, { position: "topright" }).addTo(mapa);
  }
  // Mostra o estado do fundo do mapa: carregando → (some quando pronto) → falhou, com "Tentar de novo" e a outra camada.
  // Os marcadores e o perímetro não dependem disso: continuam no lugar com ou sem a imagem.
  const ESPERA = 15000; // sem nenhuma imagem depois disso, trata como falha (rede muito lenta ou bloqueada)
  function acompanhar(L, mapa, bases) {
    const aviso = L.control({ position: "topright" }); let caixa = null; let ativa = null; let ok = 0, falhas = 0, relogio = null;
    aviso.onAdd = () => { caixa = L.DomUtil.create("div", "mapa-aviso"); caixa.setAttribute("role", "status"); L.DomEvent.disableClickPropagation(caixa); return caixa; };
    aviso.addTo(mapa);
    const nomeDe = (c) => Object.keys(bases).find((n) => bases[n] === c); const outra = () => Object.keys(bases).find((n) => bases[n] !== ativa);
    const mostrar = (estado) => {
      if (!caixa) return; caixa.hidden = estado === "pronto"; caixa.className = "mapa-aviso " + estado;
      if (estado === "carregando") caixa.textContent = `Carregando o mapa (${nomeDe(ativa)})…`;
      else if (estado !== "pronto") caixa.innerHTML = `<span>${estado === "parcial" ? "Parte da imagem do mapa não carregou." : `A imagem de ${esc(nomeDe(ativa))} não carregou. Os pontos continuam certos.`}</span>
        <button type="button" class="botao pequeno" data-m="de-novo">Tentar de novo</button><button type="button" class="botao pequeno" data-m="outra">Usar ${esc(outra())}</button>`;
    };
    const comecar = () => { ok = 0; falhas = 0; mostrar("carregando"); clearTimeout(relogio); relogio = setTimeout(() => { if (!ok) mostrar("falhou"); }, ESPERA); };
    const terminar = () => { clearTimeout(relogio); mostrar(!falhas ? "pronto" : ok ? "parcial" : "falhou"); };
    for (const c of Object.values(bases)) {
      c.on("loading", () => { ativa = c; comecar(); });
      c.on("tileload", () => { ok++; if (caixa?.classList.contains("falhou")) mostrar("carregando"); });
      c.on("tileerror", () => { falhas++; });
      c.on("load", () => { if (ativa === c) terminar(); });
    }
    caixa.addEventListener("click", (e) => {
      const b = e.target.closest("[data-m]"); if (!b || !ativa) return;
      if (b.dataset.m === "de-novo") { comecar(); ativa.redraw(); return; }
      const nova = bases[outra()]; mapa.removeLayer(ativa); nova.addTo(mapa);
    });
    mapa.on("unload", () => { clearTimeout(relogio); caixa = null; });
  }
  const pontoDe = (i) => {
    if (i.latitude != null && i.longitude != null) return { lat: Number(i.latitude), lng: Number(i.longitude) };
    return i.perimetro && R() ? R().centro(i.perimetro) : null;
  };
  const rota = (pt) => `https://www.google.com/maps/dir/?api=1&destination=${pt.lat},${pt.lng}&travelmode=driving`;
  const situacaoDoImovel = (i) => {
    const procs = (P.dados.projeto_imoveis || []).filter((x) => x.imovel_id === i.id).map((x) => P.porId("projetos", x.projeto_id)).filter(Boolean);
    return procs.some((p) => p.situacao === "ativo") ? "ativo" : procs.length ? "concluido" : "outro";
  };

  // ---------------- ficha do imóvel ----------------
  let mapaFicha = null;
  P.extImovel = (i) => {
    if (!P.funcao("mapa")) return "";
    const pode = P.pode("editar_processos"); const pt = pontoDe(i);
    const areaKml = i.perimetro && R() ? R().areaM2(i.perimetro) : 0;
    return `<div class="cartao"><div class="cartao-cab"><h3>📍 Localização e perímetro</h3>
        <div class="acoes">${pode ? `<label class="botao pequeno">Importar KML/KMZ<input type="file" id="kmlArquivo" accept=".kml,.kmz,application/vnd.google-earth.kml+xml,application/vnd.google-earth.kmz" hidden></label>
          <button type="button" class="botao pequeno" data-a="marcarPonto">Marcar no mapa</button>` : ""}
          ${pt ? `<a class="botao pequeno" href="${rota(pt)}" target="_blank" rel="noopener">🧭 Ir pelo Google Maps</a>` : ""}
          ${i.perimetro ? `<button type="button" class="link-botao" data-a="baixarKml">baixar KML</button>` : ""}
          ${pode && (pt || i.perimetro) ? `<button type="button" class="link-botao" data-a="limparLocal">tirar</button>` : ""}</div></div>
      ${pt || i.perimetro ? `<div id="mapaImovel" class="mapa-ficha"></div>
        <p class="sub">${pt ? `Ponto: ${P.numero(pt.lat, 6)}, ${P.numero(pt.lng, 6)}` : ""}${areaKml ? ` · Área do perímetro: <strong>${esc(P.numero(areaKml / 10000, 4))} ha</strong>${i.area_valor ? ` (cadastro: ${esc(P.area(i.area_valor, i.area_unidade))})` : ""}` : ""}</p>`
        : `<p class="ajuda">Sem localização. Importe o perímetro (KML ou KMZ do Google Earth, do GPS ou do SIGEF) ou marque o ponto no mapa.</p><div id="mapaImovel" class="mapa-ficha" hidden></div>`}</div>`;
  };
  P.posImovel = (el, i) => {
    if (!P.funcao("mapa") || !window.L) return;
    const caixa = el.querySelector("#mapaImovel"); if (!caixa || caixa.hidden) { ligarArquivo(el, i); return; }
    if (mapaFicha) { mapaFicha.remove(); mapaFicha = null; }
    const L = window.L; mapaFicha = L.map(caixa, { zoomControl: true }); camadas(L, mapaFicha);
    // o mapa precisa ter posição antes de receber a camada (senão o Leaflet falha ao desenhar o polígono)
    let limites = null; const pt = pontoDe(i);
    const contorno = i.perimetro ? R().camada(L, i.perimetro) : null;
    if (contorno) limites = contorno.getBounds();
    if (limites && limites.isValid()) mapaFicha.fitBounds(limites, { padding: [ 20, 20 ] }); else { limites = null; if (pt) mapaFicha.setView([ pt.lat, pt.lng ], 15); }
    if (contorno && limites) contorno.addTo(mapaFicha);
    if (pt) L.circleMarker([ pt.lat, pt.lng ], { radius: 7, color: "#fff", weight: 2, fillColor: "#d9a21b", fillOpacity: 1 }).addTo(mapaFicha);
    const enquadrar = () => { if (!mapaFicha) return; mapaFicha.invalidateSize(); if (limites) mapaFicha.fitBounds(limites, { padding: [ 20, 20 ] }); else if (pt) mapaFicha.setView([ pt.lat, pt.lng ], 15); };
    enquadrar(); setTimeout(enquadrar, 120); setTimeout(enquadrar, 600);
    ligarArquivo(el, i);
  };
  function ligarArquivo(el, i) {
    const inp = el.querySelector("#kmlArquivo"); if (!inp) return;
    inp.onchange = async () => {
      const f = inp.files?.[0]; if (!f) return;
      try {
        const g = await R().lerArquivo(f);
        const c = R().centro(g); const ha = R().areaM2(g) / 10000;
        let msg = `Perímetro lido: ${P.numero(ha, 4)} ha.`;
        const dados = { id: i.id, version: i.version, perimetro: g, latitude: c?.lat ?? null, longitude: c?.lng ?? null };
        if (!i.area_valor && confirm(`${msg}\n\nUsar essa área no cadastro do imóvel?`)) { dados.area_valor = Math.round(ha * 10000) / 10000; dados.area_unidade = "ha"; msg = ""; }
        await P.salvar("imoveis", dados);
        P.toast("Perímetro salvo." + (msg ? " " + msg : "")); P.redesenhar();
      } catch (err) { P.toast("Não deu para ler o arquivo: " + P.msgErro(err), 7000); }
    };
  }
  async function marcarPonto(i) {
    const d = document.createElement("dialog"); d.className = "form-dialog";
    d.innerHTML = `<div class="form-corpo"><header><h2>Marcar o ponto do imóvel</h2><p class="ajuda">Toque no mapa onde fica o imóvel (a sede ou a entrada). Use a busca do mapa de satélite aproximando com os dedos.</p></header>
      <div id="mapaMarcar" class="mapa-marcar"></div><p class="sub" id="pontoTxt">Nenhum ponto escolhido.</p>
      <footer><span class="espaco"></span><button type="button" class="botao" data-f="cancelar">Cancelar</button><button type="button" class="botao-principal" data-f="salvar" disabled>Salvar ponto</button></footer></div>`;
    document.body.appendChild(d); d.addEventListener("close", () => d.remove()); d.showModal();
    const L = window.L; const m = L.map(d.querySelector("#mapaMarcar")); camadas(L, m);
    const atual = pontoDe(i); const base = atual || centroPadrao();
    m.setView([ base.lat, base.lng ], atual ? 15 : 10); setTimeout(() => m.invalidateSize(), 80);
    let marca = atual ? L.marker([ atual.lat, atual.lng ]).addTo(m) : null; let escolhido = null;
    m.on("click", (e) => { escolhido = e.latlng; if (marca) marca.setLatLng(e.latlng); else marca = L.marker(e.latlng).addTo(m);
      d.querySelector("#pontoTxt").textContent = `Ponto: ${P.numero(e.latlng.lat, 6)}, ${P.numero(e.latlng.lng, 6)}`; d.querySelector("[data-f=salvar]").disabled = false; });
    d.querySelector("[data-f=cancelar]").onclick = () => d.close();
    d.querySelector("[data-f=salvar]").onclick = async () => {
      try { await P.salvar("imoveis", { id: i.id, version: i.version, latitude: escolhido.lat, longitude: escolhido.lng }); d.close(); P.toast("Ponto salvo."); P.redesenhar(); }
      catch (err) { P.toast(P.msgErro(err)); }
    };
  }
  function centroPadrao() {
    const pts = (P.dados.imoveis || []).map(pontoDe).filter(Boolean);
    if (pts.length) return { lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length, lng: pts.reduce((s, p) => s + p.lng, 0) / pts.length };
    return { lat: -16.47, lng: -54.64 }; // Rondonópolis-MT
  }
  P.acaoImovel = async (e, i) => {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "marcarPonto") { marcarPonto(i); return true; }
    if (a === "baixarKml") { R().baixarKml({ nome: i.denominacao, perimetro: i.perimetro }); return true; }
    if (a === "limparLocal") {
      if (confirm("Tirar a localização e o perímetro deste imóvel?")) { await P.salvar("imoveis", { id: i.id, version: i.version, latitude: null, longitude: null, perimetro: null }); P.redesenhar(); }
      return true;
    }
    return false;
  };

  // ---------------- página Mapa (todos os imóveis) ----------------
  let mapaGeral = null; let filtro = "ativos";
  function render(el) {
    const imvs = (P.dados.imoveis || []);
    const com = imvs.filter((i) => pontoDe(i));
    const lista = com.filter((i) => filtro === "todos" || (filtro === "ativos" ? situacaoDoImovel(i) === "ativo" : P.contem(i.tipo, filtro)));
    el.innerHTML = `<div class="barra-filtros"><select id="mapaFiltro">${[ [ "ativos", "Com processo em andamento" ], [ "todos", "Todos os imóveis" ], [ "rural", "Só rurais" ], [ "urbano", "Só urbanos" ] ]
        .map(([ v, t ]) => `<option value="${v}" ${v === filtro ? "selected" : ""}>${t}</option>`).join("")}</select>
      <span class="sub">${lista.length} no mapa${imvs.length - com.length ? ` · ${imvs.length - com.length} imóve${imvs.length - com.length > 1 ? "is" : "l"} sem localização (importe o KML na ficha do imóvel)` : ""}</span></div>
      <div id="mapaGeral" class="mapa-geral"></div>
      <p class="legenda-mapa"><span class="ponto ativo"></span>Processo em andamento <span class="ponto concluido"></span>Só processos concluídos <span class="ponto outro"></span>Sem processo</p>`;
    el.querySelector("#mapaFiltro").onchange = (e) => { filtro = e.target.value; render(el); };
    if (!window.L) { el.querySelector("#mapaGeral").innerHTML = P.vazio("O mapa não abriu neste aparelho. Recarregue a página."); return; }
    if (mapaGeral) { mapaGeral.remove(); mapaGeral = null; }
    const L = window.L; mapaGeral = L.map(el.querySelector("#mapaGeral")); camadas(L, mapaGeral);
    const grupo = L.featureGroup(); // entra no mapa só depois de o mapa ter posição
    for (const i of lista) {
      const sit = situacaoDoImovel(i); const cor = CORES[sit]; const pt = pontoDe(i);
      const procs = (P.dados.projeto_imoveis || []).filter((x) => x.imovel_id === i.id).map((x) => P.porId("projetos", x.projeto_id)).filter(Boolean);
      const html = `<strong>${esc(i.denominacao)}</strong><br><small>${esc([ i.municipio, i.uf ].filter(Boolean).join("/"))}</small>
        ${procs.length ? `<ul class="popup-procs">${procs.map((p) => `<li>${esc(p.codigo)} · ${esc(p.titulo)} <em>(${esc(P.R.sitProjeto[p.situacao])})</em></li>`).join("")}</ul>` : ""}
        <p><a href="#" data-imovel-mapa="${i.id}">Abrir ficha</a> · <a href="${rota(pt)}" target="_blank" rel="noopener">Ir pelo Google Maps</a></p>`;
      if (i.perimetro) R().camada(L, i.perimetro, { color: cor, fillColor: cor, interactive: true }).bindPopup(html).addTo(grupo);
      L.circleMarker([ pt.lat, pt.lng ], { radius: 7, color: "#fff", weight: 2, fillColor: cor, fillOpacity: 1 }).bindPopup(html).addTo(grupo);
    }
    if (lista.length) mapaGeral.fitBounds(grupo.getBounds(), { padding: [ 30, 30 ], maxZoom: 15 });
    else { const c = centroPadrao(); mapaGeral.setView([ c.lat, c.lng ], 8); }
    grupo.addTo(mapaGeral);
    const este = mapaGeral; for (const ms of [ 80, 600 ]) setTimeout(() => mapaGeral === este && este.invalidateSize(), ms);
    el.onclick = (e) => { const a = e.target.closest("[data-imovel-mapa]"); if (a) { e.preventDefault(); P.abrirImovel(a.dataset.imovelMapa); } };
  }
  P.pagina("mapa", { titulo: "Mapa", render });
})();
