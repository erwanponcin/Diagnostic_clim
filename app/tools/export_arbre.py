import json
import sys
from datetime import datetime, timezone
from pathlib import Path
import pandas as pd

from validate_arbre import validate_workbook, _clean


def export_workbook(xlsx_path: Path, out_json: Path, version: str = "prod") -> dict:
    errors = validate_workbook(xlsx_path)
    if errors:
        raise ValueError("Export annulé, erreurs de validation :\n" + "\n".join(errors))

    df_arbre = pd.read_excel(xlsx_path, sheet_name="ARBRE_DECISION")
    df_concl = pd.read_excel(xlsx_path, sheet_name="CONCLUSIONS")
    df_codes = pd.read_excel(xlsx_path, sheet_name="CODES_DEFAUTS")
    df_departs = pd.read_excel(xlsx_path, sheet_name="DEPARTS")

    noeuds: dict[str, dict] = {}
    noeud_set = set()
    for _, row in df_arbre.iterrows():
        nid = _clean(row.get("id_noeud"))
        noeud_set.add(nid)
        noeuds[nid] = {
            "id_noeud": nid,
            "question_ou_action": _clean(row.get("question_ou_action")),
            "type_clim": _clean(row.get("type_clim")),
            "tubes": _clean(row.get("tubes")),
            "perimetre": _clean(row.get("perimetre")),
            "symptome_principal": _clean(row.get("symptome_principal")),
            "si_oui": _clean(row.get("si_oui")),
            "si_non": _clean(row.get("si_non")),
            "notes_terrain": _clean(row.get("notes_terrain")),
        }

    conclusions: dict[str, dict] = {}
    concl_set = set()
    for _, row in df_concl.iterrows():
        cid = _clean(row.get("id_conclusion"))
        concl_set.add(cid)
        conclusions[cid] = {
            "id_conclusion": cid,
            "panne_probable": _clean(row.get("panne_probable")),
            "actions_correctives": _clean(row.get("actions_correctives")),
            "pieces_a_prevoir": _clean(row.get("pieces_a_prevoir")),
            "criticite": _clean(row.get("criticite")) or "À qualifier",
        }

    departs: list[dict] = []
    jetons_vers_noeuds: dict[str, dict[str, str]] = {}
    for _, row in df_departs.iterrows():
        sys_name = _clean(row.get("systeme"))
        symp = _clean(row.get("symptome"))
        start_node = _clean(row.get("noeud_depart"))
        jeton = _clean(row.get("jeton"))
        departs.append({
            "systeme": sys_name,
            "symptome": symp,
            "noeud_depart": start_node,
            "jeton": jeton,
        })
        if jeton:
            jetons_vers_noeuds.setdefault(jeton, {})[sys_name] = start_node

    codes_defauts: list[dict] = []
    for _, row in df_codes.iterrows():
        entree = _clean(row.get("entree_arbre"))
        if entree in concl_set:
            type_cible = "conclusion"
            cibles_sys = {}
        elif entree in noeud_set:
            type_cible = "noeud"
            cibles_sys = {}
        else:
            type_cible = "jeton"
            cibles_sys = jetons_vers_noeuds.get(entree, {})

        codes_defauts.append({
            "cle": _clean(row.get("cle")),
            "constructeur": _clean(row.get("constructeur")),
            "code_defaut": _clean(row.get("code_defaut")),
            "signification": _clean(row.get("signification")),
            "famille": _clean(row.get("famille")),
            "entree_arbre": entree,
            "type_cible": type_cible,
            "cibles_par_systeme": cibles_sys,
            "confiance": _clean(row.get("confiance")),
            "remarque": _clean(row.get("remarque")),
        })

    payload = {
        "meta": {
            "version": version,
            "source_excel": xlsx_path.name,
            "genere_le": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
            "stats": {
                "noeuds": len(noeuds),
                "conclusions": len(conclusions),
                "codes_defauts": len(codes_defauts),
                "departs": len(departs),
            },
        },
        "departs": departs,
        "jetons_vers_noeuds": jetons_vers_noeuds,
        "codes_defauts": codes_defauts,
        "noeuds": noeuds,
        "conclusions": conclusions,
    }

    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return payload


def main() -> int:
    xlsx_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("data/modele_arbre_decision_clim.xlsx")
    out_json = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("web/arbre.json")
    version = sys.argv[3] if len(sys.argv) > 3 else "prod"
    payload = export_workbook(xlsx_path, out_json, version=version)
    print(f"EXPORT OK -> {out_json} ({payload['meta']['stats']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
