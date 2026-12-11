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
/* valores em milhão com até 2 casas: R$ 2.350.000 vira "R$ 2,35 mi", nunca arredondado para cima */
const curto = v => v >= 1e6 ? "R$ " + (Math.floor(v / 1e4) / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " mi" : brl(v);
const norm = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const FIN = { locacao: { nome: "Locação", rota: "locacao", titulo: "Imóveis comerciais para locação", preco: "Aluguel mensal", faixa: "Aluguel mensal (R$)" },
              venda:   { nome: "Venda",   rota: "venda",   titulo: "Imóveis comerciais à venda",      preco: "Valor de venda", faixa: "Valor de venda (R$)" } };
const plural = (q, um, varios) => `${q} ${q === 1 ? um : varios}`;
const ICON = {
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  hash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 4 7 20M17 4l-2 16M4 9h16M3 15h16"/></svg>',
  filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.2-.2-.5-.3z"/></svg>'
};
/* PREVIA: com ?previa no endereço, o site mostra o rascunho salvo pelo painel (admin.html) neste navegador */
const PREVIA = /[?&]previa\b/.test(location.search);
const BLOBS = {};
const foto = (f, sm) => BLOBS[f] ? (sm && BLOBS[f].sm) || BLOBS[f].big : "img/" + (sm ? "sm/" : "") + f;
const logoSrc = p => BLOBS[String(p).replace(/^img\//, "")]?.big || p;
/* símbolo da Veltron: três blocos com respiro constante, vetorizado do logo do painel (04_Design/2026-12-11_logo-veltron_v01) */
const simbolo = (id, cls = "mk") => `<svg class="${cls}" viewBox="0 0 610 689" aria-hidden="true"><path d="M195 0H610V212H373V163H195Z M0 181H355V333H192V591H0Z M210 477H610V689H210Z"/></svg>`;
const credito = f => { const c = FOTOS[f]; return c ? `Foto: ${c.autor}, ${c.licenca}` : ""; };
const cat = id => CFG.categorias.find(c => c.id === id) || { id, nome: id, curto: id, singular: id, foto: "" };
const ativos = () => IMOVEIS.filter(i => i.status !== "inativo");
const porCodigo = cod => IMOVEIS.find(i => i.codigo === cod);
const zap = () => String(CFG.whatsapp || "").replace(/\D/g, "");
/* número para exibir: 5511966128283 vira (11) 96612-8283 */
const zapTxt = () => { const n = zap().replace(/^55(?=\d{10,11}$)/, ""); return n.length === 11 ? `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}` : n.length === 10 ? `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}` : "+" + zap(); };
const waHref = msg => "https://wa.me/" + zap() + "?text=" + encodeURIComponent(msg);
/* WhatsApp só aparece quando configurado; sem ele, toda ação de contato leva ao formulário (que envia pelo Netlify Forms) */
const btnZap = (msg, rotulo, extra = "") => `<a class="btn ${extra}" href="${esc(waHref(msg))}" target="_blank" rel="noopener">${ICON.wa}${esc(rotulo)}</a>`;
const btnForm = (rotulo, extra = "", i = null) => `<a class="btn ${extra}" href="#contato"${i ? ` data-cod="${esc(i.codigo)}" data-fin="${esc(i.finalidade)}"` : ""}>${esc(rotulo)}</a>`;
const precoTxt = i => i.preco == null ? "Sob consulta" : i.finalidade === "locacao" ? brl(i.preco) + "/mês" : brl(i.preco);

/* dados principais por tipo de imóvel: o que quem procura aquele tipo compara primeiro */
const carac = (i, nome) => (i.caracteristicas || []).find(x => norm(x.nome) === norm(nome))?.valor;
const enxuto = v => String(v).split(/[,(]/)[0].replace(/\s+livres?$/i, "").trim();
const FATOS = { galpoes: ["pe", "Docas"], terrenos: ["Frente", "Zoneamento"], salas: ["vagas", "Andar"], lojas: ["Frente", "pe"], predios: ["Pavimentos", "vagas"] };
function fatos(i) {
  const val = k => k === "pe" ? (i.pe_direito ? ["Pé-direito", i.pe_direito] : null)
    : k === "vagas" ? (i.vagas != null ? ["Vagas", String(i.vagas)] : null)
    : (carac(i, k) ? [k, carac(i, k)] : null);
  const lista = [], vistos = new Set();
  for (const f of [...(FATOS[i.tipo] || []), "vagas", "pe"].map(val)) if (f && !vistos.has(f[0])) { vistos.add(f[0]); lista.push([f[0], enxuto(f[1])]); }
  return lista.slice(0, 2);
}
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

/* ---------- estado dos filtros (um por finalidade) ----------
   Os filtros ficam no endereço (#locacao?tipo=galpoes&amin=5000): dá para compartilhar a busca
   e o botão Voltar do navegador devolve a lista como estava. */
const VAZIO = { tipo: "", regiao: "", bairro: "", amin: "", amax: "", pmin: "", pmax: "", pe: "", vagas: "", ordem: "destaque" };
const CHAVES = ["tipo", "regiao", "bairro", "amin", "amax", "pmin", "pmax", "pe", "vagas"];
const F = { locacao: { ...VAZIO }, venda: { ...VAZIO } };
const scrolls = {};
const paraHash = (fin, f) => {
  const q = new URLSearchParams();
  CHAVES.forEach(k => { if (f[k] !== "") q.set(k, f[k]); });
  if (f.ordem && f.ordem !== "destaque") q.set("ordem", f.ordem);
  const s = q.toString();
  return "#" + fin + (s ? "?" + s : "");
};
const doHash = (fin, qs) => { const q = new URLSearchParams(qs); const f = { ...VAZIO }; [...CHAVES, "ordem"].forEach(k => { if (q.has(k)) f[k] = q.get(k); }); F[fin] = f; };
const num = v => parseFloat(String(v ?? "").replace(",", "."));
const faixa = (a, b) => { a = num(a); b = num(b); return !isNaN(a) && !isNaN(b) && a > b ? [b, a] : [a, b]; };
const peNum = i => num(i.pe_direito);

function filtrar(fin, f) {
  const [amin, amax] = faixa(f.amin, f.amax), [pmin, pmax] = faixa(f.pmin, f.pmax), vg = parseInt(f.vagas, 10), pe = num(f.pe);
  let r = ativos().filter(i => i.finalidade === fin &&
    (!f.tipo || i.tipo === f.tipo) &&
    (!f.regiao || i.regiao === f.regiao) &&
    (!f.bairro || i.bairro === f.bairro) &&
    (isNaN(amin) || i.area >= amin) &&
    (isNaN(amax) || i.area <= amax) &&
    (isNaN(pmin) || (i.preco != null && i.preco >= pmin)) &&
    (isNaN(pmax) || (i.preco != null && i.preco <= pmax)) &&
    (isNaN(pe) || peNum(i) >= pe) &&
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
const filtrosAtivos = f => CHAVES.filter(k => f[k] !== "").length;

/* filtros ativos como etiquetas removíveis acima dos resultados */
function etiquetas(fin, f) {
  const out = [];
  const m2 = v => n(v) + " m²";
  if (f.tipo) out.push([["tipo"], cat(f.tipo).nome]);
  if (f.regiao) out.push([["regiao", "bairro"], f.regiao]);
  if (f.bairro) out.push([["bairro"], f.bairro]);
  const [amin, amax] = faixa(f.amin, f.amax);
  if (!isNaN(amin) || !isNaN(amax)) out.push([["amin", "amax"], !isNaN(amin) && !isNaN(amax) ? `${n(amin)} a ${m2(amax)}` : !isNaN(amin) ? `A partir de ${m2(amin)}` : `Até ${m2(amax)}`]);
  const [pmin, pmax] = faixa(f.pmin, f.pmax), mes = fin === "locacao" ? "/mês" : "";
  if (!isNaN(pmin) || !isNaN(pmax)) out.push([["pmin", "pmax"], !isNaN(pmin) && !isNaN(pmax) ? `${brl(pmin)} a ${brl(pmax)}${mes}` : !isNaN(pmin) ? `A partir de ${brl(pmin)}${mes}` : `Até ${brl(pmax)}${mes}`]);
  if (f.pe) out.push([["pe"], `Pé-direito a partir de ${n(num(f.pe))} m`]);
  if (f.vagas) out.push([["vagas"], `${f.vagas} ou mais vagas`]);
  return out;
}

/* ---------- componentes ---------- */
/* ícones da linha de dados do card, um por dado */
const FICON = {
  "Área": '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  "Pé-direito": '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>',
  "Vagas": '<path d="M5 16V11l2-5h10l2 5v5M5 16h14M5 16v2M19 16v2"/><circle cx="8" cy="13.5" r=".6"/><circle cx="16" cy="13.5" r=".6"/>',
  "Docas": '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.5"/><circle cx="17" cy="17.5" r="1.5"/>',
  "Frente": '<path d="M3 9h18v6H3zM7 9v3M11 9v3M15 9v3M19 9v3"/>',
  "Andar": '<path d="M12 3 3 8l9 5 9-5zM3 13l9 5 9-5"/>',
  "Pavimentos": '<path d="M12 3 3 8l9 5 9-5zM3 13l9 5 9-5"/>',
  "Zoneamento": '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/>'
};
const ficon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FICON[k] || FICON["Área"]}</svg>`;

function card(i) {
  const c = cat(i.tipo);
  const href = "#imovel-" + i.codigo;
  const dados = [["Área", `${n(i.area)}<small>m²</small>`], ...fatos(i).map(([k, v]) => [k, esc(v)])];
  const preco = i.preco == null ? "Sob consulta" : i.finalidade === "locacao" ? curto(i.preco) + "<small>/mês</small>" : curto(i.preco);
  return `<article class="card">
    <div class="ph"><img src="${esc(foto(i.fotos[0], true))}" alt="Foto ilustrativa: ${esc(i.titulo)}" loading="lazy" width="720" height="450">
      ${i.status === "reservado" ? '<span class="tag res">Reservado</span>' : ""}<span class="go-ic" aria-hidden="true">${ICON.arrow}</span></div>
    <div class="body">
      <div class="meta"><span class="t">${esc(c.singular)} · ${esc(FIN[i.finalidade].nome)}</span><span class="c">Cód. ${esc(i.codigo)}</span></div>
      <h3><a href="${href}">${esc(i.titulo)}</a></h3>
      <div class="card-row">
        <div class="loc">${ICON.pin}<span>${esc(i.bairro)}, ${esc(i.cidade)}${norm(i.regiao) !== norm(i.cidade) ? `<br><span class="muted">${esc(i.regiao)}</span>` : ""}</span></div>
        <p class="pbadge ${i.preco == null ? "sc" : ""}"><span class="sr">${i.finalidade === "locacao" ? "Aluguel" : "Venda"}: </span>${preco}</p>
      </div>
      <dl class="facts">${dados.map(([k, v]) => `<div>${ficon(k)}<dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl>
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
  const capa = "capa-torre.jpg";
  app.innerHTML = `
  <section class="hero">
    <div class="hero-stage">
      <img src="${foto(capa)}" alt="Edifício comercial de vidro iluminado ao entardecer" fetchpriority="high" width="1800" height="1200">
      <div class="wrap hero-tx">
        <p class="eyebrow">Imóveis comerciais · Locação e venda</p>
        <h1>Espaços para fazer negócios.</h1>
        <p class="lead">Salas e conjuntos comerciais, lojas, galpões, prédios inteiros e terrenos em São Paulo e região, com dados técnicos e valores em cada anúncio.</p>
      </div>
      <span class="credit">${esc(credito(capa))}</span>
    </div>
    <div class="wrap">
      <div class="search" id="busca">
        <div class="search-head">
          <div class="search-tabs" role="group" aria-label="Finalidade">
            <button type="button" data-fin="locacao" aria-pressed="true">Locação <span class="n">${cnt("locacao")}</span></button>
            <button type="button" data-fin="venda" aria-pressed="false">Venda <span class="n">${cnt("venda")}</span></button>
          </div>
          <div class="search-code">
            <label for="cod-in">Tem o código?</label>
            <form id="cod-form"><input id="cod-in" inputmode="numeric" placeholder="Ex.: 004" autocomplete="off" aria-describedby="cod-err"><button type="submit" aria-label="Ver imóvel pelo código">${ICON.arrow}</button></form>
            <span class="err" id="cod-err" role="alert"></span>
          </div>
        </div>
        <form class="search-row" id="busca-form">
          <label class="field"><span>Tipo de imóvel</span><select id="b-tipo">${opt("", "Todos os tipos")}${tipos}</select></label>
          <label class="field"><span>Localização</span><select id="b-reg">${opt("", "Todas as regiões")}${regs}</select></label>
          <label class="field"><span>Metragem</span><select id="b-area">${opt("", "Qualquer metragem")}${faixas}</select></label>
          <button class="btn" type="submit">Buscar imóveis</button>
        </form>
      </div>
    </div>
  </section>

  <section class="sec">
    <div class="wrap">
      <div class="split">
        <a class="door sign" href="#locacao" data-reset="locacao"><img src="${foto("placa-veltron.jpg")}" alt="" loading="lazy">
          <div><h2>Locação</h2><p>${plural(cnt("locacao"), "imóvel comercial", "imóveis comerciais")} para locação</p><span class="go">Ver imóveis para locação ${ICON.arrow}</span></div></a>
        <a class="door" href="#venda" data-reset="venda"><img src="${foto("torre-venda.jpg", true)}" alt="" loading="lazy">
          <div><h2>Venda</h2><p>${plural(cnt("venda"), "imóvel comercial", "imóveis comerciais")} à venda</p><span class="go">Ver imóveis à venda ${ICON.arrow}</span></div></a>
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
        const lk = (fin, q) => q
          ? `<a href="#${fin}" data-set-fin="${fin}" data-set-tipo="${esc(c.id)}" aria-label="${esc(c.nome)} para ${FIN[fin].nome.toLowerCase()}: ${plural(q, "imóvel", "imóveis")}">${FIN[fin].nome}<b>${q}</b></a>`
          : `<span class="off">${FIN[fin].nome}<span aria-label="nenhum imóvel">0</span></span>`;
        return `<div class="cat"><div class="ph">${c.foto ? `<img src="${esc(foto(c.foto, true))}" alt="" loading="lazy">` : ""}</div>
          <div class="tx"><h3>${esc(c.nome)}</h3><div class="ops">${lk("locacao", l)}${lk("venda", v)}</div></div></div>`;
      }).join("")}</div>
    </div>
  </section>

  <section class="cta">
    ${simbolo("mk-cta", "cta-mk")}
    <div class="wrap">
      <div><h2>Procurando um imóvel comercial específico?</h2><p>Conte o tipo, a região e a metragem que a sua empresa precisa. A equipe comercial indica as opções disponíveis.</p></div>
      ${zap() ? btnZap("Olá! Estou procurando um imóvel comercial.", "Falar com a equipe", "inv") : btnForm("Pedir uma busca sob medida", "inv")}
    </div>
  </section>`;

  let fin = "locacao";
  const tabs = [...app.querySelectorAll("[data-fin]")];
  tabs.forEach(b => b.addEventListener("click", () => { fin = b.dataset.fin; tabs.forEach(t => t.setAttribute("aria-pressed", String(t === b))); }));
  app.querySelector("#busca-form").addEventListener("submit", e => {
    e.preventDefault();
    const fx = CFG.faixas_area[app.querySelector("#b-area").value];
    F[fin] = { ...VAZIO, tipo: app.querySelector("#b-tipo").value, regiao: app.querySelector("#b-reg").value, amin: fx ? String(fx.min || "") : "", amax: fx && fx.max != null ? String(fx.max) : "" };
    scrolls[fin] = 0; location.hash = paraHash(fin, F[fin]).slice(1);
  });
  app.querySelector("#cod-form").addEventListener("submit", e => { e.preventDefault(); irCodigo(app.querySelector("#cod-in").value, app.querySelector("#cod-err")); });
}

function pgLista(fin) {
  const f = F[fin];
  const base = ativos().filter(i => i.finalidade === fin);
  const regs = regioesDe(base);
  if (f.regiao && !regs.includes(f.regiao)) f.regiao = "";
  const outra = fin === "locacao" ? "venda" : "locacao";
  /* faixa de preço: limites tirados dos anúncios desta finalidade, com passo redondo */
  const precos = base.map(i => i.preco).filter(v => v != null);
  let pr = null;
  if (precos.length > 1 && Math.min(...precos) < Math.max(...precos)) {
    const bruto = (Math.max(...precos) - Math.min(...precos)) / 60;
    const step = [100, 500, 1000, 5000, 10000, 50000, 100000, 500000, 1e6].find(s => s >= bruto) || 1e6;
    pr = { step, lo: Math.floor(Math.min(...precos) / step) * step, hi: Math.ceil(Math.max(...precos) / step) * step };
  }
  app.innerHTML = `
  <section class="phead"><div class="wrap">
    <nav class="crumbs" aria-label="Você está em"><a href="#inicio">Início</a><span aria-hidden="true">/</span><span>${FIN[fin].nome}</span></nav>
    <h1>${FIN[fin].titulo}</h1>
    <p>${plural(base.length, "anúncio ativo", "anúncios ativos")}. Apenas imóveis para ${FIN[fin].nome.toLowerCase()} aparecem nesta página.</p>
    <nav class="swap" aria-label="Finalidade"><a href="#locacao" data-reset="locacao" ${fin === "locacao" ? 'aria-current="page"' : ""}>Locação</a><a href="#venda" data-reset="venda" ${fin === "venda" ? 'aria-current="page"' : ""}>Venda</a></nav>
  </div></section>
  <div class="wrap list">
    <aside class="filters" id="filtros" aria-label="Filtros de pesquisa">
      <div class="fsheet-head"><h2>Filtros</h2><button class="fsheet-close" type="button" id="f-close" aria-label="Fechar filtros">${ICON.x}</button></div>
      <div class="fbox">
        <div class="fhead"><h2>Filtrar</h2><button type="button" id="f-clear">Limpar tudo</button></div>
        <fieldset class="field opts" id="f-tipo"><legend>Tipo de imóvel</legend>
          ${[["", "Todos os tipos", base.length], ...CFG.categorias.map(c => [c.id, c.nome, base.filter(i => i.tipo === c.id).length])].map(([v, rot, q]) =>
            `<label class="opt${q ? "" : " off"}"><input type="radio" name="f-tipo" value="${esc(v)}"${v === f.tipo ? " checked" : ""}${q || v === f.tipo ? "" : " disabled"}><span>${esc(rot)}</span><small>${q}</small></label>`).join("")}
        </fieldset>
        <label class="field"><span>Região</span><select id="f-regiao">${opt("", "Todas as regiões", f.regiao)}${regs.map(r => opt(r, r, f.regiao)).join("")}</select></label>
        <label class="field"><span>Bairro</span><select id="f-bairro"></select></label>
        <div class="field"><span>Metragem (m²)</span><div class="pair">
          <input id="f-amin" type="number" inputmode="numeric" min="0" step="10" placeholder="Mínima" aria-label="Metragem mínima em m²" value="${esc(f.amin)}">
          <input id="f-amax" type="number" inputmode="numeric" min="0" step="10" placeholder="Máxima" aria-label="Metragem máxima em m²" value="${esc(f.amax)}"></div></div>
        ${pr ? `<div class="field prange"><div class="prange-h"><span>${FIN[fin].preco}</span><button type="button" class="textbtn" id="p-clear" hidden>Limpar</button></div>
          <p class="rval" id="p-val" aria-hidden="true"></p>
          <div class="range" id="p-range">
            <input id="f-pmin" type="range" min="${pr.lo}" max="${pr.hi}" step="${pr.step}" aria-label="${FIN[fin].preco}, mínimo">
            <input id="f-pmax" type="range" min="${pr.lo}" max="${pr.hi}" step="${pr.step}" aria-label="${FIN[fin].preco}, máximo">
          </div>
          <div class="ticks" aria-hidden="true"><span>${curto(pr.lo)}</span><span>${curto(pr.hi)}</span></div>
          <small class="muted" id="p-note" hidden>Imóveis com valor sob consulta não aparecem quando há faixa de valor.</small></div>` : ""}
        <label class="field" id="pe-field" ${f.tipo === "galpoes" ? "" : "hidden"}><span>Pé-direito mínimo</span><select id="f-pe">${opt("", "Qualquer altura", f.pe)}${[6, 8, 10, 12].map(v => opt(v, `${v} m ou mais`, f.pe)).join("")}</select></label>
        <label class="field"><span>Vagas de garagem</span><select id="f-vagas">${opt("", "Qualquer quantidade", f.vagas)}${[1, 2, 5, 10, 20, 50].map(v => opt(v, `${v} ou mais`, f.vagas)).join("")}</select></label>
      </div>
      <div class="fsheet-foot"><button class="btn block" type="button" id="f-done"></button></div>
    </aside>
    <div>
      <h2 class="sr">Resultados</h2>
      <div class="rbar">
        <span class="count" id="count" aria-live="polite" tabindex="-1"></span>
        <button class="btn ghost sm fopen" type="button" id="f-open">${ICON.filter}<span>Filtros</span></button>
        <label class="field"><span>Ordenar</span><select id="f-ordem">${[["destaque", "Destaques primeiro"], ["menor", "Menor preço"], ["maior", "Maior preço"], ["amaior", "Maior área"], ["amenor", "Menor área"], ["codigo", "Código"]].map(([v, r]) => opt(v, r, f.ordem)).join("")}</select></label>
      </div>
      <div class="chips" id="chips" hidden></div>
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
    $("f-done").textContent = `Ver ${plural(r.length, "imóvel", "imóveis")}`;
    const et = etiquetas(fin, f);
    $("chips").hidden = !et.length;
    $("chips").innerHTML = et.map(([, rot], j) => `<button type="button" class="chip" data-chip="${j}" aria-label="Remover filtro: ${esc(rot)}">${esc(rot)}${ICON.x}</button>`).join("")
      + (et.length > 1 ? `<button type="button" class="textbtn" data-clear>Limpar tudo</button>` : "");
    if (pr) $("p-note").hidden = f.pmin === "" && f.pmax === "";
    let vazio = "";
    if (!r.length) {
      const q = filtrar(outra, f).length;
      vazio = `<div class="empty"><b>Nenhum imóvel para ${FIN[fin].nome.toLowerCase()} com esses filtros.</b>
        <span>Amplie a metragem ou a faixa de valor, ou troque a região.</span>
        <div class="empty-acts"><button class="btn ghost sm" type="button" data-clear>Limpar filtros</button>
          ${q ? `<a class="btn ghost sm" href="${esc(paraHash(outra, f))}">Ver ${plural(q, "imóvel", "imóveis")} para ${FIN[outra].nome.toLowerCase()}</a>` : ""}</div>
        <span>Não encontrou? <a class="link" href="#contato">Peça à equipe uma busca sob medida</a>.</span></div>`;
    }
    $("res").innerHTML = r.length ? r.map(card).join("") : vazio;
    history.replaceState(null, "", paraHash(fin, f));
  };
  /* controle deslizante de preço: nas pontas, o filtro fica vazio (sem limite) */
  const mes = fin === "locacao" ? "/mês" : "";
  const pSync = () => {
    if (!pr) return;
    const a = $("f-pmin"), b = $("f-pmax"), cl = v => Math.max(pr.lo, Math.min(pr.hi, v));
    let [x, y] = faixa(f.pmin, f.pmax);
    x = isNaN(x) ? pr.lo : cl(x); y = isNaN(y) ? pr.hi : cl(y);
    a.value = x; b.value = y;
    a.style.zIndex = x > (pr.lo + pr.hi) / 2 ? 3 : 1;
    const pc = v => ((v - pr.lo) / (pr.hi - pr.lo) * 100).toFixed(2) + "%";
    $("p-range").style.setProperty("--a", pc(x)); $("p-range").style.setProperty("--b", pc(y));
    $("p-val").innerHTML = x === pr.lo && y === pr.hi ? `Qualquer valor` : `<b>${curto(x)}</b> – <b>${curto(y)}</b>${mes ? `<small>${mes}</small>` : ""}`;
    a.setAttribute("aria-valuetext", (x === pr.lo ? "Sem mínimo" : curto(x) + mes)); b.setAttribute("aria-valuetext", (y === pr.hi ? "Sem máximo" : curto(y) + mes));
    $("p-clear").hidden = f.pmin === "" && f.pmax === "";
  };
  bairros(); pSync(); draw();

  const bind = (id, key, ev = "change") => $(id).addEventListener(ev, e => {
    f[key] = e.target.value;
    if (key === "regiao") bairros();
    if (key === "tipo") { $("pe-field").hidden = f.tipo !== "galpoes"; if (f.tipo !== "galpoes") { f.pe = ""; $("f-pe").value = ""; } }
    draw();
  });
  bind("f-tipo", "tipo"); bind("f-regiao", "regiao"); bind("f-bairro", "bairro"); bind("f-vagas", "vagas"); bind("f-ordem", "ordem"); bind("f-pe", "pe");
  bind("f-amin", "amin", "input"); bind("f-amax", "amax", "input");
  if (pr) {
    const pMove = e => {
      let x = +$("f-pmin").value, y = +$("f-pmax").value;
      if (x > y) { if (e.target.id === "f-pmin") x = y; else y = x; }
      f.pmin = x <= pr.lo ? "" : String(x); f.pmax = y >= pr.hi ? "" : String(y);
      pSync(); draw();
    };
    $("f-pmin").addEventListener("input", pMove); $("f-pmax").addEventListener("input", pMove);
    $("p-clear").addEventListener("click", () => { f.pmin = ""; f.pmax = ""; pSync(); draw(); $("f-pmin").focus(); });
  }
  const limpar = () => { Object.assign(f, VAZIO, { ordem: f.ordem }); pgLista(fin); $("count").focus(); };
  $("f-clear").addEventListener("click", limpar);
  $("res").addEventListener("click", e => { if (e.target.closest("[data-clear]")) limpar(); });
  $("chips").addEventListener("click", e => {
    if (e.target.closest("[data-clear]")) return limpar();
    const b = e.target.closest("[data-chip]"); if (!b) return;
    etiquetas(fin, f)[+b.dataset.chip][0].forEach(k => { f[k] = ""; });
    pgLista(fin); $("count").focus();
  });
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
    app.innerHTML = `<div class="wrap gone"><h1>Imóvel ${esc(cod)} não disponível</h1><p class="muted">Este anúncio foi encerrado ou o código não existe. Confira o código ou procure pela lista.</p>
      <form class="codebox" id="g-cod-form"><label class="sr" for="g-cod">Código do imóvel</label><input id="g-cod" inputmode="numeric" placeholder="Outro código, ex.: 004" autocomplete="off" aria-describedby="g-cod-err"><button class="btn" type="submit">Ver imóvel</button></form>
      <span class="err" id="g-cod-err" role="alert"></span>
      <div class="gone-acts"><a class="btn ghost" href="#locacao" data-reset="locacao">Ver imóveis para locação</a><a class="btn ghost" href="#venda" data-reset="venda">Ver imóveis à venda</a></div></div>`;
    app.querySelector("#g-cod-form").addEventListener("submit", e => { e.preventDefault(); irCodigo(app.querySelector("#g-cod").value, app.querySelector("#g-cod-err")); });
    return "Imóvel não disponível";
  }
  const c = cat(i.tipo), fin = FIN[i.finalidade];
  const linhas = [];
  if (i.condominio != null) linhas.push(["Condomínio", brl(i.condominio) + "/mês"]);
  if (i.iptu != null) linhas.push(["IPTU", brl(i.iptu) + "/mês"]);
  if (i.finalidade === "locacao" && i.preco != null && linhas.length) linhas.push(["Custo mensal total", brl(i.preco + (i.condominio || 0) + (i.iptu || 0)) + "/mês", "tot"]);
  if (i.preco != null) linhas.push(["Valor por m²", i.finalidade === "locacao"
    ? "R$ " + (i.preco / i.area).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "/mês"
    : brl(Math.round(i.preco / i.area))]);
  const spec = [["Código", i.codigo], ["Finalidade", fin.nome], ["Tipo", c.singular], ["Área total", n(i.area) + " m²"]];
  if (i.vagas != null) spec.push(["Vagas de garagem", String(i.vagas)]);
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
          ${fotos.map((f, k) => `<figure style="background-image:url('${esc(foto(f, true))}')"><img src="${esc(foto(f))}" alt="Foto ilustrativa ${k + 1} de ${fotos.length}: ${esc(i.titulo)}" ${k ? 'loading="lazy"' : 'fetchpriority="high"'}><span class="credit">${esc(credito(f))}</span></figure>`).join("")}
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
        ${linhas.length ? `<dl class="rows">${linhas.map(([k, v, cl]) => `<div${cl ? ` class="${cl}"` : ""}><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>` : ""}
        <dl class="kf"><div><dt>Área total</dt><dd>${n(i.area)} m²</dd></div>${fatos(i).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        ${i.status === "reservado" ? '<p class="note-res">Imóvel com proposta em andamento. Fale com a equipe para entrar na fila de interesse.</p>' : ""}
        <div class="acts">
          ${zap() ? btnZap(msgImovel(i), "Falar pelo WhatsApp", "block") + btnForm("Enviar mensagem", "ghost block", i) : btnForm("Enviar mensagem sobre este imóvel", "block", i)}
          <button class="textbtn" type="button" id="copy">Copiar link deste imóvel</button>
        </div>
        <p class="fine">Anúncio demonstrativo. Valores, dados técnicos e fotos ilustrativos.</p>
      </div>
    </aside>
    <div class="det-info">
      <section class="dsec"><h2>Descrição</h2><p class="txt">${esc(i.descricao)}</p></section>
      <section class="dsec"><h2>Características</h2>
        <table class="spec"><tbody>${spec.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table></section>
      <section class="dsec"><h2>Localização</h2>
        <div class="mapbox"><div><b>${esc(i.bairro)}, ${esc(i.cidade)}</b>${norm(i.regiao) !== norm(i.cidade) ? `<span class="muted">Região: ${esc(i.regiao)}</span>` : ""}<span class="muted">O endereço exato é informado pela equipe comercial.</span></div>
          <a class="btn ghost sm" href="https://www.openstreetmap.org/search?query=${encodeURIComponent(consulta)}" target="_blank" rel="noopener">Ver região no mapa</a></div></section>
    </div>
  </div>
  ${sim.length ? `<section class="sec alt"><div class="wrap"><div class="sec-h"><div><h2>Outros imóveis para ${fin.nome.toLowerCase()}</h2></div><a class="link" href="#${fin.rota}" data-reset="${fin.rota}">Ver todos</a></div><div class="grid">${sim.map(card).join("")}</div></div></section>` : ""}
  <div class="stick" role="region" aria-label="Contato rápido">
    <div><span>${fin.preco}</span><b>${precoTxt(i)}</b></div>
    ${zap() ? btnZap(msgImovel(i), "WhatsApp") : btnForm("Enviar mensagem", "", i)}
  </div>`;
  document.body.classList.add("has-stick");

  /* galeria: rolagem nativa com encaixe, setas, miniaturas e teclado */
  const track = app.querySelector("#track"), total = fotos.length;
  const prev = app.querySelector(".gal-nav.prev"), next = app.querySelector(".gal-nav.next");
  const thumbs = [...app.querySelectorAll(".thumbs button")];
  const atual = () => Math.round(track.scrollLeft / track.clientWidth);
  const goTo = k => track.scrollTo({ left: Math.max(0, Math.min(total - 1, k)) * track.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  const tbar = app.querySelector(".thumbs");
  let ult = -1;
  const sync = () => {
    const k = atual(); if (k === ult) return; ult = k;
    app.querySelector("#gcount").textContent = `${k + 1} / ${total}`;
    if (prev) { prev.disabled = k === 0; next.disabled = k === total - 1; }
    thumbs.forEach((t, j) => t.setAttribute("aria-current", String(j === k)));
    /* mantém a miniatura ativa visível sem rolar a página */
    const t = thumbs[k];
    if (t && tbar) { const l = t.offsetLeft, w = t.offsetWidth; if (l < tbar.scrollLeft || l + w > tbar.scrollLeft + tbar.clientWidth) tbar.scrollTo({ left: l - (tbar.clientWidth - w) / 2, behavior: "smooth" }); }
  };
  track.addEventListener("scroll", () => requestAnimationFrame(sync), { passive: true });
  /* arrastar com o mouse, como no toque do celular */
  let sx = null, sl = 0, moveu = false;
  track.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse" || e.button !== 0 || total < 2) return; sx = e.clientX; sl = track.scrollLeft; moveu = false; });
  track.addEventListener("pointermove", e => {
    if (sx == null) return;
    const dx = e.clientX - sx;
    if (!moveu && Math.abs(dx) > 4) { moveu = true; track.setPointerCapture(e.pointerId); track.classList.add("drag"); }
    if (moveu) track.scrollLeft = sl - dx;
  });
  const soltar = e => {
    if (sx == null) return;
    const dx = e.clientX - sx; sx = null;
    if (!moveu) return;
    track.classList.remove("drag");
    const k = Math.round(sl / track.clientWidth);
    goTo(Math.abs(dx) > 50 ? k + (dx < 0 ? 1 : -1) : k);
  };
  track.addEventListener("pointerup", soltar); track.addEventListener("pointercancel", soltar);
  track.addEventListener("dragstart", e => e.preventDefault());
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
  /* só aparecem os dados preenchidos em data/config.json; nada de "a definir" para o visitante */
  const linhas = [
    ["WhatsApp", zap() ? zapTxt() : "", zap() ? waHref("Olá!") : ""],
    ["Telefone", ct.telefone, ct.telefone ? "tel:" + ct.telefone.replace(/[^\d+]/g, "") : ""],
    ["E-mail", ct.email, ct.email ? "mailto:" + ct.email : ""],
    ["Endereço", ct.endereco], ["Horário", ct.horario], ["CRECI", CFG.creci]
  ].filter(([, v]) => v);
  const pre = pendente; pendente = { cod: "", fin: "" };
  const atuacao = sb.atuacao || `Locação e venda de ${CFG.categorias.map(c => c.nome.toLowerCase()).join(", ")}.`;
  const finPre = pre.fin && FIN[pre.fin] ? FIN[pre.fin].nome : "";
  app.innerHTML = `
  <section class="phead"><div class="wrap">
    <nav class="crumbs" aria-label="Você está em"><a href="#inicio">Início</a><span aria-hidden="true">/</span><span>Contato</span></nav>
    <h1>Fale com a equipe comercial</h1>
    <p>Pergunte sobre um imóvel específico ou conte o que a sua empresa procura.</p>
  </div></section>
  <div class="wrap about">
    <div class="box form-box">
      <h2>Envie sua mensagem</h2>
      <form class="form" id="cform" novalidate>
        <label class="field"><span>Nome *</span><input id="c-nome" autocomplete="name" required aria-describedby="e-nome"><small class="ferr" id="e-nome"></small></label>
        <label class="field"><span>Empresa</span><input id="c-emp" autocomplete="organization"></label>
        <div class="pair">
          <label class="field"><span>Telefone ou WhatsApp *</span><input id="c-tel" type="tel" autocomplete="tel" required aria-describedby="e-tel"><small class="ferr" id="e-tel"></small></label>
          <label class="field"><span>E-mail</span><input id="c-mail" type="email" autocomplete="email" aria-describedby="e-mail"><small class="ferr" id="e-mail"></small></label>
        </div>
        <div class="pair">
          <label class="field"><span>Interesse</span><select id="c-fin">${opt("", "Escolha", finPre)}${opt("Locação", "Locação", finPre)}${opt("Venda", "Venda", finPre)}</select></label>
          <label class="field"><span>Código do imóvel</span><input id="c-cod" inputmode="numeric" placeholder="Opcional" value="${esc(pre.cod)}"></label>
        </div>
        <label class="field"><span>Mensagem *</span><textarea id="c-msg" required aria-describedby="e-msg">${pre.cod ? esc(`Gostaria de mais informações sobre o imóvel código ${pre.cod}.`) : ""}</textarea><small class="ferr" id="e-msg"></small></label>
        <button class="btn" type="submit" id="c-send">Enviar mensagem</button>
        <p class="fine">* Campos obrigatórios.</p>
      </form>
      <div id="c-out" role="status"></div>
    </div>
    <div class="about-info">
      <section><h2 class="about-lead">${esc(atuacao)}</h2>
        <p class="txt muted">Conte o tipo de imóvel, a região e a metragem. A equipe comercial responde com as opções disponíveis.</p></section>
      ${linhas.length ? `<section><h2 class="sr">Informações de contato</h2>
        <dl class="cgrid">${linhas.map(([rot, v, href]) => `<div${rot === "Endereço" ? ' class="wide"' : ""}><dt>${rot}</dt><dd>${href ? `<a href="${esc(href)}">${esc(v)}</a>` : esc(v)}</dd></div>`).join("")}</dl>
        ${zap() ? `<div class="mt">${btnZap("Olá! Gostaria de informações sobre imóveis comerciais.", "Chamar no WhatsApp")}</div>` : ""}</section>` : ""}
      ${sb.apresentacao ? `<section class="about-sobre"><h2>Sobre a ${esc(CFG.marca)}</h2><p class="txt">${esc(sb.apresentacao)}</p></section>` : ""}
    </div>
  </div>`;
  const $ = id => app.querySelector("#" + id);
  const form = $("cform");
  const obrig = { "c-nome": "Informe seu nome.", "c-tel": "Informe um telefone ou WhatsApp para a equipe retornar.", "c-msg": "Escreva sua mensagem." };
  const marcar = (id, msg) => {
    const el = $(id);
    el.setAttribute("aria-invalid", msg ? "true" : "false");
    el.closest(".field").classList.toggle("bad", !!msg);
    $(el.getAttribute("aria-describedby")).textContent = msg || "";
  };
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const v = k => $(k).value.trim();
    const erros = [];
    for (const [id, msg] of Object.entries(obrig)) { const bad = !v(id); marcar(id, bad ? msg : ""); if (bad) erros.push(id); }
    const mailBad = v("c-mail") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("c-mail"));
    marcar("c-mail", mailBad ? "Confira o e-mail: falta o @ ou o domínio." : "");
    if (mailBad) erros.push("c-mail");
    if (erros.length) { $(erros[0]).focus(); return; }

    const cod = v("c-cod").replace(/\D/g, "");
    const dados = { nome: v("c-nome"), empresa: v("c-emp"), telefone: v("c-tel"), email: v("c-mail"), interesse: v("c-fin"), codigo: cod ? cod.padStart(3, "0") : "", mensagem: v("c-msg") };
    const txt = [`Nome: ${dados.nome}`, dados.empresa && `Empresa: ${dados.empresa}`, `Telefone: ${dados.telefone}`, dados.email && `E-mail: ${dados.email}`,
      dados.interesse && `Interesse: ${dados.interesse}`, dados.codigo && `Imóvel: código ${dados.codigo}`, "", dados.mensagem].filter(x => x !== "" && x !== false && x != null).join("\n");
    const btn = $("c-send");
    btn.disabled = true; btn.textContent = "Enviando…"; $("c-out").innerHTML = "";
    try {
      /* Netlify Forms: o formulário "contato" está declarado em index.html */
      const r = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ "form-name": "contato", "bot-field": "", ...dados }).toString() });
      if (!r.ok) throw new Error("HTTP " + r.status);
      form.hidden = true;
      $("c-out").innerHTML = `<div class="notice ok" tabindex="-1"><b>Mensagem enviada.</b><span>A equipe comercial vai responder pelo telefone${dados.email ? " ou e-mail" : ""} que você informou.</span>
        ${zap() ? btnZap(txt, "Continuar pelo WhatsApp", "ghost sm") : ""}<button class="textbtn" type="button" id="c-nova">Enviar outra mensagem</button></div>`;
      $("c-out").firstElementChild.focus();
      $("c-nova").addEventListener("click", () => { form.reset(); form.hidden = false; $("c-out").innerHTML = ""; $("c-nome").focus(); });
    } catch (err) {
      console.error(err);
      btn.disabled = false; btn.textContent = "Enviar mensagem";
      $("c-out").innerHTML = `<div class="notice bad"><b>Não foi possível enviar agora.</b><span>Verifique a conexão e tente de novo.${zap() ? " Você também pode mandar a mensagem pelo WhatsApp." : " Se preferir, copie a mensagem para enviar depois."}</span>
        ${zap() ? btnZap(txt, "Enviar pelo WhatsApp", "sm") : `<button class="btn ghost sm" type="button" id="c-copy">Copiar mensagem</button>`}</div>`;
      const cp = $("c-copy");
      if (cp) cp.addEventListener("click", async () => { try { await navigator.clipboard.writeText(txt); cp.textContent = "Mensagem copiada"; } catch (e2) { cp.textContent = "Não foi possível copiar"; } });
    }
  });
  return "Contato";
}

/* ---------- rodapé ---------- */
function rodape() {
  const ct = CFG.contato || {};
  const usados = new Set(["capa-torre.jpg", "torre-venda.jpg", ...CFG.categorias.map(c => c.foto), ...IMOVEIS.flatMap(i => i.fotos)]);
  document.getElementById("foot").innerHTML = `
  <div class="wrap foot-in">
    <div><a class="brand" href="#inicio" aria-label="${esc(CFG.marca)}, página inicial">${CFG.logo ? `<img src="${esc(logoSrc(CFG.logo))}" alt="${esc(CFG.marca)}">` : `${simbolo("mk-foot")}<span class="wm"><b>${esc(CFG.marca)}</b><small>Imóveis comerciais</small></span>`}</a>
      <p class="slogan">Espaços para fazer negócios.</p>
      <p class="about-t">${esc((CFG.sobre && CFG.sobre.atuacao) || "")}</p>
      ${CFG.creci ? `<p class="creci">CRECI ${esc(CFG.creci)}</p>` : ""}</div>
    <div><h2>Imóveis</h2><ul><li><a href="#locacao" data-reset="locacao">Locação</a></li><li><a href="#venda" data-reset="venda">Venda</a></li><li><a href="#inicio" data-focus-cod>Busca por código</a></li></ul></div>
    <div><h2>Categorias</h2><ul>${CFG.categorias.map(c => `<li><a href="#locacao" data-set-fin="locacao" data-set-tipo="${esc(c.id)}">${esc(c.nome)}</a></li>`).join("")}</ul></div>
    <div><h2>Contato</h2><ul><li><a href="#contato">Enviar mensagem</a></li>
      ${zap() ? `<li><a href="${esc(waHref("Olá!"))}" target="_blank" rel="noopener">WhatsApp ${esc(zapTxt())}</a></li>` : ""}
      ${ct.telefone ? `<li class="muted">${esc(ct.telefone)}</li>` : ""}
      ${ct.email ? `<li><a href="mailto:${esc(ct.email)}">${esc(ct.email)}</a></li>` : ""}</ul></div>
  </div>
  <div class="wrap foot-bot">
    <span>© ${new Date().getFullYear()} ${esc(CFG.marca)}. Site demonstrativo: imóveis, valores, dados técnicos e fotos são ilustrativos e não representam ofertas reais.</span>
    <details><summary>Créditos das fotos (Wikimedia Commons)</summary><p>${[...usados].filter(f => FOTOS[f]).map(f => `<a href="${esc(FOTOS[f].fonte)}" target="_blank" rel="noopener">${esc(FOTOS[f].autor)}</a> (${esc(FOTOS[f].licenca)})`).join("; ")}.</p></details>
  </div>`;
}

/* ---------- navegação ---------- */
let pendente = { cod: "", fin: "" };
let rotaAtual = "";
function ir(r) { if (location.hash.slice(1) === r) render(); else location.hash = r; }

function render() {
  const [h, qs] = (location.hash.slice(1) || "inicio").split("?");
  if (["locacao", "venda"].includes(rotaAtual)) scrolls[rotaAtual] = scrollY;
  document.body.classList.remove("has-stick");
  let titulo, nav = h, restore = 0;
  const m = h.match(/^imovel-(\d+)$/);
  if (m) { titulo = pgImovel(m[1].padStart(3, "0")); const i = porCodigo(m[1].padStart(3, "0")); nav = i ? i.finalidade : ""; }
  else if (h === "locacao" || h === "venda") { if (qs) doHash(h, qs); pgLista(h); titulo = FIN[h].titulo; restore = scrolls[h] || 0; }
  else if (h === "contato") { titulo = pgContato(); }
  else { pgInicio(); titulo = ""; nav = "inicio"; }
  rotaAtual = h;
  document.title = titulo ? `${titulo} | ${CFG.marca}` : `${CFG.marca} | Imóveis comerciais para locação e venda`;
  document.querySelectorAll("[data-nav]").forEach(a => { if (a.dataset.nav === nav) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  menu(false); codigo(false);
  window.scrollTo(0, restore);
  if (!restore) app.focus({ preventScroll: true });
}

/* links que pré-definem filtros: categorias, menu, "Locação" e "Venda" sempre abrem a lista sem filtros antigos */
document.addEventListener("click", e => {
  const a = e.target.closest("a");
  if (!a) return;
  const zerar = fin => { F[fin] = { ...VAZIO }; scrolls[fin] = 0; };
  if (a.dataset.setFin) { zerar(a.dataset.setFin); F[a.dataset.setFin].tipo = a.dataset.setTipo || ""; e.preventDefault(); location.hash = paraHash(a.dataset.setFin, F[a.dataset.setFin]).slice(1); }
  else if (a.dataset.reset) zerar(a.dataset.reset);
  else if (["locacao", "venda"].includes(a.dataset.nav)) zerar(a.dataset.nav);
  if (a.dataset.cod) pendente = { cod: a.dataset.cod, fin: a.dataset.fin || "" };
  if (a.hasAttribute("data-focus-cod")) { e.preventDefault(); focarCodigo(); }
});

/* menu e busca por código do cabeçalho (no celular, os dois abrem como painéis) */
const mbtn = document.getElementById("menu-btn"), mnav = document.getElementById("menu");
const cbtn = document.getElementById("code-btn"), cform = document.getElementById("hcode"), cin = document.getElementById("hcode-in");
function menu(v) { mnav.classList.toggle("open", v); mbtn.setAttribute("aria-expanded", String(v)); if (v) codigo(false); }
function codigo(v) { cform.classList.toggle("open", v); cbtn.setAttribute("aria-expanded", String(v)); if (v) { menu(false); cin.focus(); } }
const celular = () => getComputedStyle(cbtn).display !== "none";
function focarCodigo() { if (celular()) codigo(true); else { scrollTo(0, 0); cin.focus(); } }
mbtn.addEventListener("click", () => menu(!mnav.classList.contains("open")));
cbtn.addEventListener("click", () => codigo(!cform.classList.contains("open")));
cform.addEventListener("submit", e => { e.preventDefault(); irCodigo(cin.value, document.getElementById("hcode-err")); if (!document.getElementById("hcode-err").textContent) cin.value = ""; });
cin.addEventListener("input", () => { document.getElementById("hcode-err").textContent = ""; });
document.addEventListener("keydown", e => { if (e.key === "Escape") { if (cform.classList.contains("open")) cbtn.focus(); menu(false); codigo(false); } });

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
