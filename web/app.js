let DATA = null;
let historyStack = [];
let currentNodeId = null;
let currentSystem = "";

const el = (id) => document.getElementById(id);

async function init() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  const res = await fetch("./arbre.json", { cache: "no-store" });
  DATA = await res.json();

  const s = DATA.meta?.stats || {};
  el("meta").textContent =
    `Source : ${DATA.meta?.source_excel || "arbre.json"} · ` +
    `${s.noeuds ?? 0} nœuds · ${s.conclusions ?? 0} conclusions · ${s.codes_defauts ?? 0} codes`;

  setupDeparts();
  setupCodes();
  startFromSelect();
}

function setupDeparts() {
  const systems = [...new Set(DATA.departs.map((d) => d.systeme))];
  const sysSel = el("systeme");
  sysSel.innerHTML = systems.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join("");
  sysSel.onchange = () => {
    fillSymptoms();
    renderCodes();
  };
  el("symptome").onchange = startFromSelect;
  el("btnStart").onclick = startFromSelect;
  fillSymptoms();
}

function fillSymptoms() {
  const sys = el("systeme").value;
  const list = DATA.departs.filter((d) => d.systeme === sys);
  const symSel = el("symptome");
  symSel.innerHTML = list
    .map((d) => `<option value="${esc(d.noeud_depart)}">${esc(d.symptome)}</option>`)
    .join("");
}

function startFromSelect() {
  currentSystem = el("systeme").value;
  const startNode = el("symptome").value;
  historyStack = [];
  goTo(startNode);
}

function goTo(targetId) {
  if (!targetId || targetId === "TERMINE") {
    el("stage").innerHTML = `<div class="badge">Fin</div><p>Diagnostic terminé.</p>`;
    return;
  }
  if (DATA.conclusions[targetId]) {
    if (currentNodeId) historyStack.push(currentNodeId);
    currentNodeId = null;
    renderConclusion(DATA.conclusions[targetId]);
    return;
  }
  if (DATA.noeuds[targetId]) {
    if (currentNodeId) historyStack.push(currentNodeId);
    currentNodeId = targetId;
    renderNode(DATA.noeuds[targetId]);
    return;
  }
  el("stage").innerHTML = `<p>Cible inconnue : ${esc(targetId)}</p>`;
}

function goBack() {
  const prev = historyStack.pop();
  if (!prev) return startFromSelect();
  currentNodeId = null;
  goTo(prev);
}

function renderNode(node) {
  el("stage").innerHTML = `
    <div class="badge">${esc(currentSystem)} · ${esc(node.id_noeud)}</div>
    <h2>${esc(node.question_ou_action)}</h2>
    <div class="row">
      <button class="oui" id="btnOui">Oui → ${esc(node.si_oui || "TERMINE")}</button>
      <button class="non" id="btnNon">Non → ${esc(node.si_non || "TERMINE")}</button>
      <button class="secondary" id="btnBack">Retour</button>
    </div>
    ${node.notes_terrain ? `<div class="notes">${esc(node.notes_terrain)}</div>` : ""}
  `;
  el("btnOui").onclick = () => goTo(node.si_oui);
  el("btnNon").onclick = () => goTo(node.si_non);
  el("btnBack").onclick = goBack;
}

function renderConclusion(c) {
  el("stage").innerHTML = `
    <div class="badge">Conclusion ${esc(c.id_conclusion)} · Criticité : ${esc(c.criticite)}</div>
    <h2>${esc(c.panne_probable)}</h2>
    <p><strong>Actions correctives :</strong> ${esc(c.actions_correctives)}</p>
    <p><strong>Pièces à prévoir :</strong> ${esc(c.pieces_a_prevoir)}</p>
    <div class="row">
      <button class="secondary" id="btnBack">Retour</button>
      <button id="btnReset">Nouveau diagnostic</button>
    </div>
  `;
  el("btnBack").onclick = goBack;
  el("btnReset").onclick = startFromSelect;
}

function setupCodes() {
  const brands = [...new Set(DATA.codes_defauts.map((c) => c.constructeur))].sort();
  el("constructeur").innerHTML =
    `<option value="">Tous constructeurs</option>` +
    brands.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join("");
  el("constructeur").onchange = renderCodes;
  el("codeSearch").oninput = renderCodes;
  renderCodes();
}

function renderCodes() {
  const brand = el("constructeur").value;
  const q = el("codeSearch").value.trim().toLowerCase();
  const sys = el("systeme").value;

  const matches = DATA.codes_defauts
    .filter((c) => (!brand || c.constructeur === brand))
    .filter((c) => !q || `${c.constructeur} ${c.code_defaut} ${c.signification}`.toLowerCase().includes(q))
    .slice(0, 30);

  el("codeResults").innerHTML = matches.map((c, idx) => {
    let target = c.entree_arbre;
    if (c.type_cible === "jeton") {
      target = c.cibles_par_systeme?.[sys] || Object.values(c.cibles_par_systeme || {})[0] || "";
    }
    return `
      <div class="code-item">
        <div><strong>${esc(c.constructeur)} ${esc(c.code_defaut)}</strong> — ${esc(c.signification)}</div>
        <button data-idx="${idx}" data-target="${esc(target)}">Ouvrir</button>
      </div>
    `;
  }).join("") || `<div class="code-item">Aucun code trouvé.</div>`;

  el("codeResults").querySelectorAll("button[data-target]").forEach((btn) => {
    btn.onclick = () => {
      currentSystem = sys;
      historyStack = [];
      currentNodeId = null;
      goTo(btn.dataset.target);
    };
  });
}

function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

init();
