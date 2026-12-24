let DATA = null;
let historyStack = [];
let currentNodeId = null;
let currentSystem = "";
let currentLabel = "";

const el = (id) => document.getElementById(id);

async function init() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  const res = await fetch("./arbre.json", { cache: "no-store" });
  DATA = await res.json();

  setupHome();
}

function setupHome() {
  const systems = [...new Set(DATA.departs.map((d) => d.systeme))];
  const sysSel = el("systeme");
  sysSel.innerHTML = systems.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("");
  sysSel.onchange = () => {
    fillSymptoms();
    renderCodes();
  };

  fillSymptoms();

  const brands = [...new Set(DATA.codes_defauts.map((c) => c.constructeur))].sort();
  el("constructeur").innerHTML =
    `<option value="">Tous les constructeurs</option>` +
    brands.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join("");
  el("constructeur").onchange = renderCodes;
  el("codeSearch").oninput = renderCodes;

  el("btnStart").onclick = () => {
    currentSystem = el("systeme").value;
    const symSel = el("symptome");
    currentLabel = symSel.options[symSel.selectedIndex]?.text || "";
    historyStack = [];
    currentNodeId = null;
    showDiagView();
    goTo(symSel.value);
  };
}

function fillSymptoms() {
  const sys = el("systeme").value;
  const list = DATA.departs.filter((d) => d.systeme === sys);
  el("symptome").innerHTML = list
    .map((d) => `<option value="${esc(d.noeud_depart)}">${esc(d.symptome)}</option>`)
    .join("");
}

function renderCodes() {
  const brand = el("constructeur").value;
  const q = el("codeSearch").value.trim().toLowerCase();
  const sys = el("systeme").value;
  const box = el("codeResults");

  if (!brand && !q) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }

  const matches = DATA.codes_defauts
    .filter((c) => !brand || c.constructeur === brand)
    .filter((c) => !q || `${c.constructeur} ${c.code_defaut} ${c.signification}`.toLowerCase().includes(q))
    .slice(0, 20);

  box.classList.remove("hidden");
  if (!matches.length) {
    box.innerHTML = `<div class="code-item"><span>Aucun code trouvé.</span></div>`;
    return;
  }

  box.innerHTML = matches.map((c) => {
    let target = c.entree_arbre;
    if (c.type_cible === "jeton") {
      target = c.cibles_par_systeme?.[sys] || Object.values(c.cibles_par_systeme || {})[0] || "";
    }
    return `
      <div class="code-item">
        <div>
          <strong>${esc(c.constructeur)} ${esc(c.code_defaut)}</strong><br />
          <span>${esc(c.signification)}</span>
        </div>
        <button class="btn-small" data-target="${esc(target)}" data-label="Code ${esc(c.constructeur)} ${esc(c.code_defaut)}">Choisir</button>
      </div>
    `;
  }).join("");

  box.querySelectorAll("button[data-target]").forEach((btn) => {
    btn.onclick = () => {
      currentSystem = sys;
      currentLabel = btn.dataset.label || "";
      historyStack = [];
      currentNodeId = null;
      showDiagView();
      goTo(btn.dataset.target);
    };
  });
}

function showHomeView() {
  el("viewDiag").classList.add("hidden");
  el("viewStart").classList.remove("hidden");
  historyStack = [];
  currentNodeId = null;
}

function showDiagView() {
  el("viewStart").classList.add("hidden");
  el("viewDiag").classList.remove("hidden");
}

function goTo(targetId) {
  if (!targetId || targetId === "TERMINE") {
    renderEnd();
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
  renderEnd();
}

function goBack() {
  const prev = historyStack.pop();
  if (!prev) {
    showHomeView();
    return;
  }
  currentNodeId = null;
  goTo(prev);
}

function cleanNotes(raw) {
  if (!raw) return "";
  return String(raw)
    .split("|")
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith("Système :") && p !== currentLabel)
    .join("\n");
}

function renderNode(node) {
  el("diagContext").textContent = currentLabel ? `${currentSystem} · ${currentLabel}` : currentSystem;
  el("diagStep").textContent = `Étape ${historyStack.length + 1}`;
  const notes = cleanNotes(node.notes_terrain);

  el("diagContent").innerHTML = `
    <h2 class="step-title">${esc(node.question_ou_action)}</h2>
    ${notes ? `<div class="notes">${esc(notes)}</div>` : ""}
    <div class="actions">
      <button class="btn-oui" id="btnOui">Oui</button>
      <button class="btn-non" id="btnNon">Non</button>
    </div>
    <div class="nav-footer">
      <button class="btn-ghost" id="btnBack">← Étape précédente</button>
      <button class="btn-ghost" id="btnHome">Nouveau diagnostic</button>
    </div>
  `;
  el("btnOui").onclick = () => goTo(node.si_oui);
  el("btnNon").onclick = () => goTo(node.si_non);
  el("btnBack").onclick = goBack;
  el("btnHome").onclick = showHomeView;
}

function criticiteClass(crit) {
  const c = String(crit || "").toLowerCase();
  if (c.includes("crit")) return "badge badge-crit";
  if (c.includes("maj")) return "badge badge-maj";
  if (c.includes("min")) return "badge badge-min";
  return "badge";
}

function renderConclusion(c) {
  el("diagContext").textContent = currentLabel ? `${currentSystem} · ${currentLabel}` : currentSystem;
  el("diagStep").textContent = "Résultat";

  el("diagContent").innerHTML = `
    <span class="${criticiteClass(c.criticite)}">Priorité : ${esc(c.criticite || "À qualifier")}</span>
    <h2 class="step-title">${esc(c.panne_probable)}</h2>
    <div class="detail-block">
      <h3>Actions recommandées</h3>
      <p>${esc(c.actions_correctives)}</p>
    </div>
    <div class="detail-block">
      <h3>Pièces à prévoir</h3>
      <p>${esc(c.pieces_a_prevoir || "-")}</p>
    </div>
    <div class="nav-footer">
      <button class="btn-ghost" id="btnBack">← Étape précédente</button>
      <button class="btn-primary" style="width:auto;padding:10px 16px;" id="btnHome">Nouveau diagnostic</button>
    </div>
  `;
  el("btnBack").onclick = goBack;
  el("btnHome").onclick = showHomeView;
}

function renderEnd() {
  el("diagContext").textContent = currentSystem;
  el("diagStep").textContent = "Terminé";
  el("diagContent").innerHTML = `
    <h2 class="step-title">Diagnostic terminé</h2>
    <div class="nav-footer">
      <button class="btn-ghost" id="btnBack">← Étape précédente</button>
      <button class="btn-primary" style="width:auto;padding:10px 16px;" id="btnHome">Nouveau diagnostic</button>
    </div>
  `;
  el("btnBack").onclick = goBack;
  el("btnHome").onclick = showHomeView;
}

function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

init();
