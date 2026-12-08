/* Painel administrativo da Imobiliária Comercial.
   As alterações ficam como rascunho neste navegador (IndexedDB) até a publicação. O site abre o rascunho em
   index.html?previa para conferir antes de publicar.
   Com painel.json apontando para um repositório do GitHub, o painel pede login ("Entrar com GitHub", via Netlify)
   e publica gravando os arquivos de data/ e img/ direto no repositório; o Netlify atualiza o site sozinho.
   Sem painel.json, o painel gera um pacote .zip para arrastar no Netlify. */
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const n = v => Number(v).toLocaleString("pt-BR");
const brl = v => "R$ " + n(v);
const norm = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const json = v => JSON.stringify(v);
const clone = v => structuredClone(v);
const app = $("#adm");
const FIN = { locacao: "Locação", venda: "Venda" };
const STATUS = { disponivel: "Disponível", reservado: "Reservado", inativo: "Inativo (fora do site)" };
const FIXAS = ["hero.jpg", "sala-paulista.jpg", "jundiai.jpg"]; /* fotos usadas pelo próprio layout do site */
const CAMPOS = { titulo: "título", finalidade: "finalidade", tipo: "tipo", cidade: "cidade", bairro: "bairro", regiao: "região", area: "área", vagas: "vagas",
  preco: "preço", condominio: "condomínio", iptu: "IPTU", pe_direito: "pé-direito", fotos: "fotos", descricao: "descrição", caracteristicas: "características",
  localizacao: "mapa", destaque: "destaque", status: "situação" };

let S;          /* dados publicados: { config, imoveis, fotos } */
let D;          /* rascunho: { config, imoveis, fotos, novas: { arquivo: { big: Blob, sm: Blob } }, base, gerado } */
let sujo = false; /* formulário com alterações não salvas */
const URLS = {};

/* ---------- armazenamento local (IndexedDB) ---------- */
const banco = () => new Promise((res, rej) => {
  const rq = indexedDB.open("imob-painel", 1);
  rq.onupgradeneeded = () => rq.result.createObjectStore("kv");
  rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
});
const kv = async (modo, fn) => { const db = await banco(); return new Promise((res, rej) => {
  const t = db.transaction("kv", modo), rq = fn(t.objectStore("kv"));
  t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error);
}); };
const lerRascunho = () => kv("readonly", s => s.get("rascunho"));
const apagarRascunho = () => kv("readwrite", s => s.delete("rascunho"));

const usadas = d => new Set([...FIXAS, ...d.config.categorias.map(c => c.foto), ...d.imoveis.flatMap(i => i.fotos),
  ...(d.config.logo ? [d.config.logo.replace(/^img\//, "")] : [])]);
async function salvar() {
  const u = usadas(D);
  for (const f of Object.keys(D.novas)) if (!u.has(f)) { delete D.novas[f]; if (URLS[f]) { URL.revokeObjectURL(URLS[f].big); delete URLS[f]; } }
  if (!pendentes().total) { await apagarRascunho(); D.gerado = false; }
  else { D.gerado = false; await kv("readwrite", s => s.put(D, "rascunho")); }
  contador();
}

/* ---------- utilidades ---------- */
const prep = im => im.map(i => ({ ...i, codigo: String(i.codigo).padStart(3, "0"), fotos: i.fotos || [], caracteristicas: i.caracteristicas || [],
  localizacao: i.localizacao || { consulta: "" }, destaque: !!i.destaque, status: i.status || "disponivel" }));
const hash = d => json([d.config, d.imoveis]);
const porCod = (lista, c) => lista.find(i => i.codigo === c);
const cat = id => D.config.categorias.find(c => c.id === id) || { nome: id, singular: id };
const thumb = f => URLS[f] ? URLS[f].sm || URLS[f].big : "img/sm/" + f;
const precoTxt = i => i.preco == null ? "Sob consulta" : brl(i.preco) + (i.finalidade === "locacao" ? "/mês" : "");
/* "68.200", "68200", "R$ 68.200,00" → 68200; vazio → null; texto inválido → NaN */
function numero(v) {
  let s = String(v ?? "").replace(/[R$\s]/g, "");
  if (!s) return null;
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/[.,]/g, "");
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
const fmt = v => v == null || v === "" ? "" : n(v);
function proximoCodigo() {
  const max = Math.max(0, D.maiorCodigo || 0, ...D.imoveis.map(i => +i.codigo), ...S.imoveis.map(i => +i.codigo));
  return String(max + 1).padStart(3, "0");
}
function toast(msg, erro) {
  const t = $("#toast"); t.textContent = msg; t.className = "toast on" + (erro ? " erro" : "");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.className = "toast", 3200);
}

/* diferenças entre rascunho e site publicado */
function pendentes() {
  const novos = [], alterados = [];
  for (const i of D.imoveis) {
    const p = porCod(S.imoveis, i.codigo);
    if (!p) { novos.push(i); continue; }
    const campos = Object.keys(CAMPOS).filter(k => json(i[k] ?? null) !== json(p[k] ?? null));
    if (campos.length) alterados.push({ i, campos });
  }
  const cfg = Object.entries({ marca: "nome da marca", logo: "logotipo", whatsapp: "WhatsApp", contato: "dados de contato", sobre: "textos institucionais",
    regioes: "regiões", destaques_na_home: "destaques na página inicial" }).filter(([k]) => json(D.config[k]) !== json(S.config[k])).map(([, v]) => v);
  return { novos, alterados, cfg, total: novos.length + alterados.length + cfg.length };
}
function contador() {
  const t = pendentes().total, c = $("#count");
  c.hidden = !t; c.textContent = t;
  c.title = t + (t === 1 ? " alteração não publicada" : " alterações não publicadas");
}

/* ---------- fotos: redução no próprio navegador ---------- */
async function reduzir(file, maxW, maxH, q = .84) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, maxW / bmp.width, maxH / bmp.height);
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close && bmp.close();
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error("toBlob")), "image/jpeg", q));
}
const sufixo = () => Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 5);
async function novaFoto(file, prefixo) {
  if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|heic|heif|gif|avif)$/i.test(file.name)) throw new Error(file.name + " não é uma imagem");
  let big, sm;
  try { big = await reduzir(file, 1600, 1600); sm = await reduzir(file, 720, 960, .8); }
  catch { throw new Error(`Não foi possível ler ${file.name}. Use fotos em JPG ou PNG.`); }
  const f = `${prefixo}-${sufixo()}.jpg`;
  D.novas[f] = { big, sm };
  URLS[f] = { big: URL.createObjectURL(big), sm: URL.createObjectURL(sm) };
  return f;
}

/* ---------- página: lista de imóveis ---------- */
const filtro = { q: "", fin: "", st: "" };
function pgLista() {
  const im = D.imoveis, loc = im.filter(i => i.finalidade === "locacao").length;
  app.innerHTML = `
  <div class="topo">
    <div><h1>Imóveis</h1><p class="muted">${im.length} cadastrados: ${loc} para locação e ${im.length - loc} para venda. ${im.filter(i => i.destaque && i.status !== "inativo").length} em destaque.</p></div>
    <a class="btn" href="#novo">+ Novo imóvel</a>
  </div>
  <div class="tools">
    <label class="field grow"><span>Buscar</span><input type="search" id="f-q" placeholder="Código, título, bairro ou cidade" value="${esc(filtro.q)}"></label>
    <label class="field"><span>Finalidade</span><select id="f-fin"><option value="">Todas</option>${Object.entries(FIN).map(([k, v]) => `<option value="${k}" ${filtro.fin === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
    <label class="field"><span>Situação</span><select id="f-st"><option value="">Todas</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${filtro.st === k ? "selected" : ""}>${v.replace(/ \(.*/, "")}</option>`).join("")}</select></label>
  </div>
  <p class="hint">Preço, destaque e situação podem ser alterados direto na lista. Para fotos e demais dados, abra o imóvel.</p>
  <div class="lista" id="lista"></div>`;
  const draw = () => {
    const q = norm(filtro.q);
    const lista = im.filter(i => (!filtro.fin || i.finalidade === filtro.fin) && (!filtro.st || i.status === filtro.st)
      && (!q || norm([i.codigo, i.titulo, i.bairro, i.cidade, i.regiao].join(" ")).includes(q) || (/^\d+$/.test(q) && i.codigo === q.padStart(3, "0"))))
      .sort((a, b) => a.codigo.localeCompare(b.codigo));
    $("#lista").innerHTML = lista.length ? `
      <div class="row head" aria-hidden="true"><span></span><span>Imóvel</span><span>Preço (R$)</span><span>Destaque</span><span>Situação</span><span></span></div>
      ${lista.map(linha).join("")}` : `<p class="vazio">Nenhum imóvel encontrado.</p>`;
  };
  const linha = i => `
    <article class="row ${i.status === "inativo" ? "off" : ""}" data-cod="${i.codigo}">
      <a class="r-ph" href="#editar-${i.codigo}" tabindex="-1">${i.fotos[0] ? `<img src="${esc(thumb(i.fotos[0]))}" alt="" loading="lazy">` : `<span>Sem foto</span>`}</a>
      <div class="r-main">
        <p class="r-code">Cód. ${i.codigo} · ${FIN[i.finalidade]} · ${esc(cat(i.tipo).singular)}</p>
        <h2><a href="#editar-${i.codigo}">${esc(i.titulo)}</a></h2>
        <p class="muted">${esc(i.bairro)}, ${esc(i.cidade)} · ${n(i.area)} m²</p>
      </div>
      <label class="r-price"><span class="lbl">Preço${i.finalidade === "locacao" ? " mensal" : ""}</span>
        <span class="money"><input inputmode="decimal" data-preco value="${esc(fmt(i.preco))}" placeholder="Sob consulta" aria-label="Preço do imóvel ${i.codigo}">${i.finalidade === "locacao" ? "<em>/mês</em>" : ""}</span></label>
      <label class="r-star switch"><input type="checkbox" data-destaque ${i.destaque ? "checked" : ""}><i aria-hidden="true"></i><span>Destaque</span></label>
      <label class="r-st"><span class="lbl">Situação</span><select data-status aria-label="Situação do imóvel ${i.codigo}">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${i.status === k ? "selected" : ""}>${v.replace(/ \(.*/, "")}</option>`).join("")}</select></label>
      <a class="btn ghost sm r-ed" href="#editar-${i.codigo}">Editar</a>
    </article>`;
  draw();
  $("#f-q").addEventListener("input", e => { filtro.q = e.target.value; draw(); });
  $("#f-fin").addEventListener("change", e => { filtro.fin = e.target.value; draw(); });
  $("#f-st").addEventListener("change", e => { filtro.st = e.target.value; draw(); });
  $("#lista").addEventListener("change", async e => {
    const row = e.target.closest("[data-cod]"); if (!row) return;
    const i = porCod(D.imoveis, row.dataset.cod), t = e.target;
    if (t.matches("[data-preco]")) {
      const v = numero(t.value);
      if (Number.isNaN(v) || v === 0) { t.value = fmt(i.preco); return toast("Preço inválido. Use só números, por exemplo 68.200.", true); }
      i.preco = v; t.value = fmt(v);
      toast(`Preço do ${i.codigo} alterado para ${precoTxt(i)}.`);
    } else if (t.matches("[data-destaque]")) {
      i.destaque = t.checked; toast(`${i.codigo} ${i.destaque ? "agora está em destaque" : "saiu dos destaques"}.`);
    } else if (t.matches("[data-status]")) {
      if (t.value !== "inativo" && !i.fotos.length) { t.value = i.status; return toast("Inclua ao menos uma foto antes de colocar o imóvel no site.", true); }
      i.status = t.value; row.classList.toggle("off", i.status === "inativo");
      toast(`${i.codigo}: ${STATUS[i.status].toLowerCase()}.`);
    } else return;
    await salvar();
  });
  $("#lista").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("[data-preco]")) e.target.blur(); });
}

/* ---------- página: cadastro e edição ---------- */
function pgEditar(cod, origem) {
  const existente = cod && porCod(D.imoveis, cod);
  if (cod && !existente) { app.innerHTML = `<div class="sumiu"><h1>Imóvel ${esc(cod)} não encontrado</h1><a class="btn" href="#imoveis">Voltar à lista</a></div>`; return; }
  const base = existente || (origem && porCod(D.imoveis, origem));
  const i = base ? clone(base) : { titulo: "", finalidade: "locacao", tipo: D.config.categorias[0].id, cidade: "", bairro: "", regiao: D.config.regioes[0],
    area: null, vagas: null, preco: null, condominio: null, iptu: null, pe_direito: null, fotos: [], descricao: "", caracteristicas: [], localizacao: { consulta: "" },
    destaque: false, status: "disponivel" };
  if (!existente) { i.codigo = proximoCodigo(); i.destaque = false; if (origem) i.titulo += " (cópia)"; }
  let fotos = [...i.fotos], car = clone(i.caracteristicas);
  const sugestoes = k => [...new Set([...D.imoveis, ...S.imoveis].map(x => x[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const sel = (nome, opcoes, atual) => `<select name="${nome}">${opcoes.map(([v, t]) => `<option value="${esc(v)}" ${v === atual ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
  const regioes = [...new Set([...D.config.regioes, i.regiao].filter(Boolean))];

  app.innerHTML = `
  <a class="back" href="#imoveis">← Imóveis</a>
  <div class="topo">
    <div><p class="r-code">${existente ? "Código " + i.codigo : "Novo imóvel · código " + i.codigo}</p><h1>${existente ? esc(i.titulo) : origem ? "Duplicar imóvel " + esc(origem) : "Cadastrar imóvel"}</h1></div>
    ${existente ? `<div class="acoes"><a class="btn ghost sm" href="#duplicar-${i.codigo}">Duplicar</a></div>` : ""}
  </div>
  <form class="ed" id="ed" novalidate>
    <section class="bloco"><h2>Anúncio</h2>
      <div class="g">
        <label class="field span2"><span>Título *</span><input name="titulo" required maxlength="90" value="${esc(i.titulo)}" placeholder="Ex.: Galpão logístico em Barueri"></label>
        <label class="field"><span>Finalidade *</span>${sel("finalidade", Object.entries(FIN), i.finalidade)}</label>
        <label class="field"><span>Tipo *</span>${sel("tipo", D.config.categorias.map(c => [c.id, c.singular]), i.tipo)}</label>
        <label class="field"><span>Situação</span>${sel("status", Object.entries(STATUS), i.status)}</label>
        <label class="switch big"><input type="checkbox" name="destaque" ${i.destaque ? "checked" : ""}><i aria-hidden="true"></i><span>Imóvel em destaque<small>Aparece primeiro na página inicial e nas listagens</small></span></label>
      </div>
    </section>

    <section class="bloco"><h2>Fotos *</h2>
      <p class="hint">A primeira foto é a capa. As fotos são reduzidas automaticamente para carregar rápido no celular.</p>
      <div class="fotos" id="fotos"></div>
      <label class="drop" id="drop"><input type="file" id="arq" accept="image/*" multiple>
        <b>Adicionar fotos</b><span>Clique para escolher ou arraste as imagens para cá</span></label>
    </section>

    <section class="bloco"><h2>Localização</h2>
      <div class="g">
        <label class="field"><span>Cidade *</span><input name="cidade" list="dl-cid" required value="${esc(i.cidade)}"></label>
        <label class="field"><span>Bairro *</span><input name="bairro" list="dl-bai" required value="${esc(i.bairro)}"></label>
        <label class="field"><span>Região *</span><select name="regiao">${regioes.map(r => `<option ${r === i.regiao ? "selected" : ""}>${esc(r)}</option>`).join("")}<option value="__nova">Outra região…</option></select></label>
        <label class="field" id="nova-reg" hidden><span>Nome da nova região *</span><input name="regiao_nova" placeholder="Ex.: ABC Paulista"></label>
        <label class="field span2"><span>Referência para o mapa</span><input name="mapa" value="${esc(i.localizacao.consulta)}" placeholder="Ex.: Jardim Belval, Barueri, SP. Se ficar vazio, usa bairro e cidade."></label>
      </div>
      <datalist id="dl-cid">${sugestoes("cidade").map(v => `<option value="${esc(v)}">`).join("")}</datalist>
      <datalist id="dl-bai">${sugestoes("bairro").map(v => `<option value="${esc(v)}">`).join("")}</datalist>
    </section>

    <section class="bloco"><h2>Medidas e valores</h2>
      <div class="g g4">
        <label class="field"><span>Área (m²) *</span><input name="area" inputmode="decimal" required value="${esc(fmt(i.area))}"></label>
        <label class="field"><span>Vagas</span><input name="vagas" inputmode="numeric" value="${esc(fmt(i.vagas))}" placeholder="Não se aplica"></label>
        <label class="field"><span>Pé-direito</span><input name="pe_direito" value="${esc(i.pe_direito || "")}" placeholder="Ex.: 12 m livres"></label>
        <span></span>
        <label class="field"><span id="lbl-preco">Preço</span><span class="money"><input name="preco" inputmode="decimal" value="${esc(fmt(i.preco))}" placeholder="Sob consulta"><em id="mes">/mês</em></span></label>
        <label class="field"><span>Condomínio (mensal)</span><input name="condominio" inputmode="decimal" value="${esc(fmt(i.condominio))}" placeholder="Não se aplica"></label>
        <label class="field"><span>IPTU (mensal)</span><input name="iptu" inputmode="decimal" value="${esc(fmt(i.iptu))}" placeholder="Não se aplica"></label>
      </div>
      <p class="hint">Valores em reais, só números (ex.: 68.200). Preço vazio aparece como "Sob consulta".</p>
    </section>

    <section class="bloco"><h2>Descrição</h2>
      <label class="field"><span class="sr">Descrição</span><textarea name="descricao" rows="6" maxlength="1500" placeholder="Localização, estado de conservação, acessos, infraestrutura…">${esc(i.descricao)}</textarea></label>
    </section>

    <section class="bloco"><h2>Características</h2>
      <p class="hint">Lista livre que aparece na ficha técnica. Ex.: Docas: 8 · Piso: 6 t/m² · Ar-condicionado: Central.</p>
      <div class="cars" id="cars"></div>
      <button type="button" class="btn ghost sm" id="add-car">+ Adicionar característica</button>
    </section>

    <div class="savebar">
      <p class="erro" id="err" role="alert"></p>
      <a class="btn ghost" href="#imoveis">Cancelar</a>
      <button class="btn" type="submit">${existente ? "Salvar alterações" : "Cadastrar imóvel"}</button>
    </div>
  </form>`;

  const form = $("#ed");
  const fin = () => form.finalidade.value;
  const precoLbl = () => { $("#lbl-preco").textContent = fin() === "locacao" ? "Aluguel mensal" : "Valor de venda"; $("#mes").hidden = fin() !== "locacao"; };
  precoLbl();
  form.finalidade.addEventListener("change", precoLbl);
  form.regiao.addEventListener("change", () => { $("#nova-reg").hidden = form.regiao.value !== "__nova"; if (form.regiao.value === "__nova") form.regiao_nova.focus(); });
  form.addEventListener("input", () => sujo = true);

  const desenhaFotos = () => {
    $("#fotos").innerHTML = fotos.map((f, k) => `
      <figure data-k="${k}">
        <img src="${esc(thumb(f))}" alt="Foto ${k + 1}">
        ${k === 0 ? `<b class="capa">Capa</b>` : ""}
        <figcaption>
          <button type="button" data-mv="-1" ${k === 0 ? "disabled" : ""} aria-label="Mover foto ${k + 1} para a esquerda">←</button>
          <button type="button" data-capa ${k === 0 ? "disabled" : ""}>Usar como capa</button>
          <button type="button" data-mv="1" ${k === fotos.length - 1 ? "disabled" : ""} aria-label="Mover foto ${k + 1} para a direita">→</button>
          <button type="button" data-rm class="rm" aria-label="Remover foto ${k + 1}">Remover</button>
        </figcaption>
      </figure>`).join("") || `<p class="vazio">Nenhuma foto ainda.</p>`;
  };
  desenhaFotos();
  $("#fotos").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const k = +b.closest("figure").dataset.k;
    if (b.dataset.mv) { const j = k + +b.dataset.mv; [fotos[k], fotos[j]] = [fotos[j], fotos[k]]; }
    else if (b.hasAttribute("data-capa")) fotos.unshift(fotos.splice(k, 1)[0]);
    else if (b.hasAttribute("data-rm")) fotos.splice(k, 1);
    sujo = true; desenhaFotos();
  });
  const adicionar = async files => {
    files = [...files]; if (!files.length) return;
    const drop = $("#drop"); drop.classList.add("busy"); drop.querySelector("b").textContent = `Processando ${files.length} ${files.length > 1 ? "fotos" : "foto"}…`;
    for (const f of files) { try { fotos.push(await novaFoto(f, i.codigo)); sujo = true; desenhaFotos(); } catch (err) { toast(err.message, true); } }
    drop.classList.remove("busy"); drop.querySelector("b").textContent = "Adicionar fotos"; $("#arq").value = "";
  };
  $("#arq").addEventListener("change", e => adicionar(e.target.files));
  const drop = $("#drop");
  ["dragenter", "dragover"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach(t => drop.addEventListener(t, () => drop.classList.remove("over")));
  drop.addEventListener("drop", e => { e.preventDefault(); adicionar(e.dataTransfer.files); });

  const lerCars = () => $$("#cars .car").map(r => ({ nome: r.querySelector("[data-n]").value.trim(), valor: r.querySelector("[data-v]").value.trim() }));
  const desenhaCars = () => {
    $("#cars").innerHTML = car.map((c, k) => `<div class="car" data-k="${k}">
      <input data-n value="${esc(c.nome)}" placeholder="Nome (ex.: Docas)" aria-label="Nome da característica ${k + 1}">
      <input data-v value="${esc(c.valor)}" placeholder="Valor (ex.: 8)" aria-label="Valor da característica ${k + 1}">
      <button type="button" class="rm" aria-label="Remover característica ${k + 1}">✕</button></div>`).join("");
  };
  desenhaCars();
  $("#add-car").addEventListener("click", () => { car = lerCars(); car.push({ nome: "", valor: "" }); desenhaCars(); $$("#cars [data-n]").at(-1).focus(); sujo = true; });
  $("#cars").addEventListener("click", e => { if (!e.target.closest(".rm")) return; car = lerCars(); car.splice(+e.target.closest(".car").dataset.k, 1); desenhaCars(); sujo = true; });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const v = k => form[k].value.trim(), erros = [];
    $$(".bad", form).forEach(x => x.classList.remove("bad"));
    const marca = (k, msg) => { erros.push(msg); form[k].closest(".field")?.classList.add("bad"); };
    if (!v("titulo")) marca("titulo", "Informe o título.");
    if (!v("cidade")) marca("cidade", "Informe a cidade.");
    if (!v("bairro")) marca("bairro", "Informe o bairro.");
    let regiao = form.regiao.value;
    if (regiao === "__nova") { regiao = v("regiao_nova"); if (!regiao) marca("regiao_nova", "Informe o nome da nova região."); }
    const nums = {};
    for (const [k, rot] of [["area", "Área"], ["vagas", "Vagas"], ["preco", "Preço"], ["condominio", "Condomínio"], ["iptu", "IPTU"]]) {
      nums[k] = numero(form[k].value);
      if (Number.isNaN(nums[k])) marca(k, `${rot}: use só números.`);
    }
    if (!nums.area) marca("area", "Informe a área em m².");
    const status = form.status.value;
    if (!fotos.length && status !== "inativo") erros.push("Inclua ao menos uma foto (ou marque a situação como Inativo).");
    if (erros.length) { $("#err").textContent = erros.join(" "); (form.querySelector(".bad input, .bad select") || $("#drop")).focus(); return; }
    $("#err").textContent = "";
    const novo = {
      codigo: i.codigo, titulo: v("titulo"), finalidade: fin(), tipo: form.tipo.value,
      cidade: v("cidade"), bairro: v("bairro"), regiao,
      area: nums.area, vagas: nums.vagas, preco: nums.preco, condominio: nums.condominio, iptu: nums.iptu,
      pe_direito: v("pe_direito") || null, fotos: [...fotos], descricao: v("descricao"),
      caracteristicas: lerCars().filter(c => c.nome && c.valor),
      localizacao: { ...i.localizacao, consulta: v("mapa") || `${v("bairro")}, ${v("cidade")}` },
      destaque: form.destaque.checked, status
    };
    if (!D.config.regioes.includes(regiao)) D.config.regioes.push(regiao);
    if (existente) D.imoveis[D.imoveis.indexOf(existente)] = novo;
    else { D.imoveis.push(novo); D.maiorCodigo = Math.max(D.maiorCodigo || 0, +novo.codigo); }
    sujo = false;
    await salvar();
    toast(existente ? `Imóvel ${novo.codigo} salvo.` : `Imóvel ${novo.codigo} cadastrado.`);
    location.hash = "imoveis";
  });
}

/* ---------- página: configurações ---------- */
function pgConfig() {
  const c = D.config;
  const logo = c.logo ? (URLS[c.logo.replace(/^img\//, "")]?.big || c.logo) : "";
  app.innerHTML = `
  <div class="topo"><div><h1>Configurações</h1><p class="muted">Dados que aparecem no cabeçalho, no rodapé e na página Contato e sobre. Campos vazios aparecem como "A definir".</p></div></div>
  <form class="ed" id="cf" novalidate>
    <section class="bloco"><h2>Marca</h2>
      <div class="g">
        <label class="field"><span>Nome da imobiliária *</span><input name="marca" required value="${esc(c.marca)}"></label>
        <div class="field"><span>Logotipo</span>
          <div class="logo-row">${logo ? `<img src="${esc(logo)}" alt="Logotipo atual" class="logo-prev">` : `<span class="muted">Sem logotipo: o site mostra só o nome da marca.</span>`}
            <label class="btn ghost sm"><input type="file" id="logo" accept="image/png,image/svg+xml,image/jpeg,image/webp" hidden>${logo ? "Trocar" : "Enviar logotipo"}</label>
            ${logo ? `<button type="button" class="btn ghost sm" id="sem-logo">Remover</button>` : ""}</div>
          <small class="muted">PNG ou SVG com fundo transparente, de preferência horizontal.</small></div>
      </div>
    </section>
    <section class="bloco"><h2>Contato</h2>
      <div class="g">
        <label class="field"><span>WhatsApp comercial</span><input name="whatsapp" inputmode="tel" value="${esc(c.whatsapp)}" placeholder="Ex.: 55 11 91234-5678"><small class="muted">Com 55 e DDD. Vazio: os botões de contato levam ao formulário do site.</small></label>
        <label class="field"><span>CRECI</span><input name="creci" value="${esc(c.creci || "")}" placeholder="Ex.: 12345-J"><small class="muted">Aparece no rodapé e na página de contato. Vazio: não aparece.</small></label>
        <label class="field"><span>Telefone</span><input name="telefone" inputmode="tel" value="${esc(c.contato.telefone)}"></label>
        <label class="field"><span>E-mail</span><input name="email" type="email" value="${esc(c.contato.email)}"></label>
        <label class="field"><span>Horário de atendimento</span><input name="horario" value="${esc(c.contato.horario)}" placeholder="Ex.: Segunda a sexta, 9h às 18h"></label>
        <label class="field span2"><span>Endereço</span><input name="endereco" value="${esc(c.contato.endereco)}"></label>
      </div>
    </section>
    <section class="bloco"><h2>Sobre a empresa</h2>
      <label class="field"><span>Apresentação</span><textarea name="apresentacao" rows="5">${esc(c.sobre.apresentacao)}</textarea></label>
      <label class="field"><span>Atuação</span><textarea name="atuacao" rows="3">${esc(c.sobre.atuacao)}</textarea></label>
    </section>
    <section class="bloco"><h2>Página inicial</h2>
      <label class="field narrow"><span>Quantidade de imóveis em destaque</span><input name="destaques" type="number" min="1" max="24" value="${esc(c.destaques_na_home)}"></label>
    </section>
    <div class="savebar"><p class="erro" id="err" role="alert"></p><button class="btn" type="submit">Salvar configurações</button></div>
  </form>`;
  const form = $("#cf");
  form.addEventListener("input", () => sujo = true);
  $("#logo").addEventListener("change", async e => {
    const file = e.target.files[0]; if (!file) return;
    const ext = (file.name.match(/\.(png|svg|jpe?g|webp)$/i) || [, "png"])[1].toLowerCase();
    const f = `logo-${sufixo()}.${ext}`;
    D.novas[f] = { big: file, sm: null }; URLS[f] = { big: URL.createObjectURL(file), sm: "" };
    D.config.logo = "img/" + f; await salvar(); toast("Logotipo atualizado."); pgConfig();
  });
  $("#sem-logo")?.addEventListener("click", async () => { D.config.logo = ""; await salvar(); toast("Logotipo removido."); pgConfig(); });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const v = k => form[k].value.trim();
    const wa = v("whatsapp").replace(/\D/g, "");
    $$(".bad", form).forEach(x => x.classList.remove("bad"));
    const erros = [];
    if (!v("marca")) { erros.push("Informe o nome da imobiliária."); form.marca.closest(".field").classList.add("bad"); }
    if (wa && !/^55\d{10,11}$/.test(wa)) { erros.push("WhatsApp: use 55, DDD e número, por exemplo 55 11 91234-5678."); form.whatsapp.closest(".field").classList.add("bad"); }
    if (v("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email"))) { erros.push("E-mail inválido."); form.email.closest(".field").classList.add("bad"); }
    if (erros.length) { $("#err").textContent = erros.join(" "); return; }
    $("#err").textContent = "";
    Object.assign(D.config, { marca: v("marca"), whatsapp: wa, creci: v("creci"), destaques_na_home: Math.min(24, Math.max(1, +form.destaques.value || 6)) });
    D.config.contato = { telefone: v("telefone"), email: v("email"), endereco: v("endereco"), horario: v("horario") };
    D.config.sobre = { apresentacao: v("apresentacao"), atuacao: v("atuacao") };
    sujo = false; await salvar(); marca(); toast("Configurações salvas.");
  });
}

/* ---------- página: publicar ---------- */
function pgPublicar() {
  const p = pendentes();
  const item = (i, txt) => `<li><b>${i.codigo}</b> ${esc(i.titulo)} <span class="muted">${txt}</span></li>`;
  app.innerHTML = `
  <div class="topo"><div><h1>Publicar no site</h1><p class="muted">${GH ? "As alterações ficam guardadas neste navegador até você publicar." : "As alterações ficam guardadas neste navegador até você publicar o pacote no Netlify."}</p></div></div>
  ${p.total ? `
  <section class="bloco"><h2>${p.total} ${p.total === 1 ? "alteração aguardando" : "alterações aguardando"} publicação</h2>
    <ul class="chg">
      ${p.novos.map(i => item(i, "· novo imóvel")).join("")}
      ${p.alterados.map(a => item(a.i, "· " + a.campos.map(k => CAMPOS[k]).join(", "))).join("")}
      ${p.cfg.length ? `<li><b>Configurações</b> <span class="muted">· ${p.cfg.join(", ")}</span></li>` : ""}
    </ul>
    <div class="acoes">
      <a class="btn ghost" href="index.html?previa#inicio" target="_blank" rel="noopener">Pré-visualizar no site</a>
      <button class="btn ghost danger" id="descartar" type="button">Descartar alterações</button>
    </div>
  </section>
  ${GH ? `<section class="bloco"><h2>Publicar</h2>
    <p>As alterações vão para o site no ar em 1 a 2 minutos, no mesmo endereço.</p>
    <div class="acoes"><button class="btn" id="publicar" type="button">Publicar no site</button> <span class="muted" id="prog" role="status"></span></div>
  </section>` : `<section class="bloco"><h2>Como publicar</h2>
    <ol class="steps">
      <li><b>Gere o pacote.</b> O arquivo <code>imobiliaria-comercial-site.zip</code> vai para a pasta de downloads, com o site completo e as alterações.
        <div><button class="btn" id="gerar" type="button">Gerar pacote do site</button> <span class="muted" id="prog" role="status"></span></div></li>
      <li><b>Abra o Netlify.</b> Entre em app.netlify.com, abra o site e vá na aba <i>Deploys</i>.</li>
      <li><b>Arraste o arquivo</b> para a área de upload no fim da página. Em alguns segundos o site está atualizado, no mesmo endereço.</li>
      <li><b>Volte a este painel e recarregue a página.</b> Ele reconhece que as alterações foram publicadas e limpa o rascunho.</li>
    </ol>
  </section>`}` : `
  <section class="bloco ok"><h2>Tudo publicado</h2><p>Não há alterações pendentes: o painel está igual ao site${GH ? "" : " no ar"}.</p>
    <div class="acoes"><button class="btn ghost" id="gerar" type="button">Baixar cópia do site (.zip)</button> <span class="muted" id="prog" role="status"></span></div></section>`}`;
  $("#gerar")?.addEventListener("click", gerar);
  $("#publicar")?.addEventListener("click", publicarGitHub);
  $("#descartar")?.addEventListener("click", async () => {
    if (!confirm("Descartar todas as alterações não publicadas? Esta ação não pode ser desfeita.")) return;
    await apagarRascunho(); D = novoRascunho(); contador(); marca(); toast("Alterações descartadas."); pgPublicar();
  });
}

/* pacote .zip (sem compressão: fotos já são comprimidas) */
const CRC = (() => { const t = new Uint32Array(256); for (let k = 0; k < 256; k++) { let c = k; for (let j = 0; j < 8; j++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[k] = c >>> 0; } return t; })();
const crc32 = u => { let c = -1; for (let k = 0; k < u.length; k++) c = CRC[(c ^ u[k]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function zip(arquivos) {
  const enc = new TextEncoder(), partes = [], central = [], d = new Date();
  const hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const dia = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  let off = 0;
  for (const a of arquivos) {
    const nome = enc.encode(a.nome), crc = crc32(a.dados), tam = a.dados.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
    h.setUint16(10, hora, true); h.setUint16(12, dia, true); h.setUint32(14, crc, true);
    h.setUint32(18, tam, true); h.setUint32(22, tam, true); h.setUint16(26, nome.length, true);
    partes.push(h, nome, a.dados);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint16(12, hora, true); c.setUint16(14, dia, true); c.setUint32(16, crc, true);
    c.setUint32(20, tam, true); c.setUint32(24, tam, true); c.setUint16(28, nome.length, true); c.setUint32(42, off, true);
    central.push(c, nome);
    off += 30 + nome.length + tam;
  }
  const tc = central.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, arquivos.length, true); e.setUint16(10, arquivos.length, true);
  e.setUint32(12, tc, true); e.setUint32(16, off, true);
  return new Blob([...partes, ...central, e], { type: "application/zip" });
}
async function gerar() {
  const btn = $("#gerar"), prog = $("#prog");
  btn.disabled = true;
  try {
    const arquivos = [], enc = new TextEncoder(), faltando = [];
    const baixar = async (caminho, opcional) => {
      const r = await fetch(caminho, { cache: "no-store" });
      if (!r.ok) { if (!opcional) faltando.push(caminho); return null; }
      return new Uint8Array(await r.arrayBuffer());
    };
    const blob = async b => new Uint8Array(await b.arrayBuffer());
    for (const f of ["index.html", "admin.html", "css/site.css", "css/admin.css", "js/app.js", "js/admin.js", "LEIA-ME.md", "painel.json", "netlify.toml"]) {
      prog.textContent = "Copiando arquivos do site…";
      const dados = await baixar(f, ["LEIA-ME.md", "painel.json", "netlify.toml"].includes(f)); if (dados) arquivos.push({ nome: f, dados });
    }
    arquivos.push({ nome: "data/config.json", dados: enc.encode(JSON.stringify(D.config, null, 2) + "\n") });
    arquivos.push({ nome: "data/imoveis.json", dados: enc.encode(JSON.stringify(D.imoveis, null, 2) + "\n") });
    arquivos.push({ nome: "data/fotos.json", dados: enc.encode(JSON.stringify(D.fotos, null, 2) + "\n") });
    const fotos = [...usadas(D)].sort(); let k = 0;
    for (const f of fotos) {
      prog.textContent = `Juntando fotos (${++k} de ${fotos.length})…`;
      const nova = D.novas[f], logo = /^logo-/.test(f);
      const big = nova ? await blob(nova.big) : await baixar("img/" + f);
      const sm = nova ? (nova.sm && await blob(nova.sm)) : logo ? null : await baixar("img/sm/" + f, true);
      if (big) arquivos.push({ nome: "img/" + f, dados: big });
      if (sm) arquivos.push({ nome: "img/sm/" + f, dados: sm });
    }
    if (faltando.length) throw new Error("Arquivos não encontrados: " + faltando.join(", "));
    prog.textContent = "Montando o pacote…";
    const z = zip(arquivos), a = document.createElement("a");
    a.href = URL.createObjectURL(z); a.download = "imobiliaria-comercial-site.zip";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    prog.textContent = `Pacote gerado (${(z.size / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB, ${arquivos.length} arquivos). Confira a pasta de downloads.`;
    if (pendentes().total) { D.gerado = true; await kv("readwrite", s => s.put(D, "rascunho")); }
  } catch (err) {
    console.error(err); prog.textContent = ""; toast("Não foi possível gerar o pacote. " + err.message, true);
  } finally { btn.disabled = false; }
}

/* ---------- GitHub: login pelo Netlify e publicação direta no repositório ---------- */
let GH = null;            /* { repositorio: "usuario/nome", ramo: "main" } vindo de painel.json */
const TK = "imob-gh-token";
const token = () => sessionStorage.getItem(TK) || localStorage.getItem(TK);
const esquecer = () => { sessionStorage.removeItem(TK); localStorage.removeItem(TK); };
async function api(caminho, opt = {}) {
  const r = await fetch("https://api.github.com/repos/" + GH.repositorio + caminho, { ...opt, cache: "no-store",
    headers: { Authorization: "Bearer " + token(), Accept: opt.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      ...(opt.body ? { "Content-Type": "application/json" } : {}) } });
  if (!r.ok) { const e = new Error(`GitHub respondeu ${r.status}`); e.status = r.status; throw e; }
  return opt.raw ? r.text() : r.status === 204 ? null : r.json();
}
/* login: janela do Netlify (provedor OAuth do GitHub configurado no site) devolve o token por postMessage */
function entrarGitHub() {
  return new Promise((res, rej) => {
    const base = "https://api.netlify.com";
    const w = window.open(`${base}/auth?provider=github&site_id=${encodeURIComponent(location.hostname)}&scope=repo`, "login-github", "width=960,height=700");
    if (!w) return rej(new Error("O navegador bloqueou a janela de login. Permita pop-ups para este site."));
    const fim = e => {
      if (e.origin !== base) return;
      const m = /^authorization:github:(success|error):(.*)$/s.exec(e.data);
      if (!m) return;
      removeEventListener("message", fim); clearInterval(t);
      let d = {}; try { d = JSON.parse(m[2]); } catch {}
      m[1] === "success" && d.token ? res(d.token) : rej(new Error(d.message || "Login não autorizado."));
    };
    const aperto = e => { if (e.origin === base && e.data === "authorizing:github") { removeEventListener("message", aperto); addEventListener("message", fim); w.postMessage(e.data, base); } };
    addEventListener("message", aperto);
    const t = setInterval(() => { if (w.closed) { clearInterval(t); removeEventListener("message", aperto); removeEventListener("message", fim); rej(new Error("Login cancelado.")); } }, 600);
  });
}
async function conferirAcesso() {
  const repo = await api("");
  if (!repo.permissions?.push) { const e = new Error("Esta conta do GitHub não tem permissão para alterar o repositório " + GH.repositorio + "."); e.status = 403; throw e; }
  GH.ramo = GH.ramo || repo.default_branch;
}
function pgLogin(msg) {
  $(".adm-nav").hidden = true;
  app.innerHTML = `
  <section class="bloco login">
    <h1>Entrar no painel</h1>
    <p class="muted">O site fica guardado no GitHub. Para cadastrar e publicar imóveis, entre com a conta do GitHub que tem acesso a ele.</p>
    ${msg ? `<p class="erro" role="alert">${esc(msg)}</p>` : ""}
    <button class="btn" id="entrar" type="button">Entrar com GitHub</button>
    <details><summary>Recebeu uma chave de acesso? Entre por aqui</summary>
      <form id="tk-form" class="tk">
        <label class="field"><span>Chave de acesso</span><input name="tk" type="password" autocomplete="off" required placeholder="Cole a chave aqui (começa com github_pat_)"></label>
        <label class="lembrar"><input type="checkbox" name="lembrar" checked> Manter conectado neste computador</label>
        <button class="btn ghost sm" type="submit">Entrar</button>
        <small class="muted">A chave é criada por quem configurou o site e só permite editar este site. Não compartilhe a chave.</small>
      </form>
    </details>
  </section>`;
  const ok = async (t, lembrar) => {
    (lembrar ? localStorage : sessionStorage).setItem(TK, t);
    try { await conferirAcesso(); location.reload(); }
    catch (err) { esquecer(); pgLogin(erroLogin(err)); }
  };
  $("#entrar").addEventListener("click", async () => { try { await ok(await entrarGitHub()); } catch (err) { pgLogin(err.message); } });
  $("#tk-form").addEventListener("submit", e => { e.preventDefault(); ok(e.target.tk.value.trim(), e.target.lembrar.checked); });
}
const erroLogin = err => err.status === 401 ? "Chave inválida ou expirada. Confira se copiou a chave inteira, que começa com github_pat_."
  : err.status === 404 ? `Esta chave não tem acesso ao repositório ${GH.repositorio}. Ao criar a chave, em "Repository access" escolha "Only select repositories" e selecione ${GH.repositorio.split("/")[1]}; em "Permissions", deixe "Contents" como "Read and write".`
  : err.status === 403 ? `Esta chave só pode ler o repositório. Em "Permissions", mude "Contents" para "Read and write".`
  : err.message;
const b64 = blob => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(",")[1]); f.onerror = rej; f.readAsDataURL(blob); });
const jsonArq = v => JSON.stringify(v, null, 2) + "\n";
async function lerGitHub() {
  const [c, im, fo] = await Promise.all(["config", "imoveis", "fotos"].map(k => api(`/contents/data/${k}.json?ref=${encodeURIComponent(GH.ramo)}`, { raw: true })));
  return { config: JSON.parse(c), imoveis: prep(JSON.parse(im)), fotos: JSON.parse(fo) };
}
async function publicarGitHub() {
  const btn = $("#publicar"), prog = $("#prog");
  btn.disabled = true;
  try {
    prog.textContent = "Conferindo o repositório…";
    const atual = await lerGitHub();
    if (hash(atual) !== hash(S) && hash(atual) !== hash(D) &&
        !confirm("Alguém publicou alterações depois que você abriu o painel. Publicar agora substitui os dados do site pelos deste rascunho. Continuar?")) { prog.textContent = ""; return; }
    const p = pendentes();
    const arquivos = [
      { path: "data/config.json", content: jsonArq(D.config) },
      { path: "data/imoveis.json", content: jsonArq(D.imoveis) },
      { path: "data/fotos.json", content: jsonArq(D.fotos) }];
    const novas = Object.entries(D.novas).filter(([f]) => usadas(D).has(f));
    let k = 0;
    for (const [f, b] of novas) {
      prog.textContent = `Enviando fotos (${++k} de ${novas.length})…`;
      for (const [pasta, blob] of [["img/", b.big], ["img/sm/", b.sm]]) {
        if (!blob) continue;
        const r = await api("/git/blobs", { method: "POST", body: JSON.stringify({ content: await b64(blob), encoding: "base64" }) });
        arquivos.push({ path: pasta + f, sha: r.sha });
      }
    }
    prog.textContent = "Gravando…";
    const ref = await api(`/git/ref/heads/${encodeURIComponent(GH.ramo)}`);
    const pai = await api(`/git/commits/${ref.object.sha}`);
    const arvore = await api("/git/trees", { method: "POST", body: JSON.stringify({ base_tree: pai.tree.sha,
      tree: arquivos.map(a => ({ path: a.path, mode: "100644", type: "blob", ...(a.sha ? { sha: a.sha } : { content: a.content }) })) }) });
    const resumo = [...p.novos.map(i => `${i.codigo} novo`), ...p.alterados.map(a => `${a.i.codigo} ${a.campos.map(c => CAMPOS[c]).join(", ")}`), ...(p.cfg.length ? ["configurações: " + p.cfg.join(", ")] : [])];
    const commit = await api("/git/commits", { method: "POST", body: JSON.stringify({
      message: "Painel: " + (resumo.slice(0, 4).join("; ") || "atualização") + (resumo.length > 4 ? ` e mais ${resumo.length - 4}` : ""),
      tree: arvore.sha, parents: [ref.object.sha] }) });
    await api(`/git/refs/heads/${encodeURIComponent(GH.ramo)}`, { method: "PATCH", body: JSON.stringify({ sha: commit.sha }) });
    S = { config: clone(D.config), imoveis: clone(D.imoveis), fotos: clone(D.fotos) };
    await apagarRascunho(); D = novoRascunho(); contador();
    pgPublicar();
    $("#prog").textContent = "Publicado. O site no ar se atualiza em 1 a 2 minutos.";
    acompanharSite(hash(S));
  } catch (err) {
    console.error(err); prog.textContent = "";
    toast(err.status === 401 ? "Sua sessão expirou. Entre de novo para publicar." : "Não foi possível publicar. " + err.message, true);
    if (err.status === 401) { esquecer(); }
  } finally { if (document.body.contains(btn)) btn.disabled = false; }
}
/* avisa quando o Netlify termina de atualizar o site */
async function acompanharSite(alvo) {
  for (let t = 0; t < 30; t++) {
    await new Promise(r => setTimeout(r, 8000));
    try {
      const [c, im] = await Promise.all([get("data/config.json"), get("data/imoveis.json")]);
      if (json([c, prep(im)]) === alvo) { toast("O site no ar já está atualizado."); const pr = $("#prog"); if (pr) pr.textContent = "O site no ar já está atualizado."; return; }
    } catch {}
  }
}

/* ---------- navegação ---------- */
function marca() { $$("[data-brand]").forEach(el => el.textContent = D.config.marca); document.title = "Painel · " + D.config.marca; }
function render() {
  const h = location.hash.slice(1) || "imoveis";
  let m, aba = h;
  if ((m = h.match(/^editar-(\d+)$/))) { aba = "imoveis"; pgEditar(m[1]); }
  else if ((m = h.match(/^duplicar-(\d+)$/))) { aba = "imoveis"; pgEditar(null, m[1]); }
  else if (h === "novo") { aba = "imoveis"; pgEditar(); }
  else if (h === "config") pgConfig();
  else if (h === "publicar") pgPublicar();
  else { aba = "imoveis"; pgLista(); }
  sujo = false;
  $$("[data-nav]").forEach(a => a.toggleAttribute("aria-current", a.dataset.nav === aba));
  window.scrollTo(0, 0); app.focus({ preventScroll: true });
}
document.addEventListener("click", e => {
  const a = e.target.closest("a[href^='#']");
  if (a && sujo && !confirm("Há alterações não salvas neste formulário. Sair mesmo assim?")) e.preventDefault();
});
window.addEventListener("beforeunload", e => { if (sujo) { e.preventDefault(); e.returnValue = ""; } });

const novoRascunho = () => ({ config: clone(S.config), imoveis: clone(S.imoveis), fotos: clone(S.fotos), novas: {}, base: hash(S), gerado: false });
const get = p => fetch(p, { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(p); return r.json(); });
async function iniciar() {
  try { const pj = await get("painel.json"); if (pj && pj.repositorio) GH = { repositorio: pj.repositorio, ramo: pj.ramo || "" }; } catch {}
  if (GH) {
    if (!token()) return pgLogin();
    try { await conferirAcesso(); }
    catch (err) { if (err.status === 401 || err.status === 403 || err.status === 404) { esquecer(); return pgLogin(erroLogin(err)); } throw err; }
    $("#sair").hidden = false;
    S = await lerGitHub();
    return S;
  }
  const [c, im, fo] = await Promise.all([get("data/config.json"), get("data/imoveis.json"), get("data/fotos.json")]);
  return S = { config: c, imoveis: prep(im), fotos: fo };
}
$("#sair").addEventListener("click", () => { if (sujo && !confirm("Há alterações não salvas neste formulário. Sair mesmo assim?")) return; sujo = false; esquecer(); location.reload(); });
iniciar().then(async ok => {
  if (!ok) return;
  let r = null;
  try { r = await lerRascunho(); } catch (err) { console.warn(err); $("#aviso").innerHTML = `<p class="warn">Este navegador não permite guardar o rascunho (modo anônimo?). Gere o pacote antes de fechar a página.</p>`; }
  if (r && hash(r) === hash(S)) { await apagarRascunho(); if (r.gerado) toast("As alterações já estão no site. Rascunho concluído."); r = null; }
  if (r) {
    D = r;
    for (const [f, b] of Object.entries(D.novas)) URLS[f] = { big: URL.createObjectURL(b.big), sm: b.sm ? URL.createObjectURL(b.sm) : "" };
    if (D.base !== hash(S)) $("#aviso").innerHTML = `<p class="warn">O site publicado mudou depois que este rascunho começou. Ao publicar, os dados do rascunho substituem os do site. <a href="#publicar">Ver alterações</a></p>`;
  } else D = novoRascunho();
  marca(); contador();
  window.addEventListener("hashchange", render);
  render();
}).catch(err => {
  console.error(err);
  app.innerHTML = `<div class="sumiu"><h1>Não foi possível abrir o painel</h1><p class="muted">O painel precisa ser aberto pelo endereço do site (por exemplo, seusite.netlify.app/admin.html), não direto do arquivo no computador.</p></div>`;
});
}
