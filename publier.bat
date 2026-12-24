@echo off
cd /d "%~dp0"
if exist "app\data\modele_arbre_decision_clim.xlsx" (
  copy /y "modele_arbre_decision_clim.xlsx" "app\data\modele_arbre_decision_clim.xlsx" >nul
)
git add .
git commit -m "mise a jour excel"
git pull --rebase
git push
pause
