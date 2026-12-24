import sys
from pathlib import Path
import pandas as pd


def _clean(val) -> str:
    if val is None or (isinstance(val, float) and pd.isna(val)):
        return ""
    return str(val).strip()


def validate_workbook(xlsx_path: Path) -> list[str]:
    errors: list[str] = []
    xls = pd.ExcelFile(xlsx_path)
    required_sheets = ["ARBRE_DECISION", "CONCLUSIONS", "CODES_DEFAUTS", "DEPARTS"]
    for s in required_sheets:
        if s not in xls.sheet_names:
            errors.append(f"Onglet manquant : {s}")
    if errors:
        return errors

    df_arbre = pd.read_excel(xlsx_path, sheet_name="ARBRE_DECISION")
    df_concl = pd.read_excel(xlsx_path, sheet_name="CONCLUSIONS")
    df_codes = pd.read_excel(xlsx_path, sheet_name="CODES_DEFAUTS")
    df_departs = pd.read_excel(xlsx_path, sheet_name="DEPARTS")

    noeud_ids = [_clean(v) for v in df_arbre.get("id_noeud", []) if _clean(v)]
    noeud_set = set(noeud_ids)
    if len(noeud_ids) != len(noeud_set):
        errors.append("Doublons détectés dans ARBRE_DECISION.id_noeud")

    concl_ids = [_clean(v) for v in df_concl.get("id_conclusion", []) if _clean(v)]
    concl_set = set(concl_ids)
    if len(concl_ids) != len(concl_set):
        errors.append("Doublons détectés dans CONCLUSIONS.id_conclusion")

    code_keys = [_clean(v) for v in df_codes.get("cle", []) if _clean(v)]
    if len(code_keys) != len(set(code_keys)):
        errors.append("Doublons détectés dans CODES_DEFAUTS.cle")

    valid_targets = noeud_set | concl_set | {"TERMINE", ""}

    for idx, row in df_arbre.iterrows():
        nid = _clean(row.get("id_noeud"))
        if not nid:
            errors.append(f"ARBRE_DECISION ligne {idx + 2} : id_noeud vide")
            continue
        if not _clean(row.get("question_ou_action")):
            errors.append(f"ARBRE_DECISION {nid} : question_ou_action vide")
        for col in ("si_oui", "si_non"):
            target = _clean(row.get(col))
            if target not in valid_targets:
                errors.append(f"ARBRE_DECISION {nid}.{col} pointe vers cible inconnue : {target}")

    jetons_par_systeme: dict[str, set[str]] = {}
    systems: set[str] = set()
    for idx, row in df_departs.iterrows():
        sys_name = _clean(row.get("systeme"))
        symp = _clean(row.get("symptome"))
        start_node = _clean(row.get("noeud_depart"))
        jeton = _clean(row.get("jeton"))
        if not sys_name or not symp or not start_node:
            errors.append(f"DEPARTS ligne {idx + 2} : systeme, symptome ou noeud_depart manquant")
            continue
        systems.add(sys_name)
        if start_node not in noeud_set:
            errors.append(f"DEPARTS {sys_name} / {symp} : noeud_depart inconnu ({start_node})")
        if jeton:
            jetons_par_systeme.setdefault(sys_name, set()).add(jeton)

    all_jetons = set().union(*jetons_par_systeme.values()) if jetons_par_systeme else set()

    for idx, row in df_codes.iterrows():
        brand = _clean(row.get("constructeur"))
        code = _clean(row.get("code_defaut"))
        target = _clean(row.get("entree_arbre"))
        if not brand or not code or not target:
            errors.append(f"CODES_DEFAUTS ligne {idx + 2} : constructeur, code_defaut ou entree_arbre manquant")
            continue
        if target in concl_set or target in noeud_set:
            continue
        if target in all_jetons:
            for sys_name in systems:
                if target not in jetons_par_systeme.get(sys_name, set()):
                    errors.append(
                        f"CODES_DEFAUTS {brand}|{code} : jeton '{target}' non résolu pour le système '{sys_name}'"
                    )
        else:
            errors.append(f"CODES_DEFAUTS {brand}|{code} : entree_arbre inconnue ({target})")

    return errors


def main() -> int:
    if len(sys.argv) < 2:
        print("Usage: python tools/validate_arbre.py <chemin_xlsx>")
        return 2
    xlsx_path = Path(sys.argv[1])
    if not xlsx_path.exists():
        print(f"Fichier introuvable : {xlsx_path}")
        return 2
    errors = validate_workbook(xlsx_path)
    if errors:
        print("ÉCHEC VALIDATION EXCEL :")
        for err in errors:
            print(f"  - {err}")
        return 1
    print(f"VALIDATION OK : {xlsx_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
