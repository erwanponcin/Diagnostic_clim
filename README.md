# Diagnostic Clim Interne (Excel → GitHub Actions → GitHub Pages)

Architecture sans Docker :
1. Modifier uniquement `data/modele_arbre_decision_clim.xlsx` puis pousser sur `main`.
2. GitHub Actions valide les liens Excel (`tools/validate_arbre.py`) et régénère `web/arbre.json` (`tools/export_arbre.py`).
3. GitHub Pages publie automatiquement le dossier `web/` (PWA installable PC & mobile, mode hors ligne).

## Activation GitHub Pages
- **Settings → Pages → Build and deployment** : sélectionner **GitHub Actions**.
