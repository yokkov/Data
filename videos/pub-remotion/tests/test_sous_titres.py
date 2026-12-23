import importlib.util
from pathlib import Path

import pytest

SPEC = importlib.util.spec_from_file_location("sous_titres", Path(__file__).parents[1] / "scripts/sous_titres.py")
st = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(st)


def test_script_words_retire_les_balises_et_colle_la_ponctuation():
    assert st.script_words("[excited] Ça marche ?") == ["Ça", "marche\u00a0?"]


def test_align_interpole_un_mot_mal_reconnu():
    spoken = [{"w": "Un", "s": 0.0, "e": 0.4}, {"w": "autre", "s": 1.0, "e": 1.3}]
    out = st.align(["Un", "essaie", "autre"], spoken)
    assert out[1]["w"] == "essaie"
    assert 0.4 <= out[1]["s"] <= out[1]["e"] <= 1.0


def test_align_refuse_une_voix_sans_rapport():
    with pytest.raises(ValueError):
        st.align(["bonjour"], [{"w": "xyz", "s": 0, "e": 1}])


def test_spoken_words_recolle_les_apostrophes():
    out = st.spoken_words([{"w": "d", "s": 0, "e": 1}, {"w": "'en", "s": 1, "e": 2}, {"w": "!", "s": 2, "e": 3}])
    assert [w["w"] for w in out] == ["d'en"]


def test_group_coupe_une_longue_phrase_sans_chevauchement():
    words = [{"w": w, "s": i * 0.3, "e": i * 0.3 + 0.2} for i, w in enumerate("envoie moi un message avec ton modèle et ton problème.".split())]
    subs = st.group(words)
    assert len(subs) == 2
    assert subs[0]["e"] <= subs[1]["s"]
    assert min(len(s["words"]) for s in subs) > 1
