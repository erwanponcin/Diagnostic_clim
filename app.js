let DATA = null;
let currentNodeId = null;
let historyStack = [];
let activeEntryLabel = "";

const el = (id) => document.getElementById(id);

function showToast(msg) {
  const t = el("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.add("hidden"), 2200);
}

function updateNetworkStatus() {
  const badge = el("netStatus");
  if (navigator.onLine) {
    badge.textContent = "En ligne";
    badge.classList.remove("offline");
  } else {
    badge.textContent = "Hors ligne";
    badge.classList.add("offline");
  }
}

function populateSetup() {
  const brands = [...new Set(DATA.codes_defauts.map(c => c.constructeur).filter(Boolean))].sort();
  const brandSel = el("brandSelect");
  brands.forEach(b => {
    const opt = document.createElement("option");
    opt.value = b;
    opt.textContent = b;
    brandSel.appendChild(opt);
  });

  const dl = el("codesDatalist");
  const uniqueCodes = [...new Set(DATA.codes_defauts.map(c => c.code_defaut).filter(Boolean))].sort();
  uniqueCodes.forEach(code => {
    const opt = document.createElement("option");
    opt.value = code;
    dl.appendChild(opt);
  });

  renderSymptoms();
  const st = DATA.meta?.stats || {};
  el("statsBadge").textContent = `${st.noeuds || 0} nœuds · ${st.codes_defauts || 0} codes`;
  el("footerVersion").textContent = `Référentiel ${DATA.meta?.version || "v3"} · Généré le ${DATA.meta?.genere_le || "—"}`;
}

function renderSymptoms() {
  const sys = el("systemSelect").value;
  const sel = el("symptomSelect");
  sel.innerHTML = "";
  const list = DATA.departs.filter(d => d.systeme === sys);
  list.forEach(d => {
    const opt = document.createElement("option");
    opt.value = d.noeud_depart;
    opt.textContent = `${d.symptome} (${d.noeud_depart})`;
    sel.appendChild(opt);
  });
}

function findCodeMatch() {
  const rawCode = el("codeInput").value.trim().toLowerCase();
  if (!rawCode) return null;
  const brand = el("brandSelect").value.trim().toLowerCase();

  let matches = DATA.codes_defauts.filter(c => c.code_defaut.toLowerCase() === rawCode);
  if (brand) {
    const brandMatches = matches.filter(c => c.constructeur.toLowerCase() === brand);
    if (brandMatches.length) matches = brandMatches;
  }
  return matches[0] || null;
}

function updateCodePreview() {
  const match = findCodeMatch();
  const box = el("codePreview");
  if (!match) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  const sys = el("systemSelect").value;
  let cibleText = match.entree_arbre;
  if (match.type_cible === "jeton") {
    const mapped = match.cibles_par_systeme?.[sys];
    cibleText = mapped ? `Jeton ${match.entree_arbre} → ${mapped}` : `Jeton ${match.entree_arbre}`;
  }
  box.classList.remove("hidden");
  box.innerHTML = `<strong>${match.constructeur} · ${match.code_defaut}</strong> — ${match.signification}<br><span style="color:var(--muted);">Famille : ${match.famille} · Entrée : ${cibleText} · Confiance : ${match.confiance || "—"}</span>`;
}

function showConclusion(conclusionId) {
  const c = DATA.conclusions[conclusionId];
  el("setupCard").classList.add("hidden");
  el("stepCard").classList.add("hidden");
  el("resultCard").classList.remove("hidden");

  el("conclusionIdBadge").textContent = conclusionId;
  const crit = c?.criticite || "À qualifier";
  const critBadge = el("criticiteBadge");
  critBadge.textContent = `Criticité : ${crit}`;
  critBadge.className = "badge " + (
    crit.toLowerCase().includes("crit") ? "badge-crit" :
    crit.toLowerCase().includes("maj") ? "badge-maj" : "badge-min"
  );

  el("panneProbable").textContent = c?.panne_probable || "Conclusion non trouvée dans le référentiel.";
  el("actionsText").textContent = c?.actions_correctives || "—";
  el("piecesText").textContent = c?.pieces_a_prevoir || "—";

  const ul = el("historyList");
  ul.innerHTML = "";
  historyStack.forEach(item => {
    const li = document.createElement("li");
    li.textContent = `[${item.id_noeud}] ${item.question} → ${item.reponse.toUpperCase()}`;
    ul.appendChild(li);
  });
}

function renderNode(nodeId) {
  if (nodeId === "TERMINE") {
    showConclusion("C23");
    return;
  }
  if (DATA.conclusions[nodeId]) {
    showConclusion(nodeId);
    return;
  }
  const node = DATA.noeuds[nodeId];
  if (!node) {
    showToast(`Nœud introuvable : ${nodeId}`);
    return;
  }

  currentNodeId = nodeId;
  el("setupCard").classList.add("hidden");
  el("resultCard").classList.add("hidden");
  el("stepCard").classList.remove("hidden");

  el("nodeBadge").textContent = node.id_noeud;
  const metaParts = [activeEntryLabel];
  if (el("tubesFilter").value) metaParts.push(`Tubes: ${el("tubesFilter").value}`);
  if (el("fluideFilter").value) metaParts.push(`Fluide: ${el("fluideFilter").value}`);
  el("stepMeta").textContent = metaParts.filter(Boolean).join(" · ");

  el("questionText").textContent = node.question_ou_action;
  el("notesBox").textContent = node.notes_terrain || "Aucune note complémentaire.";
  el("backBtn").disabled = historyStack.length === 0;
}

function startDiagnostic() {
  historyStack = [];
  const sys = el("systemSelect").value;
  const codeMatch = findCodeMatch();

  if (codeMatch) {
    activeEntryLabel = `${sys} · Code ${codeMatch.constructeur} ${codeMatch.code_defaut}`;
    if (codeMatch.type_cible === "conclusion") {
      showConclusion(codeMatch.entree_arbre);
      return;
    }
    if (codeMatch.type_cible === "noeud") {
      renderNode(codeMatch.entree_arbre);
      return;
    }
    if (codeMatch.type_cible === "jeton") {
      const target = codeMatch.cibles_par_systeme?.[sys] || DATA.jetons_vers_noeuds?.[sys]?.[codeMatch.entree_arbre];
      if (target) {
        renderNode(target);
        return;
      }
    }
    showConclusion("C23");
    return;
  }

  const startNode = el("symptomSelect").value;
  const sympText = el("symptomSelect").selectedOptions[0]?.textContent || startNode;
  activeEntryLabel = `${sys} · ${sympText}`;
  renderNode(startNode);
}

function answer(choice) {
  const node = DATA.noeuds[currentNodeId];
  if (!node) return;
  historyStack.push({
    id_noeud: node.id_noeud,
    question: node.question_ou_action,
    reponse: choice
  });
  const nextId = choice === "oui" ? node.si_oui : node.si_non;
  renderNode(nextId);
}

function goBack() {
  const last = historyStack.pop();
  if (!last) return;
  renderNode(last.id_noeud);
}

function resetApp() {
  historyStack = [];
  currentNodeId = null;
  el("resultCard").classList.add("hidden");
  el("stepCard").classList.add("hidden");
  el("setupCard").classList.remove("hidden");
}

async function copySummary() {
  const cid = el("conclusionIdBadge").textContent;
  const panne = el("panneProbable").textContent;
  const crit = el("criticiteBadge").textContent;
  const actions = el("actionsText").textContent;
  const pieces = el("piecesText").textContent;
  const steps = historyStack.map(h => `- ${h.id_noeud} : ${h.reponse.toUpperCase()}`).join("\n");

  const text = [
    `DIAGNOSTIC CLIM (${DATA.meta?.version || "v3"})`,
    `Entrée : ${activeEntryLabel}`,
    `Conclusion : ${cid} — ${panne}`,
    `${crit}`,
    `Actions : ${actions}`,
    `Pièces : ${pieces}`,
    steps ? `Étapes :\n${steps}` : ""
  ].filter(Boolean).join("\n");

  try {
    await navigator.clipboard.writeText(text);
    showToast("Résumé copié");
  } catch {
    showToast("Copie impossible sur ce navigateur");
  }
}

async function loadTreeData(forceReload = false) {
  const url = forceReload ? `./arbre.json?t=${Date.now()}` : "./arbre.json";
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const parsed = await res.json();
  if (!parsed || !parsed.noeuds || !parsed.conclusions) {
    throw new Error("Structure arbre.json invalide");
  }
  DATA = parsed;
}

async function init() {
  updateNetworkStatus();
  window.addEventListener("online", updateNetworkStatus);
  window.addEventListener("offline", updateNetworkStatus);

  try {
    await loadTreeData(false);
    populateSetup();
  } catch (err) {
    el("statsBadge").textContent = "Erreur JSON";
    el("footerVersion").textContent = `Impossible de charger arbre.json (${err.message})`;
    showToast("Erreur de chargement de arbre.json");
  }

  el("systemSelect").addEventListener("change", () => {
    renderSymptoms();
    updateCodePreview();
  });
  el("brandSelect").addEventListener("change", updateCodePreview);
  el("codeInput").addEventListener("input", updateCodePreview);
  el("startBtn").addEventListener("click", startDiagnostic);
  el("yesBtn").addEventListener("click", () => answer("oui"));
  el("noBtn").addEventListener("click", () => answer("non"));
  el("backBtn").addEventListener("click", goBack);
  el("resetBtn").addEventListener("click", resetApp);
  el("restartResultBtn").addEventListener("click", resetApp);
  el("copyBtn").addEventListener("click", copySummary);
  const reloadBtn = el("reloadBtn");
  if (reloadBtn) {
    reloadBtn.addEventListener("click", async () => {
      try {
        await loadTreeData(true);
        populateSetup();
        showToast("Référentiel rechargé");
      } catch (err) {
        showToast("Rechargement impossible");
      }
    });
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

init();
