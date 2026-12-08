/* Imobiliária Comercial: site de imóveis comerciais.
   Os dados ficam em data/: config.json (marca, contato, categorias, regiões), imoveis.json (anúncios)
   e fotos.json (créditos das fotos). Para cadastrar, editar, desativar ou destacar um imóvel,
   altere data/imoveis.json; nenhuma mudança no código é necessária. Veja LEIA-ME.md. */
{
const app = document.getElementById("app");
let CFG, IMOVEIS, FOTOS;

/* ---------- utilitários ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const n = v => Number(v).toLocaleString("pt-BR");
const brl = v => "R$ " + n(v);
const curto = v => v >= 1e6 ? "R$ " + (v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi" : brl(v);
const norm = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const FIN = { locacao: { nome: "Locação", rota: "locacao", acao: "Alugar", titulo: "Imóveis comerciais para locação", preco: "Aluguel mensal" },
              venda:   { nome: "Venda",   rota: "venda",   acao: "Comprar", titulo: "Imóveis comerciais à venda",      preco: "Valor de venda" } };
const ICON = {
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.2-.2-.5-.3z"/></svg>'
};
/* PREVIA: com ?previa no endereço, o site mostra o rascunho salvo pelo painel (admin.html) neste navegador */
const PREVIA = /[?&]previa\b/.test(location.search);
const BLOBS = {};
const foto = (f, sm) => BLOBS[f] ? (sm && BLOBS[f].sm) || BLOBS[f].big : "img/" + (sm ? "sm/" : "") + f;
const logoSrc = p => BLOBS[String(p).replace(/^img\//, "")]?.big || p;
const credito = f => { const c = FOTOS[f]; return c ? `Foto: ${c.autor}, ${c.licenca}` : ""; };
const cat = id => CFG.categorias.find(c => c.id === id) || { id, nome: id, curto: id, singular: id, foto: "" };
const ativos = () => IMOVEIS.filter(i => i.status !== "inativo");
const porCodigo = cod => IMOVEIS.find(i => i.codigo === cod);
const zap = () => String(CFG.whatsapp || "").replace(/\D/g, "");
const waHref = msg => "https://wa.me/" + zap() + "?text=" + encodeURIComponent(msg);
const btnContato = (msg, rotulo, extra = "") => zap()
  ? `<a class="btn ${extra}" href="${esc(waHref(msg))}" target="_blank" rel="noopener">${ICON.wa}${esc(rotulo)}</a>`
  : `<span class="pending ${extra}">Contato comercial a definir</span>`;
const precoTxt = i => i.preco == null ? "Sob consulta" : i.finalidade === "locacao" ? brl(i.preco) + "/mês" : brl(i.preco);
const vagasTxt = i => i.vagas == null ? "Não se aplica" : String(i.vagas);
const msgImovel = i => `Olá! Tenho interesse no imóvel código ${i.codigo}: ${i.titulo} (${cat(i.tipo).singular.toLowerCase()} para ${FIN[i.finalidade].nome.toLowerCase()}, ${n(i.area)} m² em ${i.bairro}, ${i.cidade}). Valor: ${precoTxt(i)}.`;

/* busca por código: "1", "01" ou "001" levam ao imóvel 001, sem depender de outros filtros */
function irCodigo(raw, errEl) {
  const d = String(raw).replace(/\D/g, "");
  const show = t => { if (errEl) errEl.textContent = t; };
  if (!d) return show("Digite o código do imóvel, por exemplo 001.");
  const cod = d.padStart(3, "0");
  const i = porCodigo(cod);
  if (!i || i.status === "inativo") return show(`Nenhum imóvel ativo com o código ${cod}.`);
  show("");
  location.hash = "imovel-" + cod;
}

/* ---------- estado dos filtros (um por finalidade) ---------- */
const VAZIO = { tipo: "", regiao: "", bairro: "", amin: "", amax: "", vagas: "", ordem: "destaque" };
const F = { locacao: { ...VAZIO }, venda: { ...VAZIO } };
try { const s = JSON.parse(sessionStorage.getItem("filtros") || "{}"); for (const k of ["locacao", "venda"]) if (s[k]) Object.assign(F[k], s[k]); } catch (e) {}
const salvar = () => { try { sessionStorage.setItem("filtros", JSON.stringify(F)); } catch (e) {} };
const scrolls = {};

function filtrar(fin, f) {
  const amin = parseFloat(f.amin), amax = parseFloat(f.amax), vg = parseInt(f.vagas, 10);
  let r = ativos().filter(i => i.finalidade === fin &&
    (!f.tipo || i.tipo === f.tipo) &&
    (!f.regiao || i.regiao === f.regiao) &&
    (!f.bairro || i.bairro === f.bairro) &&
    (isNaN(amin) || i.area >= amin) &&
    (isNaN(amax) || i.area <= amax) &&
    (isNaN(vg) || (i.vagas ?? 0) >= vg));
  const p = i => i.preco ?? Infinity;
  const ord = {
    destaque: (a, b) => (b.destaque - a.destaque) || (a.status !== "disponivel") - (b.status !== "disponivel") || a.codigo.localeCompare(b.codigo),
    menor: (a, b) => p(a) - p(b), maior: (a, b) => (b.preco ?? -1) - (a.preco ?? -1),
    amaior: (a, b) => b.area - a.area, amenor: (a, b) => a.area - b.area,
    codigo: (a, b) => a.codigo.localeCompare(b.codigo)
  }[f.ordem] || (() => 0);
  return r.sort(ord);
}
const filtrosAtivos = f => ["tipo", "regiao", "bairro", "amin", "amax", "vagas"].filter(k => f[k] !== "").length;

/* ---------- componentes ---------- */
function card(i) {
  const c = cat(i.tipo);
  const href = "#imovel-" + i.codigo;
  return `<article class="card">
    <div class="ph"><img src="${esc(foto(i.fotos[0], true))}" alt="Foto ilustrativa: ${esc(i.titulo)}" loading="lazy" width="720" height="450">
      ${i.status === "reservado" ? '<span class="tag res">Reservado</span>' : ""}</div>
    <div class="body">
      <div class="meta"><span class="t">${esc(c.singular)} · ${esc(FIN[i.finalidade].nome)}</span><span class="c">Cód. ${esc(i.codigo)}</span></div>
      <h3><a href="${href}">${esc(i.titulo)}</a></h3>
      <div class="loc">${ICON.pin}<span>${esc(i.bairro)}, ${esc(i.cidade)}<br><span class="muted">${esc(i.regiao)}</span></span></div>
      <dl class="facts">
        <dt>Área</dt><dd>${n(i.area)}<small>m²</small></dd>
        <dt>Vagas</dt><dd>${i.vagas == null ? "–" : esc(i.vagas)}</dd>
        <dt class="p">${i.finalidade === "locacao" ? "Aluguel" : "Venda"}</dt>
        <dd class="p ${i.preco == null ? "sc" : ""}">${i.preco == null ? "Sob consulta" : i.finalidade === "locacao" ? curto(i.preco) + "<small>/mês</small>" : curto(i.preco)}</dd>
      </dl>
      <a class="btn ghost sm" href="${href}" tabindex="-1" aria-hidden="true">Ver detalhes</a>
    </div>
  </article>`;
}

function opt(v, rot, sel) { return `<option value="${esc(v)}"${String(v) === String(sel) ? " selected" : ""}>${esc(rot)}</option>`; }
function regioesDe(lista) { const s = new Set(lista.map(i => i.regiao)); return [...CFG.regioes.filter(r => s.has(r)), ...[...s].filter(r => !CFG.regioes.includes(r))]; }

/* ---------- páginas ---------- */
function pgInicio() {
  const at = ativos();
  const cnt = fin => at.filter(i => i.finalidade === fin).length;
  const max = CFG.destaques_na_home || 6;
  const dest = [...at.filter(i => i.destaque), ...at.filter(i => !i.destaque)].slice(0, max);
  const tipos = CFG.categorias.map(c => opt(c.id, c.nome)).join("");
  const regs = regioesDe(at).map(r => opt(r, r)).join("");
  const faixas = CFG.faixas_area.map((f, k) => opt(k, f.rotulo)).join("");
  const capa = "hero.jpg";
  app.innerHTML = `
  <section class="hero">
    <img src="${foto(capa)}" alt="Vista aérea de um centro logístico com galpões de grande porte" fetchpriority="high">
    <span class="credit">${esc(credito(capa))}</span>
    <div class="wrap">
      <h1>Imóveis comerciais para alugar e comprar</h1>
      <p class="lead">Salas e conjuntos comerciais, lojas, galpões, prédios inteiros e terrenos em São Paulo e região, com dados técnicos e valores em cada anúncio.</p>
      <div class="search" id="busca">
        <div class="search-tabs" role="group" aria-label="Finalidade">
          <button type="button" data-fin="locacao" aria-pressed="true">Alugar</button>
          <button type="button" data-fin="venda" aria-pressed="false">Comprar</button>
        </div>
        <form class="search-row" id="busca-form">
          <label class="field"><span>Tipo de imóvel</span><select id="b-tipo">${opt("", "Todos os tipos")}${tipos}</select></label>
          <label class="field"><span>Localização</span><select id="b-reg">${opt("", "Todas as regiões")}${regs}</select></label>
          <label class="field"><span>Metragem</span><select id="b-area">${opt("", "Qualquer metragem")}${faixas}</select></label>
          <button class="btn" type="submit">Buscar imóveis</button>
        </form>
        <div class="search-code">
          <span>Já tem o código do imóvel?</span>
          <form id="cod-form"><input id="cod-in" inputmode="numeric" placeholder="Ex.: 001" aria-label="Código do imóvel" autocomplete="off"><button class="btn sm" type="submit">Ir</button></form>
          <span class="err" id="cod-err" role="alert"></span>
        </div>
      </div>
    </div>
  </section>

  <section class="sec">
    <div class="wrap">
      <div class="split">
        <a class="door" href="#locacao" data-reset="locacao"><img src="${foto("sala-paulista.jpg", true)}" alt="" loading="lazy">
          <div><h3>Locação</h3><p>${cnt("locacao")} imóveis comerciais para alugar</p><span class="go">Ver imóveis para locação ${ICON.arrow}</span></div></a>
        <a class="door" href="#venda" data-reset="venda"><img src="${foto("jundiai.jpg", true)}" alt="" loading="lazy">
          <div><h3>Venda</h3><p>${cnt("venda")} imóveis comerciais à venda</p><span class="go">Ver imóveis à venda ${ICON.arrow}</span></div></a>
      </div>
    </div>
  </section>

  <section class="sec alt">
    <div class="wrap">
      <div class="sec-h"><div><h2>Imóveis em destaque</h2><p>Seleção de oportunidades para locação e venda.</p></div></div>
      <div class="grid">${dest.map(card).join("")}</div>
    </div>
  </section>

  <section class="sec">
    <div class="wrap">
      <div class="sec-h"><div><h2>Categorias de imóveis</h2><p>Escolha o tipo de imóvel e a finalidade.</p></div></div>
      <div class="cats">${CFG.categorias.map(c => {
        const l = at.filter(i => i.tipo === c.id && i.finalidade === "locacao").length;
        const v = at.filter(i => i.tipo === c.id && i.finalidade === "venda").length;
        const lk = (fin, q) => q ? `<a href="#${fin}" data-set-fin="${fin}" data-set-tipo="${esc(c.id)}">${FIN[fin].acao}<b>${q}</b></a>` : `<span class="off">${FIN[fin].acao}<span>0</span></span>`;
        return `<div class="cat"><div class="ph">${c.foto ? `<img src="${esc(foto(c.foto, true))}" alt="" loading="lazy">` : ""}</div>
          <div class="tx"><h3>${esc(c.nome)}</h3><div class="ops">${lk("locacao", l)}${lk("venda", v)}</div></div></div>`;
      }).join("")}</div>
    </div>
  </section>

  <section class="cta">
    <div class="wrap">
      <div><h2>Procurando um imóvel comercial específico?</h2><p>Conte o tipo, a região e a metragem que a sua empresa precisa. A equipe comercial indica as opções disponíveis.</p></div>
      ${zap() ? btnContato("Olá! Estou procurando um imóvel comercial.", "Falar com a equipe") : '<a class="btn" href="#contato">Entrar em contato</a>'}
    </div>
  </section>`;

  let fin = "locacao";
  const tabs = [...app.querySelectorAll("[data-fin]")];
  tabs.forEach(b => b.addEventListener("click", () => { fin = b.dataset.fin; tabs.forEach(t => t.setAttribute("aria-pressed", String(t === b))); }));
  app.querySelector("#busca-form").addEventListener("submit", e => {
    e.preventDefault();
    const fx = CFG.faixas_area[app.querySelector("#b-area").value];
    Object.assign(F[fin], VAZIO, { tipo: app.querySelector("#b-tipo").value, regiao: app.querySelector("#b-reg").value, amin: fx ? String(fx.min || "") : "", amax: fx && fx.max != null ? String(fx.max) : "" });
    salvar(); scrolls[fin] = 0; ir(fin);
  });
  app.querySelector("#cod-form").addEventListener("submit", e => { e.preventDefault(); irCodigo(app.querySelector("#cod-in").value, app.querySelector("#cod-err")); });
}

function pgLista(fin) {
  const f = F[fin];
  const base = ativos().filter(i => i.finalidade === fin);
  const regs = regioesDe(base);
  if (f.regiao && !regs.includes(f.regiao)) f.regiao = "";
  const outra = fin === "locacao" ? "venda" : "locacao";
  app.innerHTML = `
  <section class="phead"><div class="wrap">
    <nav class="crumbs" aria-label="Você está em"><a href="#inicio">Início</a><span aria-hidden="true">/</span><span>${FIN[fin].nome}</span></nav>
    <h1>${FIN[fin].titulo}</h1>
    <p>${base.length} anúncios ativos. Apenas imóveis para ${FIN[fin].nome.toLowerCase()} aparecem nesta página.</p>
    <div class="swap"><a href="#locacao" ${fin === "locacao" ? 'aria-current="page"' : ""}>Locação</a><a href="#venda" ${fin === "venda" ? 'aria-current="page"' : ""}>Venda</a></div>
  </div></section>
  <div class="wrap list">
    <aside class="filters" id="filtros" aria-label="Filtros de pesquisa">
      <div class="fsheet-head"><h2>Filtros</h2><button class="fsheet-close" type="button" id="f-close" aria-label="Fechar filtros">${ICON.x}</button></div>
      <div class="fbox">
        <form class="field" id="l-cod-form"><span>Código do imóvel</span>
          <div class="codebox"><input id="l-cod" inputmode="numeric" placeholder="Ex.: 001" autocomplete="off" aria-label="Código do imóvel"><button class="btn sm" type="submit">Ir</button></div>
          <span class="err" id="l-cod-err" role="alert"></span></form>
        <div class="sep"></div>
        <div class="fhead"><h2>Filtrar</h2><button type="button" id="f-clear">Limpar</button></div>
        <label class="field"><span>Tipo de imóvel</span><select id="f-tipo">${opt("", "Todos os tipos", f.tipo)}${CFG.categorias.map(c => opt(c.id, `${c.nome} (${base.filter(i => i.tipo === c.id).length})`, f.tipo)).join("")}</select></label>
        <label class="field"><span>Região</span><select id="f-regiao">${opt("", "Todas as regiões", f.regiao)}${regs.map(r => opt(r, r, f.regiao)).join("")}</select></label>
        <label class="field"><span>Bairro</span><select id="f-bairro"></select></label>
        <div class="field"><span>Metragem (m²)</span><div class="pair">
          <input id="f-amin" type="number" inputmode="numeric" min="0" step="10" placeholder="Mínima" aria-label="Metragem mínima em m²" value="${esc(f.amin)}">
          <input id="f-amax" type="number" inputmode="numeric" min="0" step="10" placeholder="Máxima" aria-label="Metragem máxima em m²" value="${esc(f.amax)}"></div></div>
        <label class="field"><span>Vagas de garagem</span><select id="f-vagas">${opt("", "Qualquer quantidade", f.vagas)}${[1, 2, 5, 10, 20, 50].map(v => opt(v, `${v} ou mais`, f.vagas)).join("")}</select></label>
      </div>
      <div class="fsheet-foot"><button class="btn block" type="button" id="f-done"></button></div>
    </aside>
    <div>
      <div class="rbar">
        <span class="count" id="count" aria-live="polite"></span>
        <button class="btn ghost sm fopen" type="button" id="f-open">${ICON.filter}<span>Filtros</span></button>
        <label class="field"><span>Ordenar</span><select id="f-ordem">${[["destaque", "Destaques primeiro"], ["menor", "Menor preço"], ["maior", "Maior preço"], ["amaior", "Maior área"], ["amenor", "Menor área"], ["codigo", "Código"]].map(([v, r]) => opt(v, r, f.ordem)).join("")}</select></label>
      </div>
      <div class="grid" id="res"></div>
    </div>
  </div>`;

  const $ = id => app.querySelector("#" + id);
  const bairros = () => {
    const bs = [...new Set(base.filter(i => !f.regiao || i.regiao === f.regiao).map(i => i.bairro))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    if (f.bairro && !bs.includes(f.bairro)) f.bairro = "";
    $("f-bairro").innerHTML = opt("", "Todos os bairros", f.bairro) + bs.map(b => opt(b, b, f.bairro)).join("");
  };
  const draw = () => {
    const r = filtrar(fin, f), k = filtrosAtivos(f);
    $("count").innerHTML = `<b>${r.length}</b> ${r.length === 1 ? "imóvel encontrado" : "imóveis encontrados"}`;
    $("f-open").querySelector("span").textContent = k ? `Filtros (${k})` : "Filtros";
    $("f-done").textContent = `Ver ${r.length} ${r.length === 1 ? "imóvel" : "imóveis"}`;
    $("res").innerHTML = r.length ? r.map(card).join("") :
      `<div class="empty"><b>Nenhum imóvel com esses filtros.</b><span>Amplie a metragem, troque a região ou veja os imóveis para ${FIN[outra].nome.toLowerCase()}.</span><button class="btn ghost sm" type="button" data-clear>Limpar filtros</button></div>`;
    salvar();
  };
  bairros(); draw();

  const bind = (id, key, ev = "change") => $(id).addEventListener(ev, e => { f[key] = e.target.value; if (key === "regiao") bairros(); draw(); });
  bind("f-tipo", "tipo"); bind("f-regiao", "regiao"); bind("f-bairro", "bairro"); bind("f-vagas", "vagas"); bind("f-ordem", "ordem");
  bind("f-amin", "amin", "input"); bind("f-amax", "amax", "input");
  const limpar = () => { Object.assign(f, VAZIO, { ordem: f.ordem }); pgLista(fin); };
  $("f-clear").addEventListener("click", limpar);
  $("res").addEventListener("click", e => { if (e.target.closest("[data-clear]")) limpar(); });
  $("l-cod-form").addEventListener("submit", e => { e.preventDefault(); irCodigo($("l-cod").value, $("l-cod-err")); });
  const sheet = $("filtros");
  const abrir = v => { sheet.classList.toggle("open", v); document.body.style.overflow = v ? "hidden" : ""; if (v) $("f-close").focus(); else $("f-open").focus(); };
  $("f-open").addEventListener("click", () => abrir(true));
  $("f-close").addEventListener("click", () => abrir(false));
  $("f-done").addEventListener("click", () => abrir(false));
  sheet.addEventListener("keydown", e => { if (e.key === "Escape" && sheet.classList.contains("open")) abrir(false); });
}

function pgImovel(cod) {
  const i = porCodigo(cod);
  if (!i || i.status === "inativo") {
    app.innerHTML = `<div class="wrap gone"><h1>Imóvel ${esc(cod)} não disponível</h1><p class="muted">Este anúncio foi encerrado ou o código não existe.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn" href="#locacao">Ver imóveis para locação</a><a class="btn ghost" href="#venda">Ver imóveis à venda</a></div></div>`;
    return "Imóvel não disponível";
  }
  const c = cat(i.tipo), fin = FIN[i.finalidade];
  const linhas = [];
  if (i.condominio != null) linhas.push(["Condomínio", brl(i.condominio) + "/mês"]);
  if (i.iptu != null) linhas.push(["IPTU", brl(i.iptu) + "/mês"]);
  if (i.preco != null) linhas.push(["Valor por m²", i.finalidade === "locacao" ? "R$ " + (i.preco / i.area).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "/mês" : brl(Math.round(i.preco / i.area))]);
  const spec = [["Código", i.codigo], ["Finalidade", fin.nome], ["Tipo", c.singular], ["Área total", n(i.area) + " m²"], ["Vagas de garagem", vagasTxt(i)]];
  if (i.pe_direito) spec.push(["Pé-direito", i.pe_direito]);
  (i.caracteristicas || []).forEach(x => spec.push([x.nome, x.valor]));
  const sim = ativos().filter(x => x.codigo !== i.codigo && x.finalidade === i.finalidade).sort((a, b) => (b.tipo === i.tipo) - (a.tipo === i.tipo) || (b.destaque - a.destaque)).slice(0, 3);
  const consulta = i.localizacao && i.localizacao.consulta || `${i.bairro}, ${i.cidade}`;
  const fotos = i.fotos.length ? i.fotos : [c.foto];

  app.innerHTML = `
  <div class="wrap" style="padding-top:20px">
    <nav class="crumbs" aria-label="Você está em"><a href="#inicio">Início</a><span aria-hidden="true">/</span><a href="#${fin.rota}">${fin.nome}</a><span aria-hidden="true">/</span><span>${esc(c.nome)}</span><span aria-hidden="true">/</span><span>Cód. ${esc(i.codigo)}</span></nav>
  </div>
  <div class="wrap det">
    <div class="det-gal">
      <div class="gal" id="gal">
        <div class="gal-track" id="track" tabindex="0" aria-label="Galeria de fotos, use as setas para navegar">
          ${fotos.map((f, k) => `<figure><img src="${esc(foto(f))}" alt="Foto ilustrativa ${k + 1} de ${fotos.length}: ${esc(i.titulo)}" ${k ? 'loading="lazy"' : 'fetchpriority="high"'}><span class="credit">${esc(credito(f))}</span></figure>`).join("")}
        </div>
        ${fotos.length > 1 ? `<button class="gal-nav prev" type="button" aria-label="Foto anterior">${ICON.left}</button><button class="gal-nav next" type="button" aria-label="Próxima foto">${ICON.right}</button>` : ""}
        <span class="gal-count" id="gcount">1 / ${fotos.length}</span>
      </div>
      ${fotos.length > 1 ? `<div class="thumbs">${fotos.map((f, k) => `<button type="button" data-k="${k}" aria-label="Ver foto ${k + 1}" ${k ? "" : 'aria-current="true"'}><img src="${esc(foto(f, true))}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
    </div>
    <aside class="side">
      <div class="box">
        <div class="badges"><span class="badge acc">${fin.nome}</span><span class="badge">${esc(c.singular)}</span>${i.status === "reservado" ? '<span class="badge res">Reservado</span>' : ""}<span class="badge">Cód. ${esc(i.codigo)}</span></div>
        <div><h1>${esc(i.titulo)}</h1><div class="loc" style="margin-top:10px">${ICON.pin}<span>${esc(i.bairro)}, ${esc(i.cidade)}</span></div></div>
        <dl class="price"><dt>${fin.preco}</dt><dd class="${i.preco == null ? "sc" : ""}">${precoTxt(i)}</dd></dl>
        ${linhas.length ? `<dl class="rows">${linhas.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>` : ""}
        <dl class="kf"><div><dt>Área total</dt><dd>${n(i.area)} m²</dd></div><div><dt>Vagas</dt><dd>${i.vagas == null ? "–" : esc(i.vagas)}</dd></div><div><dt>Pé-direito</dt><dd>${esc(i.pe_direito || "–")}</dd></div></dl>
        ${i.status === "reservado" ? '<p class="muted" style="font-size:14px">Imóvel com proposta em andamento. Fale com a equipe para entrar na fila de interesse.</p>' : ""}
        <div class="acts">
          ${btnContato(msgImovel(i), "Falar sobre este imóvel", "block")}
          <a class="btn ghost block" href="#contato" data-cod="${esc(i.codigo)}">Enviar mensagem</a>
          <button class="textbtn" type="button" id="copy">Copiar link deste imóvel</button>
        </div>
        <p class="muted" style="font-size:13px">Anúncio demonstrativo. Valores, dados técnicos e fotos ilustrativos.</p>
      </div>
    </aside>
    <div class="det-info">
      <section class="dsec"><h2>Descrição</h2><p class="txt">${esc(i.descricao)}</p></section>
      <section class="dsec"><h2>Características</h2>
        <table class="spec"><tbody>${spec.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table></section>
      <section class="dsec"><h2>Localização</h2>
        <div class="mapbox"><div><b>${esc(i.bairro)}, ${esc(i.cidade)}</b><span class="muted">${esc(i.regiao)}. O endereço exato é informado pela equipe comercial.</span></div>
          <a class="btn ghost sm" href="https://www.openstreetmap.org/search?query=${encodeURIComponent(consulta)}" target="_blank" rel="noopener">Ver região no mapa</a></div></section>
    </div>
  </div>
  ${sim.length ? `<section class="sec alt"><div class="wrap"><div class="sec-h"><div><h2>Outros imóveis para ${fin.nome.toLowerCase()}</h2></div><a class="link" href="#${fin.rota}">Ver todos</a></div><div class="grid">${sim.map(card).join("")}</div></div></section>` : ""}`;

  /* galeria: rolagem nativa com encaixe, setas, miniaturas e teclado */
  const track = app.querySelector("#track"), total = fotos.length;
  const prev = app.querySelector(".gal-nav.prev"), next = app.querySelector(".gal-nav.next");
  const thumbs = [...app.querySelectorAll(".thumbs button")];
  const atual = () => Math.round(track.scrollLeft / track.clientWidth);
  const goTo = k => track.scrollTo({ left: Math.max(0, Math.min(total - 1, k)) * track.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  const sync = () => { const k = atual(); app.querySelector("#gcount").textContent = `${k + 1} / ${total}`; if (prev) { prev.disabled = k === 0; next.disabled = k === total - 1; } thumbs.forEach((t, j) => t.setAttribute("aria-current", String(j === k))); };
  track.addEventListener("scroll", () => requestAnimationFrame(sync), { passive: true });
  if (prev) { prev.addEventListener("click", () => goTo(atual() - 1)); next.addEventListener("click", () => goTo(atual() + 1)); }
  thumbs.forEach(t => t.addEventListener("click", () => goTo(+t.dataset.k)));
  track.addEventListener("keydown", e => { if (e.key === "ArrowRight") { e.preventDefault(); goTo(atual() + 1); } if (e.key === "ArrowLeft") { e.preventDefault(); goTo(atual() - 1); } });
  sync();

  app.querySelector("#copy").addEventListener("click", async e => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(location.href); b.textContent = "Link copiado"; }
    catch (err) { b.textContent = "Não foi possível copiar. Use o endereço da barra do navegador."; }
  });
  return `${i.titulo} (Cód. ${i.codigo})`;
}

function pgContato() {
  const ct = CFG.contato || {}, sb = CFG.sobre || {};
  const linha = (rot, v, href) => `<div><dt>${rot}</dt>${v ? `<dd>${href ? `<a href="${esc(href)}">${esc(v)}</a>` : esc(v)}</dd>` : '<dd class="na">A definir</dd>'}</div>`;
  const pre = pendenteCod; pendenteCod = "";
  app.innerHTML = `
  <section class="phead"><div class="wrap">
    <nav class="crumbs" aria-label="Você está em"><a href="#inicio">Início</a><span aria-hidden="true">/</span><span>Contato e sobre</span></nav>
    <h1>Contato e sobre a empresa</h1>
    <p>Atendimento para locação e venda de imóveis comerciais.</p>
  </div></section>
  <div class="wrap about">
    <div>
      <section><h2>Sobre a ${esc(CFG.marca)}</h2>
        ${sb.apresentacao ? `<p class="txt">${esc(sb.apresentacao)}</p>` : '<p class="ph-text">Espaço reservado para a apresentação da empresa. O texto será incluído quando for definido.</p>'}</section>
      <section style="margin-top:32px"><h2>Atuação</h2>
        ${sb.atuacao ? `<p>${esc(sb.atuacao)}</p>` : '<p class="ph-text">Descrição da atuação a definir.</p>'}
        <p class="muted" style="margin-top:10px">Categorias atendidas: ${CFG.categorias.map(c => esc(c.nome.toLowerCase())).join(", ")}.</p></section>
      <section style="margin-top:32px"><h2>Informações de contato</h2>
        <dl class="clist">${linha("WhatsApp", zap() ? "+" + zap() : "", zap() ? waHref("Olá!") : "")}${linha("Telefone", ct.telefone, ct.telefone ? "tel:" + ct.telefone.replace(/[^\d+]/g, "") : "")}${linha("E-mail", ct.email, ct.email ? "mailto:" + ct.email : "")}${linha("Endereço", ct.endereco)}${linha("Horário", ct.horario)}</dl>
        ${zap() ? `<div style="margin-top:18px">${btnContato("Olá! Gostaria de informações sobre imóveis comerciais.", "Chamar no WhatsApp")}</div>` : ""}</section>
    </div>
    <div class="box">
      <h2 style="font-size:24px">Envie sua mensagem</h2>
      <form class="form" id="cform" novalidate>
        <label class="field"><span>Nome *</span><input id="c-nome" autocomplete="name" required></label>
        <label class="field"><span>Empresa</span><input id="c-emp" autocomplete="organization"></label>
        <div class="pair">
          <label class="field"><span>Telefone ou WhatsApp *</span><input id="c-tel" type="tel" autocomplete="tel" required></label>
          <label class="field"><span>E-mail</span><input id="c-mail" type="email" autocomplete="email"></label>
        </div>
        <div class="pair">
          <label class="field"><span>Interesse</span><select id="c-fin">${opt("", "Locação ou venda")}${opt("Locação", "Locação")}${opt("Venda", "Venda")}</select></label>
          <label class="field"><span>Código do imóvel</span><input id="c-cod" inputmode="numeric" placeholder="Opcional" value="${esc(pre)}"></label>
        </div>
        <label class="field"><span>Mensagem *</span><textarea id="c-msg" required>${pre ? esc(`Gostaria de mais informações sobre o imóvel código ${pre}.`) : ""}</textarea></label>
        <span class="err" id="c-err" role="alert"></span>
        <button class="btn" type="submit">Preparar mensagem</button>
        <div id="c-out"></div>
      </form>
    </div>
  </div>`;
  const $ = id => app.querySelector("#" + id);
  $("cform").addEventListener("submit", e => {
    e.preventDefault();
    const v = k => $(k).value.trim();
    if (!v("c-nome") || !v("c-tel") || !v("c-msg")) { $("c-err").textContent = "Preencha nome, telefone e mensagem."; return; }
    $("c-err").textContent = "";
    const cod = v("c-cod").replace(/\D/g, "");
    const txt = [`Nome: ${v("c-nome")}`, v("c-emp") && `Empresa: ${v("c-emp")}`, `Telefone: ${v("c-tel")}`, v("c-mail") && `E-mail: ${v("c-mail")}`,
      v("c-fin") && `Interesse: ${v("c-fin")}`, cod && `Imóvel: código ${cod.padStart(3, "0")}`, "", v("c-msg")].filter(x => x !== "" && x !== false && x != null).join("\n");
    $("c-out").innerHTML = zap()
      ? `<div class="notice ok"><span>Mensagem pronta. Toque no botão para enviá-la pelo WhatsApp da equipe comercial.</span>${btnContato(txt, "Enviar pelo WhatsApp")}</div>`
      : `<div class="notice"><span><b>Mensagem não enviada.</b> O canal de atendimento ainda não foi configurado. Você pode copiar o texto para enviar depois.</span><button class="btn ghost sm" type="button" id="c-copy">Copiar mensagem</button></div>`;
    const cp = $("c-copy");
    if (cp) cp.addEventListener("click", async () => { try { await navigator.clipboard.writeText(txt); cp.textContent = "Mensagem copiada"; } catch (err) { cp.textContent = "Não foi possível copiar"; } });
  });
  return "Contato e sobre";
}

/* ---------- rodapé ---------- */
function rodape() {
  const ct = CFG.contato || {};
  const usados = new Set(["hero.jpg", ...CFG.categorias.map(c => c.foto), ...IMOVEIS.flatMap(i => i.fotos)]);
  document.getElementById("foot").innerHTML = `
  <div class="wrap foot-in">
    <div><a class="brand" href="#inicio">${CFG.logo ? `<img src="${esc(logoSrc(CFG.logo))}" alt="${esc(CFG.marca)}">` : `<i aria-hidden="true"></i><span>${esc(CFG.marca)}</span>`}</a>
      <p class="about-t">${esc((CFG.sobre && CFG.sobre.atuacao) || "")}</p></div>
    <div><h3>Imóveis</h3><ul><li><a href="#locacao" data-reset="locacao">Locação</a></li><li><a href="#venda" data-reset="venda">Venda</a></li><li><a href="#inicio">Busca por código</a></li></ul></div>
    <div><h3>Categorias</h3><ul>${CFG.categorias.map(c => `<li><a href="#locacao" data-set-fin="locacao" data-set-tipo="${esc(c.id)}">${esc(c.nome)}</a></li>`).join("")}</ul></div>
    <div><h3>Contato</h3><ul><li><a href="#contato">Contato e sobre</a></li>
      <li class="muted">${zap() ? "WhatsApp +" + esc(zap()) : "WhatsApp a definir"}</li>
      <li class="muted">${ct.email ? esc(ct.email) : "E-mail a definir"}</li></ul></div>
  </div>
  <div class="wrap foot-bot">
    <span>© ${new Date().getFullYear()} ${esc(CFG.marca)}. Site demonstrativo: imóveis, valores, dados técnicos e fotos são ilustrativos e não representam ofertas reais.</span>
    <details><summary>Créditos das fotos (Wikimedia Commons)</summary><p>${[...usados].filter(f => FOTOS[f]).map(f => `<a href="${esc(FOTOS[f].fonte)}" target="_blank" rel="noopener">${esc(FOTOS[f].autor)}</a> (${esc(FOTOS[f].licenca)})`).join("; ")}.</p></details>
  </div>`;
}

/* ---------- navegação ---------- */
let pendenteCod = "";
let rotaAtual = "";
function ir(r) { if (location.hash.slice(1) === r) render(); else location.hash = r; }

function render() {
  const h = location.hash.slice(1) || "inicio";
  if (["locacao", "venda"].includes(rotaAtual)) scrolls[rotaAtual] = scrollY;
  let titulo, nav = h, restore = 0;
  const m = h.match(/^imovel-(\d+)$/);
  if (m) { titulo = pgImovel(m[1].padStart(3, "0")); const i = porCodigo(m[1].padStart(3, "0")); nav = i ? i.finalidade : ""; }
  else if (h === "locacao" || h === "venda") { pgLista(h); titulo = FIN[h].titulo; restore = scrolls[h] || 0; }
  else if (h === "contato") { titulo = pgContato(); }
  else { pgInicio(); titulo = ""; nav = "inicio"; }
  rotaAtual = h;
  document.title = titulo ? `${titulo} | ${CFG.marca}` : `${CFG.marca} | Imóveis comerciais para locação e venda`;
  document.querySelectorAll("[data-nav]").forEach(a => { if (a.dataset.nav === nav) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  menu(false);
  window.scrollTo(0, restore);
  if (!restore) app.focus({ preventScroll: true });
}

/* links que pré-definem filtros (categorias, "Locação", "Venda") */
document.addEventListener("click", e => {
  const a = e.target.closest("a");
  if (!a) return;
  if (a.dataset.setFin) { Object.assign(F[a.dataset.setFin], VAZIO, { tipo: a.dataset.setTipo || "" }); salvar(); scrolls[a.dataset.setFin] = 0; e.preventDefault(); ir(a.dataset.setFin); }
  else if (a.dataset.reset) { scrolls[a.dataset.reset] = 0; }
  if (a.dataset.cod) pendenteCod = a.dataset.cod;
});

const mbtn = document.getElementById("menu-btn"), mnav = document.getElementById("menu");
function menu(v) { mnav.classList.toggle("open", v); mbtn.setAttribute("aria-expanded", String(v)); }
mbtn.addEventListener("click", () => menu(!mnav.classList.contains("open")));
document.addEventListener("keydown", e => { if (e.key === "Escape") menu(false); });

/* ---------- carga dos dados ---------- */
const get = p => fetch(p, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(p); return r.json(); });
const rascunho = () => !PREVIA ? Promise.resolve(null) : new Promise(res => {
  const rq = indexedDB.open("imob-painel", 1);
  rq.onupgradeneeded = () => rq.result.createObjectStore("kv");
  rq.onerror = () => res(null);
  rq.onsuccess = () => { const g = rq.result.transaction("kv").objectStore("kv").get("rascunho"); g.onsuccess = () => res(g.result || null); g.onerror = () => res(null); };
});
Promise.all([get("data/config.json"), get("data/imoveis.json"), get("data/fotos.json"), rascunho()]).then(([c, im, fo, r]) => {
  if (r) {
    c = r.config; im = r.imoveis; fo = r.fotos || fo;
    for (const [f, b] of Object.entries(r.novas || {})) BLOBS[f] = { big: URL.createObjectURL(b.big), sm: b.sm ? URL.createObjectURL(b.sm) : "" };
  }
  if (PREVIA) document.body.insertAdjacentHTML("beforeend", `<div class="previa" role="status">${r ? "Pré-visualização do rascunho do painel. Estas alterações ainda não estão publicadas." : "Não há rascunho do painel neste navegador. Você está vendo o site publicado."} <a href="admin.html#publicar">Voltar ao painel</a></div>`);
  CFG = c; FOTOS = fo;
  IMOVEIS = im.map(i => ({ ...i, codigo: String(i.codigo).padStart(3, "0"), fotos: i.fotos || [], destaque: !!i.destaque, status: i.status || "disponivel" }));
  const dup = IMOVEIS.map(i => i.codigo).filter((c, k, a) => a.indexOf(c) !== k);
  if (dup.length) console.warn("Códigos repetidos em data/imoveis.json:", dup);
  document.querySelectorAll("[data-brand]").forEach(el => el.textContent = CFG.marca);
  if (CFG.logo) document.getElementById("brand").innerHTML = `<img src="${esc(logoSrc(CFG.logo))}" alt="${esc(CFG.marca)}">`;
  rodape();
  window.addEventListener("hashchange", render);
  render();
}).catch(err => {
  app.innerHTML = `<div class="wrap gone"><h1>Não foi possível carregar os imóveis</h1><p class="muted">Atualize a página. Se o problema continuar, verifique os arquivos da pasta data.</p></div>`;
  console.error(err);
});
}
