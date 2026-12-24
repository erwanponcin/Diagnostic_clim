@echo off
cd /d "%~dp0"
title Publication de la mise a jour

echo ========================================================
echo   PUBLICATION DE LA MISE A JOUR EXCEL
echo ========================================================
echo.

echo [1/5] Copie du fichier Excel...
if exist "app\data\modele_arbre_decision_clim.xlsx" (
    copy /y "modele_arbre_decision_clim.xlsx" "app\data\modele_arbre_decision_clim.xlsx" >nul
    if errorlevel 1 goto :erreur_1
)
echo       OK.

echo [2/5] Preparation des fichiers (git add)...
git add .
if errorlevel 1 goto :erreur_2
echo       OK.

echo [3/5] Enregistrement de la mise a jour (git commit)...
git commit -m "mise a jour excel"
if errorlevel 1 goto :erreur_3
echo       OK.

echo [4/5] Synchronisation avec GitHub (git pull --rebase)...
git pull --rebase
if errorlevel 1 goto :erreur_4
echo       OK.

echo [5/5] Envoi sur GitHub (git push)...
git push
if errorlevel 1 goto :erreur_5
echo       OK.

echo.
echo ========================================================
echo   TERMINE ! La mise a jour a bien ete publiee.
echo ========================================================
timeout /t 2 /nobreak >nul
exit

:erreur_1
echo.
echo [ECHEC] Etape 1/5 : Copie impossible.
echo Piste : Fermer Excel (fichier verrouille) ou verifier la presence de modele_arbre_decision_clim.xlsx.
echo.
pause
exit /b 1

:erreur_2
echo.
echo [ECHEC] Etape 2/5 : git add a echoue.
echo Piste : Verifier que Git est installe et que le dossier est un depot Git.
echo.
pause
exit /b 1

:erreur_3
echo.
echo [ECHEC] Etape 3/5 : git commit a echoue.
echo Piste : Verifier s'il y a des changements, ou configurer git user.name et user.email.
echo.
pause
exit /b 1

:erreur_4
echo.
echo [ECHEC] Etape 4/5 : git pull --rebase a echoue.
echo Piste : Verifier la connexion internet ou resoudre le conflit (git rebase --abort).
echo.
pause
exit /b 1

:erreur_5
echo.
echo [ECHEC] Etape 5/5 : git push a echoue.
echo Piste : Verifier l'acces GitHub / authentification ou relancer apres un pull.
echo.
pause
exit /b 1 