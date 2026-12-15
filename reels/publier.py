#!/usr/bin/env python3
"""Publie un Reel psycho sur @pourquoitufaisca2026 via Composio, sans passer par la session.

Usage : python3 publier.py <dossier> <sha-complet-du-commit>
Exemple : python3 publier.py 87-envie-sans-argent e7344d3b8d72aa642abb8f5ddf07f36885f5d90f

Variables d'environnement (à mettre dans l'environnement, jamais dans le code) :
  COMPOSIO_API_KEY         facultatif : la clé est ajoutée par le réseau (défaut « proxy-injected »)
  COMPOSIO_IG_ACCOUNT_ID   identifiant du compte connecté instagram_ozonic-sprang

Affiche une seule ligne : « OK <lien> » ou « ECHEC : <raison> ».
"""
import json
import os
import sys
import urllib.error
import urllib.request

IG_USER_ID = "29039940242352105"
REPO_RAW = "https://raw.githubusercontent.com/yokkov/Data/{sha}/reels/{dossier}/"
COMPOSIO_EXECUTE = "https://backend.composio.dev/api/v3/tools/execute/"
PUBLISH_ATTEMPTS = 2


class PublicationError(Exception):
    pass


def fetch_text(url):
    with urllib.request.urlopen(url, timeout=60) as response:
        if response.status != 200:
            raise PublicationError(f"fichier introuvable ({response.status}) : {url}")
        return response.read().decode("utf-8")


def check_files(base):
    """Vérifie que la vidéo et la légende sont en ligne avant toute publication."""
    for name in ("sortie/reel.mp4", "legende.txt"):
        url = base + name
        request = urllib.request.Request(url, method="HEAD")
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                if response.status != 200:
                    raise PublicationError(f"{name} répond {response.status}")
        except urllib.error.HTTPError as error:
            raise PublicationError(f"{name} répond {error.code}") from error
    return fetch_text(base + "legende.txt")


def call_composio(slug, arguments):
    body = json.dumps({
        "connected_account_id": os.environ["COMPOSIO_IG_ACCOUNT_ID"],
        "arguments": arguments,
    }).encode("utf-8")
    request = urllib.request.Request(
        COMPOSIO_EXECUTE + slug,
        data=body,
        method="POST",
        headers={"x-api-key": os.environ.get("COMPOSIO_API_KEY", "proxy-injected"), "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=180) as response:
        result = json.loads(response.read().decode("utf-8"))
    if not result.get("successful", True):
        raise PublicationError(f"{slug} : {result.get('error')}")
    return result.get("data", {})


def create_container(video_url, caption):
    data = call_composio("INSTAGRAM_POST_IG_USER_MEDIA", {
        "ig_user_id": IG_USER_ID,
        "media_type": "REELS",
        "video_url": video_url,
        "share_to_feed": True,
        "thumb_offset": 1500,
        "caption": caption,
    })
    return data["id"]


def publish(creation_id):
    """Publie le conteneur ; relance une fois si Instagram répond encore « en cours »."""
    last_error = None
    for _ in range(PUBLISH_ATTEMPTS):
        try:
            return call_composio("INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH", {
                "ig_user_id": IG_USER_ID,
                "creation_id": creation_id,
                "max_wait_seconds": 45,
            })["id"]
        except (PublicationError, urllib.error.HTTPError) as error:
            last_error = error
            if "IN_PROGRESS" not in str(error) and "408" not in str(error):
                break
    raise PublicationError(f"publication : {last_error}")


def permalink(media_id):
    data = call_composio("INSTAGRAM_GET_IG_MEDIA", {"ig_media_id": media_id, "fields": "permalink"})
    return data["permalink"]


def main(argv):
    if len(argv) != 3:
        print("ECHEC : usage python3 publier.py <dossier> <sha>")
        return 1
    dossier, sha = argv[1], argv[2]
    base = REPO_RAW.format(sha=sha, dossier=dossier)
    try:
        caption = check_files(base)
        creation_id = create_container(base + "sortie/reel.mp4", caption)
        media_id = publish(creation_id)
        print(f"OK {permalink(media_id)}")
        return 0
    except (PublicationError, KeyError, urllib.error.URLError, OSError, ValueError) as error:
        print(f"ECHEC : {error}")
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
